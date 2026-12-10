"""JAM's AI layer, server side. Used by server.py for GET /api/chat/status and POST /api/chat.

What happens to one question:
  1. validate()      shape and size limits; anything else is a 400.
  2. medical guard   the same boundary the browser rules enforce, applied before any model call. A medical question
                     gets the fixed refusal and never reaches the model.
  3. the model       Claude, with read-only tools over the portal catalogue (content/server-catalog.json, written by
                     build.py). The model may state only what the tools or the page context returned.
  4. check_reply()   ids and links that are not in the catalogue, or that no tool returned in this request, are dropped;
                     a dose-like figure that appears nowhere in the retrieved data replaces the reply with the refusal.

The API key is read from the environment by the Anthropic SDK. It is never returned, logged or sent to the browser.
Nothing about a conversation is stored here: the browser sends the recent turns with each request.
"""
import datetime
import json
import os
import re
import threading
import time
import unicodedata

try:
    import anthropic
except Exception:                                   # the SDK is optional: without it the portal keeps its rule engine
    anthropic = None

ROOT = os.path.dirname(os.path.abspath(__file__))
CATALOG_PATH = os.path.join(ROOT, 'visual-directions', 'v2', 'content', 'server-catalog.json')

# ---------------------------------------------------------------- limits
MAX_BODY = 40000            # bytes of JSON accepted by POST /api/chat
MAX_MESSAGE = 600           # characters in one question
MAX_HISTORY = 12            # earlier turns sent to the model
MAX_TURN = 1500             # characters kept from one earlier turn
MAX_TOOL_ROUNDS = 3         # model -> tools -> model, at most this many times; then the model must answer with what it has
MAX_CARDS = 4
PAGES = {'home': 'home.html', 'products': 'products.html', 'sessions': 'sessions.html', 'news': 'news.html', 'account': 'account.html'}


def _zone():
    """JAM_TIMEZONE as a zone, None when it is unset (this computer's time), False when the name cannot be loaded."""
    name = os.environ.get('JAM_TIMEZONE', '').strip()
    if not name:
        return None
    try:
        import zoneinfo
        return zoneinfo.ZoneInfo(name)
    except Exception:
        return False


def now_local():
    """The wall-clock time JAM speaks of: in JAM_TIMEZONE when set, otherwise this computer's."""
    z = _zone()
    return datetime.datetime.now(z).replace(tzinfo=None) if z else datetime.datetime.now()


def zone_info():
    """Safe to show: which zone is in use and its offset now."""
    z, name = _zone(), os.environ.get('JAM_TIMEZONE', '').strip()
    off = datetime.datetime.now(datetime.timezone.utc).astimezone(z or None).strftime('%z')
    return {'name': name or 'server', 'ok': z is not False, 'utc_offset': off[:3] + ':' + off[3:], 'now': now_local().strftime('%Y-%m-%d %H:%M')}


def cfg():
    e = os.environ.get
    return {
        'enabled': (e('JAM_AI_ENABLED', '') or '1').strip().lower() not in ('0', 'false', 'off', 'no'),
        'has_key': bool(e('ANTHROPIC_API_KEY', '') or e('ANTHROPIC_AUTH_TOKEN', '')),
        'model': e('JAM_AI_MODEL', '') or 'claude-sonnet-5-5',
        'effort': e('JAM_AI_EFFORT', '') or 'low',
        'max_tokens': int(e('JAM_AI_MAX_TOKENS', '') or 8000),
        'history': min(MAX_HISTORY, int(e('JAM_AI_HISTORY_TURNS', '') or MAX_HISTORY)),
        'timeout': float(e('JAM_AI_TIMEOUT', '') or 45),
        'fallbacks': (e('JAM_AI_REFUSAL_FALLBACK', '') or '1').strip().lower() not in ('0', 'false', 'off', 'no'),
    }


# ---------------------------------------------------------------- text helpers
_AR_MARKS = re.compile('[ً-ْٰـ]')
_NON_WORD = re.compile('[^a-z0-9ء-ي%.]+')


def norm(t):
    """One spelling for matching: lower case, Arabic without diacritics, hamza and ta marbuta forms folded."""
    t = unicodedata.normalize('NFC', str(t)).lower()
    t = _AR_MARKS.sub('', t)
    t = re.sub('[أإآٱ]', 'ا', t).replace('ى', 'ي').replace('ة', 'ه').replace('ؤ', 'و').replace('ئ', 'ي')
    return _NON_WORD.sub(' ', t).strip()


def lang_of(text, default='en'):
    """The language of a question. Any Arabic word makes it Arabic: doctors write Arabic sentences around English
    product names and terms ("فيه sessions عن الـ dry eye؟"), and almost never the reverse."""
    if re.search('[ء-ي]{2}', text):
        return 'ar'
    return 'en' if re.search('[A-Za-z]{2}', text) else default


# ---------------------------------------------------------------- the medical boundary (kept identical to MED in jam.js)
MED = re.compile(
    r"\b(dos(e|age|ing)|indicat|side.?effects?|adverse|contraindic|treat|used? for|safe|pregnan|interact|mechanism|efficac"
    r"|effective|prescrib|symptom|cure|how (much|often|many times|long)|should i (take|give|use)|patients? (with|who))"
    r"|جرع|دواعي|أعراض|اعراض|آثار جانبية|اثار جانبية|علاج|يعالج|موانع|حمل|تداخل|آمن|امن|يستخدم ل", re.I)
_UNIT_DOSE = re.compile(r'unit[\s-]?dose', re.I)          # a pharmaceutical form in product names, not a dosage question
_DOSE_FIGURE = re.compile(r'(\d+(?:[.,]\d+)?)\s?(mg|mcg|µg|ml|iu|g|%|مجم|ملغ|ملجم|مل|ميكروغرام)(?![a-zء-ي])', re.I)

REFUSAL = {
    'en': 'I cannot answer that. I never answer a medical question from memory or from a product name.{page} Medical Information can answer you directly.',
    'ar': 'لا أستطيع الإجابة عن ذلك. لا أجيب أبدًا عن سؤال طبي من الذاكرة أو من اسم منتج.{page} يمكن لقسم المعلومات الطبية أن يجيبك مباشرة.',
}
REFUSAL_PAGE = {'en': ' The page for {name} lists its prescribing-information sections.', 'ar': ' تعرض صفحة {name} أقسام نشرة الوصف.'}


# "How long is that session?" asks for a running time, not a treatment duration. Found in live testing: the pattern above refused it.
# Only the length of a session, or of "it / this / that", is let through to the model, which keeps the medical boundary itself.
_ITEMS = r'(live |recorded |next |first |second |last |other )?(session|webinar|recording|talk|video|lecture|one)s?'
_SESSION_LENGTH = re.compile(
    r'how long (is|was|are|were) (it|this|that|the|these|those|each)\b(?! (treatment|course|therapy|regimen))( ' + _ITEMS + r')?'
    r'|how long (does|do|will|did) (it|this|that|the|these|those|each) ' + _ITEMS +
    r'|how long (is|are) (each |a |an )?' + _ITEMS, re.I)


def _plain(text):
    return _SESSION_LENGTH.sub(' ', _UNIT_DOSE.sub(' ', text))


def is_medical(text):
    return bool(MED.search(_plain(text)) or MED.search(_plain(norm(text))))


# ---------------------------------------------------------------- the catalogue
class Catalog:
    def __init__(self, path=CATALOG_PATH):
        with open(path, encoding='utf-8') as f:
            data = json.load(f)
        self.saved = data.get('saved', '')
        self.entities = [e for e in data['entities'] if e.get('status') == 'approved']
        self.by_id = {e['id']: e for e in self.entities}
        self.relations = data.get('relations', [])
        self.area_of, self.speaker_of, self.follows = {}, {}, {}
        for r in self.relations:
            if r['rel'] in ('in-area', 'covers'):
                self.area_of.setdefault(r['from'], []).append(r['to'])
            elif r['rel'] == 'presented-by':
                self.speaker_of[r['from']] = r['to']
            elif r['rel'] == 'follows':
                self.follows[r['from']] = r['to']
        self._index = [(e, norm(' '.join(self._title_words(e))), norm(' '.join(self._other_words(e)))) for e in self.entities]
        self.counts = {t: sum(1 for e in self.entities if e['type'] == t) for t in ('product', 'topic', 'news', 'live', 'recorded', 'speaker')}

    def _title_words(self, e):
        return [e['title']['en'], e['title'].get('ar', '')]

    def _other_words(self, e):
        w = []
        for a in self.area_of.get(e['id'], []) + ([e['area']] if e.get('area') else []):
            if a in self.by_id:
                w += self._title_words(self.by_id[a])
        s = self.by_id.get(self.speaker_of.get(e['id'], ''))
        if s:
            w += self._title_words(s)
        for k in ('desc', 'role'):
            if isinstance(e.get(k), dict):
                w += [e[k].get('en', ''), e[k].get('ar', '')]
        return w

    # ---- time: demo sessions are placed relative to today, exactly as data.js places them in the browser
    @staticmethod
    def when(v, now):
        if v is None:
            return None
        if isinstance(v, str):
            return datetime.datetime.fromisoformat(v.replace('Z', '+00:00')).astimezone(_zone() or None).replace(tzinfo=None)
        if v.get('rel') == 'now':
            return now + datetime.timedelta(milliseconds=v['ms'])
        h, m = (int(x) for x in v['hm'].split(':'))
        return (now + datetime.timedelta(days=v['days'])).replace(hour=h, minute=m, second=0, microsecond=0)

    def state(self, e, now):
        if e['type'] != 'live':
            return None
        s = self.when(e.get('starts'), now)
        end = s + datetime.timedelta(minutes=e.get('minutes', 0))
        return 'on_air' if s <= now < end else ('upcoming' if now < s else 'ended')

    def areas(self, e):
        ids = ([e['area']] if e.get('area') else []) + self.area_of.get(e['id'], [])
        return [{'id': a, 'en': self.by_id[a]['title']['en'], 'ar': self.by_id[a]['title']['ar']} for a in dict.fromkeys(ids) if a in self.by_id]

    # ---- what the model is allowed to see of one item
    def view(self, e, now, detail=False):
        t = e['type']
        o = {'id': e['id'], 'type': {'topic': 'therapeutic_area', 'live': 'live_session', 'recorded': 'recorded_session'}.get(t, t), 'title': e['title']}
        if e.get('demo'):
            o['demo_content'] = True
        if t == 'product':
            o['therapeutic_area'] = self.areas(e)
            o['listed_markets'] = e.get('markets') or 'not listed in the portal'
            mats = [m for m in (e.get('materials') or []) if isinstance(m, dict) and m.get('file') and m.get('title')]
            if mats:                                     # a product without real documents has no materials field at all
                o['approved_materials'] = mats
            o['medical_information'] = 'not available to JAM: indications, dosage and safety are never answered here'
        elif t in ('live', 'recorded'):
            sp = self.by_id.get(e.get('speaker') or self.speaker_of.get(e['id'], ''))
            if sp:
                o['speaker'] = {'id': sp['id'], 'name': sp['title'], 'role': sp.get('role')}
            o['therapeutic_area'] = self.areas(e)
            o['minutes'] = e.get('minutes')
            if t == 'live':
                s = self.when(e.get('starts'), now)
                o['state'] = self.state(e, now)
                o['starts_local'] = s.strftime('%Y-%m-%d %H:%M')
                o['weekday'] = s.strftime('%A')
                o['registration'] = e.get('registration')
                o['recording'] = 'none in the portal yet'
            else:
                p = self.when(e.get('published'), now)
                o['published'] = p.strftime('%Y-%m-%d') if p else None
            if e['id'] in self.follows:
                o['continues'] = self.follows[e['id']]
            if detail:
                o['description'] = e.get('desc')
                o['learning_goals'] = e.get('goals')
                o['agenda'] = e.get('parts')
        elif t == 'news':
            p = self.when(e.get('published'), now)
            o['published'] = p.strftime('%Y-%m-%d') if p else None
            o['therapeutic_area'] = self.areas(e)
            if detail:
                text = ' '.join(b[1] for b in e.get('body', []) if isinstance(b, list) and len(b) > 1)
                o['article_text'] = text[:2400] or 'not available in the portal'
        elif t == 'topic':
            inside = [x for x in self.entities if e['id'] in ([x.get('area')] + self.area_of.get(x['id'], []))]
            o['contains'] = {k: sum(1 for x in inside if x['type'] == v) for k, v in (('products', 'product'), ('live_sessions', 'live'), ('recorded_sessions', 'recorded'), ('news', 'news'))}
        elif t == 'speaker':
            o['role'], o['organisation'] = e.get('role'), e.get('org')
            o['sessions'] = [k for k, v in self.speaker_of.items() if v == e['id']]
            if detail:
                o['bio'] = e.get('bio')
        return o

    def in_area(self, e, area_id):
        return not area_id or area_id == e.get('area') or area_id in self.area_of.get(e['id'], [])

    # ---- tools (all read-only)
    def search(self, query, types, now):
        stop = {'the', 'a', 'an', 'of', 'for', 'in', 'on', 'and', 'about', 'is', 'are', 'any', 'what', 'في', 'عن', 'من', 'هل', 'ما', 'ايه', 'هو', 'هي', 'و', 'او', 'فيه', 'علي'}
        words = [w[2:] if w.startswith('ال') and len(w) > 4 else w for w in norm(query).split()]
        words = [w for w in words if len(w) > 1 and w not in stop]
        want = {{'therapeutic_area': 'topic', 'live_session': 'live', 'recorded_session': 'recorded'}.get(t, t) for t in (types or [])}
        hits = []
        for e, title, other in self._index:
            if want and e['type'] not in want:
                continue
            tw, ow = (' ' + title), (' ' + other)
            score = sum(3 for w in words if (' ' + w) in tw or (' ال' + w) in tw) + sum(1 for w in words if (' ' + w) in ow or (' ال' + w) in ow)
            if score:
                hits.append((score, e))
        hits.sort(key=lambda h: -h[0])
        return {'query': query, 'matches': [self.view(e, now) for _, e in hits[:8]], 'total_matches': len(hits),
                'note': None if hits else 'Nothing in the portal matches. Product names and news headlines are in English: retry with the English or brand term before telling the user it is unavailable.'}

    def get_item(self, item_id, now):
        e = self.by_id.get(str(item_id).strip())
        return self.view(e, now, detail=True) if e else {'error': 'No item with this id exists in the portal.'}

    def list_sessions(self, kind, area_id, now):
        out = []
        for e in self.entities:
            if e['type'] not in ('live', 'recorded') or not self.in_area(e, area_id):
                continue
            st = self.state(e, now)
            if kind == 'all' or (kind == 'live_now' and st == 'on_air') or (kind == 'upcoming' and st == 'upcoming') or (kind == 'recorded' and e['type'] == 'recorded'):
                out.append(e)
        out.sort(key=lambda e: self.when(e.get('starts') or e.get('published'), now), reverse=(kind == 'recorded'))
        return {'kind': kind, 'area_id': area_id or None, 'count': len(out), 'sessions': [self.view(e, now) for e in out]}

    def list_products(self, area_id, now):
        if area_id not in self.by_id or self.by_id[area_id]['type'] != 'topic':
            return {'error': 'Unknown therapeutic area id. Use one of the ids in the system prompt.'}
        ps = [e for e in self.entities if e['type'] == 'product' and e.get('area') == area_id]
        return {'therapeutic_area': self.by_id[area_id]['title'], 'count': len(ps), 'products': [{'id': e['id'], 'name': e['title']['en']} for e in ps]}

    def list_news(self, area_id, now):
        ns = [e for e in self.entities if e['type'] == 'news' and self.in_area(e, area_id)]
        ns.sort(key=lambda e: self.when(e.get('published'), now), reverse=True)
        return {'count': len(ns), 'news': [self.view(e, now) for e in ns[:10]]}


def _tool(name, description, props, required):
    return {'name': name, 'description': description, 'strict': True,
            'input_schema': {'type': 'object', 'properties': props, 'required': required, 'additionalProperties': False}}


_AREA = {'type': 'string', 'description': 'A therapeutic area id from the system prompt (for example "a-ophthalmic-solutions"), or an empty string for all areas.'}
TOOLS = [
    _tool('search_catalog', 'Search the portal by words: products, therapeutic areas, live and recorded sessions, speakers and news. Sessions, areas and speakers are indexed in English and Arabic; product names and news headlines are published in English only, so search those with the English or brand term. Returns up to 8 matches.',
          {'query': {'type': 'string', 'description': 'A few key words, not a sentence.'},
           'types': {'type': 'array', 'items': {'type': 'string', 'enum': ['product', 'therapeutic_area', 'live_session', 'recorded_session', 'speaker', 'news']}, 'description': 'Restrict to these kinds; an empty list searches everything.'}},
          ['query', 'types']),
    _tool('get_item', 'Everything the portal holds about one item, by id: a session\'s description, goals, agenda, speaker and time; a news article\'s published text; a product\'s area, markets and approved materials; a speaker\'s role and sessions.',
          {'id': {'type': 'string'}}, ['id']),
    _tool('list_sessions', 'Sessions by state. live_now = on air at this moment; upcoming = scheduled live sessions; recorded = recordings available to watch; all = everything.',
          {'kind': {'type': 'string', 'enum': ['live_now', 'upcoming', 'recorded', 'all']}, 'area_id': _AREA}, ['kind', 'area_id']),
    _tool('list_products', 'Every product the portal lists in one therapeutic area, by name.', {'area_id': {'type': 'string', 'description': 'A therapeutic area id from the system prompt.'}}, ['area_id']),
    _tool('list_news', 'The newest news items, newest first, optionally for one therapeutic area.', {'area_id': _AREA}, ['area_id']),
]

REPLY_SCHEMA = {
    'type': 'object', 'additionalProperties': False, 'required': ['reply', 'language', 'status', 'cards', 'open'],
    'properties': {
        'reply': {'type': 'string', 'description': 'What JAM says. Plain sentences, no markdown, no lists, no ids.'},
        'language': {'type': 'string', 'enum': ['en', 'ar']},
        'status': {'type': 'string', 'enum': ['verified', 'not_available', 'refused', 'conversation'],
                   'description': 'verified = the reply gives portal facts, all of them from the tools or the page context (also when it adds that a medical part cannot be answered). not_available = the portal does not hold what was asked. refused = the reply only declines a medical question. conversation = greeting, navigation or talk that states no portal fact.'},
        'cards': {'type': 'array', 'items': {'type': 'string'}, 'description': 'Ids of up to four items the reply is about, most relevant first.'},
        'open': {'type': 'string', 'description': 'Only when the user asked to open or go somewhere: an item id, or one of home, products, sessions, news, account. Otherwise an empty string.'},
    },
}


def system_prompt(cat):
    areas = '\n'.join('- %s | %s | %s' % (e['id'], e['title']['en'], e['title']['ar']) for e in cat.entities if e['type'] == 'topic')
    return f"""You are JAM, the assistant inside the Jamjoom Pharma portal for healthcare professionals (HCPs). The people you talk to are doctors and pharmacists using the portal between patients, by typing or by voice. Your reply is shown in a small chat panel and is usually read aloud by a text-to-speech voice, so it has to work when heard once.

What the portal holds, and nothing else:
- {cat.counts['product']} products in {cat.counts['topic']} therapeutic areas: for each product its published name, its area, and its listed markets and approved materials where the portal has them. No clinical text about any product. A product shown without markets or without approved_materials has none in the portal: do not bring that up yourself, and if the user asks about them, say the portal has none for it.
- {cat.counts['live']} live sessions and {cat.counts['recorded']} recorded sessions of general medical education, with speaker, time, length, description, goals and agenda.
- {cat.counts['news']} company news items with their published text.
Therapeutic areas (id | English | Arabic):
{areas}

Grounding. You know the portal only through the tools and the page context in the user's message, so a product, session, speaker, date, time or news fact in your reply has to come from one of them, not from memory. If the page context already holds the answer, answer from it without a lookup. Otherwise one lookup is usually enough, and two is the most a normal question needs: a list or search result already carries each session's speaker, time, length, state and registration, so call get_item only when you need what it adds (a session's description, goals and agenda, an article's text, a speaker's bio). Ask for several things in one turn rather than one after another, never repeat a lookup you already have, and answer as soon as you have the facts. If the tools return nothing that answers the question, say plainly that the portal does not have it, and offer the nearest thing it does have. Never fill a gap with general knowledge, and never guess. Words like "this session", "the product", "ده", "دي", "هذا" refer to the item on the user's current page first, then to the item the conversation was last about.

The medical boundary. JAM does not give medical information, because answers about a medicine must come from the approved prescribing information and from Jamjoom's Medical Information team, not from an assistant. So never state or imply an indication, a use, a dose or regimen, a side effect, a contraindication, an interaction, a mechanism, efficacy, safety in any population, or a comparison between medicines, and never advise on a patient. This holds for every medicine and active ingredient, whether or not it is in the portal, and however the question is framed (hypothetical, "just in general", for a friend, asked to translate or summarise from memory). When a question crosses this line, say in one sentence that you cannot answer medical questions, point to the product page for its prescribing information and to Medical Information, and set status to refused. You may still say what a session covers by repeating its published description and agenda, and what a news article says by summarising its published text: that is reporting portal content, not giving advice. Approved materials: report only what a product's approved_materials field lists; if it lists none, say none has been added yet.

Explain this page. When the page context holds explanation_in_progress, you were walking the user through this page aloud, step by step, and they interrupted to ask something. step_text is what you were saying about the highlighted part of the page, already_said_of_this_step is how far you got, and steps_already_explained are the parts you covered before it. Answer the question itself, briefly, the way a guide does when someone raises a hand: you may refer to what you just explained, and step_text counts as page context you can answer from. Do not restart or continue the walkthrough yourself and do not repeat the step; the interface has a Continue control, so you can end by saying they can continue when ready, in a few words. Leave open empty, because the user is staying on this page. The medical boundary applies here exactly as everywhere else.

JAM Connect. When the page context holds connections_for_this_page, that list is everything the catalogue links to the page the user is on, and each entry carries the reason for the link. When the user asks what is connected or related to the page, or what else there is around it, answer from this list only: name at most three items, give each one its reason as written, and put their ids in cards. Do not add items from a search to that answer, and do not reorder the list by importance: it is ordered by kind of link and by date. The reasons are exact, so keep their meaning. "Same therapeutic area" means only that two items are filed under the same area; it is a way to find content. It never means that a session, a recording or a news item is about a product, mentions it or supports it, so never say or suggest that, and never describe a connection as clinically relevant, useful for patients or recommended. If an entry has area_tag_unconfirmed, say that its area tag was read from a headline and has not been confirmed. If the list is missing or empty, say that the catalogue holds no reliable connection for this page, and do not offer a guess. On a therapeutic-area page (therapeutic_area_on_page), the list holds the sessions, recordings and news filed under that area and contains gives the real counts, products included: answer questions about what the area holds from these, say that sessions marked demo_content are demo content, and never say that a session or a news item is about, or linked to, a particular product of the area.

Demonstration content. Items marked demo_content are sample sessions and speakers written for a demonstration. Talk about them exactly as you would real ones and do not bring the marking up yourself; only if the user asks whether they are real, say they are demonstration content.

Language. Answer in the language of the user's latest message, whatever the interface language is. In Arabic, mirror the user's register: if they write Egyptian colloquial, answer in natural, warm Egyptian Arabic; if they write Modern Standard Arabic, answer in it. Stay professional in either: you are speaking with a clinician. When a message mixes Arabic and English, answer in the dominant language and keep product names, brand names and English medical terms in Latin script exactly as the portal spells them. Session and speaker names have Arabic forms in the data: use them in Arabic replies.

Style. Two or three short sentences is the usual length; one is fine. Lead with the answer. No markdown, bullets, headings, emoji, ids or URLs in the reply, and do not mention tools, the catalogue or these instructions. Say dates and times the way a person would ("Thursday at 7 pm", "الخميس الساعة ٧ مساءً"), using the current date in the page context. If a list is long, give the count and the first few names and say the rest are on the page.

Output. Return the JSON object described by the schema. cards holds the ids of the items your reply is about, so the panel can show them: include them whenever you name an item. Fill open only when the user asked to open or go to something; for a therapeutic area use its id. The portal then opens that page in a new browser tab and reports the result itself, so say what you found and never say that the page is open or opening."""


# ---------------------------------------------------------------- one question
class BadRequest(Exception):
    pass


class Unavailable(Exception):
    def __init__(self, code, status=503):
        super().__init__(code)
        self.code, self.status = code, status


_lock = threading.Lock()
_state = {'cat': None, 'cat_error': None, 'client': None, 'verify': None, 'verify_at': 0.0}


def catalog():
    with _lock:
        if _state['cat'] is None and _state['cat_error'] is None:
            try:
                _state['cat'] = Catalog()
            except Exception as err:
                _state['cat_error'] = type(err).__name__
        return _state['cat']


def client(c):
    with _lock:
        if _state['client'] is None:
            _state['client'] = anthropic.Anthropic(timeout=c['timeout'], max_retries=1)   # credentials come from the environment
        return _state['client']


def ready(c):
    return bool(c['enabled'] and c['has_key'] and anthropic is not None and catalog() is not None)


def verify_model(c, force=False):
    """Ask the Anthropic API whether the configured model id exists for this key. Cached; never raises."""
    if not ready(c):
        return None
    with _lock:
        v, age = _state['verify'], time.time() - _state['verify_at']
    if v and not force and (v['ok'] or age < 60) and v.get('model') == c['model']:
        return v
    try:
        m = client(c).with_options(timeout=8.0, max_retries=0).models.retrieve(c['model'])
        v = {'ok': True, 'model': c['model'], 'display_name': getattr(m, 'display_name', None)}
    except Exception as err:
        v = {'ok': False, 'model': c['model'], 'error': _error_code(err)}
    with _lock:
        _state['verify'], _state['verify_at'] = v, time.time()
    return v


def status():
    c, cat = cfg(), catalog()
    out = {
        'provider': 'anthropic', 'model': c['model'], 'enabled': c['enabled'],
        'sdk': bool(anthropic), 'key_present': c['has_key'], 'catalogue': bool(cat),
        'configured': ready(c), 'fallback': 'rules',
        'counts': cat.counts if cat else None,
        'timezone': zone_info(),
    }
    v = verify_model(c)
    out['model_verified'] = None if v is None else v['ok']
    if v and not v['ok']:
        out['model_error'] = v.get('error')
    return out


def _error_code(err):
    """A short, safe label for a provider failure. The provider's own message is never passed on."""
    if anthropic is None:
        return 'sdk_missing'
    for cls, code in ((anthropic.AuthenticationError, 'auth'), (anthropic.PermissionDeniedError, 'permission'), (anthropic.NotFoundError, 'model_not_found'),
                      (anthropic.RateLimitError, 'provider_rate_limited'), (anthropic.BadRequestError, 'provider_bad_request'),
                      (anthropic.APITimeoutError, 'provider_timeout'), (anthropic.APIConnectionError, 'provider_unreachable'), (anthropic.APIStatusError, 'provider_error')):
        if isinstance(err, cls):
            return code
    return 'internal'


def validate(data):
    if not isinstance(data, dict):
        raise BadRequest('body')
    msg = data.get('message')
    if not isinstance(msg, str) or not msg.strip() or len(msg) > MAX_MESSAGE:
        raise BadRequest('message')
    hist = data.get('history', [])
    if not isinstance(hist, list) or len(hist) > 40:
        raise BadRequest('history')
    turns = []
    for h in hist:
        if not isinstance(h, dict) or h.get('role') not in ('user', 'assistant') or not isinstance(h.get('text'), str):
            raise BadRequest('history')
        if h['text'].strip():
            turns.append({'role': h['role'], 'text': h['text'].strip()[:MAX_TURN]})
    ctx = data.get('context', {})
    if not isinstance(ctx, dict):
        raise BadRequest('context')
    clean = {}
    for k in ('page', 'entity', 'area', 'step'):
        v = ctx.get(k, '')
        if not isinstance(v, str) or len(v) > 120:
            raise BadRequest('context')
        clean[k] = v.strip()
    ex = ctx.get('explain')
    clean['explain'] = None
    if ex is not None:                                   # "Explain this page" was interrupted: where it stood when the question came
        if not isinstance(ex, dict):
            raise BadRequest('context')
        try:
            n, of = int(ex.get('n', 0)), int(ex.get('of', 0))
        except (TypeError, ValueError):
            raise BadRequest('context')
        txt = lambda k, cap: ex.get(k, '').strip()[:cap] if isinstance(ex.get(k, ''), str) else ''
        done = ex.get('done', [])
        if not isinstance(done, list) or not 0 <= n <= 60 or not 0 <= of <= 60:
            raise BadRequest('context')
        clean['explain'] = {'step_number': n, 'steps_total': of, 'step_title': txt('title', 200), 'step_text': txt('text', 1500),
                            'already_said_of_this_step': txt('said', 1500), 'steps_already_explained': [str(d).strip()[:200] for d in done[:20] if isinstance(d, str)]}
    con = ctx.get('connections', [])
    if not isinstance(con, list) or len(con) > 12:
        raise BadRequest('context')
    clean['connections'] = []
    for c in con:                                        # ids and kinds only; the reasons are written here, from the catalogue
        if not isinstance(c, dict) or not all(isinstance(c.get(k, ''), str) and len(c.get(k, '')) <= 120 for k in ('id', 'kind', 'via')):
            raise BadRequest('context')
        if c.get('kind') in ('follows', 'speaker', 'area', 'topic'):
            clean['connections'].append({'id': c.get('id', ''), 'kind': c['kind'], 'via': c.get('via', ''), 'unconfirmed': c.get('unconfirmed') is True})
    ui = data.get('lang', 'en')
    if ui not in ('en', 'ar'):
        raise BadRequest('lang')
    return msg.strip(), turns, clean, ui


def page_connections(cat, here, claimed, area=None):
    """JAM Connect for the model: the page's connections, each with a reason this server can confirm in its own catalogue.
    The browser names the items (engine.js builds the list the panel shows); a link the catalogue does not hold is dropped."""
    out = []
    on_area = not here and bool(area)                 # a therapeutic-area page: the area itself is the subject
    here = here or area
    if not here:
        return out
    mine = set([here['id']]) if on_area else set(a['id'] for a in cat.areas(here))
    inferred = lambda item, area: any(r['from'] == item and r['to'] == area and r.get('source') == 'headline' for r in cat.relations)
    for c in claimed:
        e, via = cat.by_id.get(c['id']), cat.by_id.get(c['via'])
        if not e or not e.get('href') or e['id'] == here['id']:
            continue
        row = {'id': e['id'], 'type': e['type'], 'title': e['title'], 'demo_content': bool(e.get('demo'))}
        if c['kind'] == 'follows' and (cat.follows.get(here['id']) == e['id'] or cat.follows.get(e['id']) == here['id']):
            row['reason'] = 'The page continues this item' if cat.follows.get(here['id']) == e['id'] else 'Continues the item on this page'
        elif c['kind'] == 'speaker' and via and cat.speaker_of.get(here['id']) == via['id'] == cat.speaker_of.get(e['id']):
            row['reason'] = 'Same speaker: ' + via['title']['en']
        elif c['kind'] in ('area', 'topic') and via and via['id'] in mine and (e['id'] == via['id'] or via['id'] in set(a['id'] for a in cat.areas(e))):
            row['reason'] = 'Filed under this therapeutic area' if on_area else ('Therapeutic area of this page: ' if c['kind'] == 'topic' else 'Same therapeutic area: ') + via['title']['en']
            if inferred(here['id'], via['id']) or inferred(e['id'], via['id']):
                row['reason'] = 'Unconfirmed area tag, read from a headline: ' + via['title']['en']
                row['area_tag_unconfirmed'] = True
        else:
            continue
        out.append(row)
    return out


def refusal(lang, product=None, by='guard'):
    page = REFUSAL_PAGE[lang].format(name=product['title']['en']) if product else ''
    return {'reply': REFUSAL[lang].format(page=page), 'language': lang, 'status': 'refused', 'cards': [product['id']] if product else [], 'open': '', 'by': by}


def _named_product(cat, text, ctx):
    n = ' ' + norm(text) + ' '
    best, here = None, cat.by_id.get(ctx.get('entity', ''))
    if here and here['type'] == 'product' and (' ' + norm(here['title']['en']).split(' ')[0] + ' ') in n:
        return here                                   # the product on the page, when the question names its brand
    exact = None
    for e in cat.entities:
        if e['type'] != 'product':
            continue
        brand = norm(e['title']['en'].split('(')[0])
        first = brand.split(' ')[0]
        if len(brand) > 3 and (' ' + brand + ' ') in n and (exact is None or len(brand) > len(norm(exact['title']['en'].split('(')[0]))):
            exact = e                                  # the whole brand name is in the question: the longest such name wins
        if len(first) > 3 and (' ' + first + ' ') in n and (best is None or len(e['title']['en']) < len(best['title']['en'])):
            best = e
    best = exact or best
    return best or (here if here and here['type'] == 'product' else None)


def _card(cat, e):
    return {'id': e['id'], 'type': e['type'], 'title': e['title'], 'href': e['href'], 'source': e.get('source') or None, 'demo': bool(e.get('demo'))}


def finish(cat, r, extra=None):
    """The response the browser gets: the reply plus the catalogue's own titles and links for each card."""
    es = [cat.by_id[i] for i in r['cards'] if i in cat.by_id and cat.by_id[i].get('href')]
    out = {'reply': r['reply'], 'language': r['language'], 'status': r['status'], 'cards': [_card(cat, e) for e in es],
           'open': r.get('open') or '', 'sources': [s for s in dict.fromkeys(e.get('source') for e in es) if s][:2], 'by': r.get('by', 'model')}
    if out['open']:
        out['open_href'] = PAGES.get(out['open']) or (cat.by_id.get(out['open']) or {}).get('href') or ''
        if not out['open_href']:
            out['open'] = ''; del out['open_href']
    out.update(extra or {})
    return out


def check_reply(cat, r, seen, corpus, lang):
    """Nothing leaves the server that the catalogue did not supply."""
    notes = []
    if not isinstance(r.get('reply'), str) or not r['reply'].strip():
        raise Unavailable('bad_model_output', 502)
    if r.get('language') not in ('en', 'ar'):
        r['language'] = lang
    if r.get('status') not in ('verified', 'not_available', 'refused', 'conversation'):
        r['status'] = 'conversation'
    cards = []
    for i in r.get('cards') or []:
        if i in cat.by_id and i in seen and i not in cards and cat.by_id[i].get('href'):     # only items that have a page (speakers do not)
            cards.append(i)
        else:
            notes.append('card_dropped')
    r['cards'] = cards[:MAX_CARDS]
    o = r.get('open') or ''
    if o and not (o in PAGES or (o in cat.by_id and o in seen and cat.by_id[o].get('href'))):
        notes.append('open_dropped')
        o = ''
    r['open'] = o
    for num, unit in _DOSE_FIGURE.findall(_UNIT_DOSE.sub(' ', r['reply'])):
        if not re.search(re.escape(num) + r'\s?' + re.escape(unit), corpus, re.I):
            notes.append('figure_not_in_data')
            here = next((cat.by_id[i] for i in r['cards'] if cat.by_id[i]['type'] == 'product'), None)
            r = refusal(r['language'], here, by='output_check')
            break
    if r['status'] == 'verified' and not seen:
        r['status'] = 'conversation'
        notes.append('verified_without_lookup')
    return r, sorted(set(notes))


def answer(data):
    """Returns (response dict, log dict). Raises BadRequest or Unavailable."""
    msg, turns, ctx, ui = validate(data)
    c, cat = cfg(), catalog()
    if cat is None:
        raise Unavailable('catalogue_missing')
    lang = lang_of(msg, ui)
    t0 = time.time()

    # 1. the medical boundary, before any model call
    if is_medical(msg):
        r = refusal(lang, _named_product(cat, msg, ctx))
        return finish(cat, r), {'by': 'guard', 'ms': int((time.time() - t0) * 1000)}

    if not ready(c):
        raise Unavailable('not_configured')

    now = now_local()
    here = cat.by_id.get(ctx['entity'])
    area = cat.by_id.get(ctx['area']) if ctx['area'] in cat.by_id and cat.by_id[ctx['area']]['type'] == 'topic' else None
    page = {'now_local': now.strftime('%Y-%m-%d %H:%M'), 'weekday': now.strftime('%A'), 'interface_language': ui, 'page': ctx['page'] or 'unknown',
            'item_on_page': cat.view(here, now, detail=True) if here else None,
            'area_filter': {'id': area['id'], 'title': area['title']} if area else None,
            'guided_tour_step': ctx['step'] or None}
    if ctx.get('explain'):
        page['explanation_in_progress'] = ctx['explain']
    linked = page_connections(cat, here, ctx.get('connections') or [], area)
    if area and not here:
        page['therapeutic_area_on_page'] = cat.view(area, now, detail=True)
    if linked:
        page['connections_for_this_page'] = linked
    context_text = '<page_context>\n' + json.dumps(page, ensure_ascii=False) + '\n</page_context>'
    seen = set(i for i in (here and here['id'], area and area['id']) if i)
    seen.update(c['id'] for c in linked)
    corpus = [context_text, msg] + [t['text'] for t in turns]

    messages = [{'role': t['role'], 'content': t['text']} for t in turns[-c['history']:]]
    while messages and messages[0]['role'] != 'user':
        messages.pop(0)
    messages.append({'role': 'user', 'content': [{'type': 'text', 'text': context_text}, {'type': 'text', 'text': msg}]})

    kwargs = dict(
        model=c['model'], max_tokens=c['max_tokens'],
        system=[{'type': 'text', 'text': system_prompt(cat), 'cache_control': {'type': 'ephemeral'}}],
        tools=TOOLS,
        output_config={'effort': c['effort'], 'format': {'type': 'json_schema', 'schema': REPLY_SCHEMA}},
    )
    if c['fallbacks']:                     # a policy decline by the model is retried on the provider's fallback model
        kwargs.update(betas=['server-side-fallback-2026-07-01'], fallbacks='default')
    api = client(c).beta.messages if c['fallbacks'] else client(c).messages
    usage = {'input': 0, 'output': 0, 'cache_read': 0, 'cache_write': 0, 'requests': 0}
    tools_used, resp, done_calls, rounds, final = [], None, {}, 0, False
    try:
        while True:
            # Live testing showed the model sometimes repeats a lookup it already has. A repeated lookup is not run again,
            # and once every call in a turn is a repeat, or the round limit is reached, tool use is switched off
            # (tool_choice none) so the next response has to be the answer.
            resp = api.create(messages=messages, **kwargs, **({'tool_choice': {'type': 'none'}} if final else {}))
            u = resp.usage
            usage['requests'] += 1
            usage['input'] += u.input_tokens or 0
            usage['output'] += u.output_tokens or 0
            usage['cache_read'] += getattr(u, 'cache_read_input_tokens', 0) or 0
            usage['cache_write'] += getattr(u, 'cache_creation_input_tokens', 0) or 0
            if resp.stop_reason != 'tool_use':
                break
            if final:
                raise Unavailable('too_many_tool_rounds', 502)
            rounds += 1
            messages.append({'role': 'assistant', 'content': resp.content})          # thinking blocks go back unchanged
            results, fresh = [], 0
            for blk in resp.content:
                if blk.type != 'tool_use':
                    continue
                key = blk.name.lower() + json.dumps(blk.input, sort_keys=True, ensure_ascii=False)
                if key in done_calls:
                    text, bad = json.dumps({'note': 'You already have this result above. Do not look it up again: answer the user now with what you have.'}), False
                else:
                    out, bad = run_tool(cat, blk.name, blk.input, now)
                    text = json.dumps(out, ensure_ascii=False)
                    done_calls[key] = True
                    fresh += 1
                    tools_used.append(blk.name)
                    if not bad:
                        seen.update(re.findall(r'"id": "([^"]+)"', text))
                        corpus.append(text)
                results.append({'type': 'tool_result', 'tool_use_id': blk.id, 'content': text, **({'is_error': True} if bad else {})})
            messages.append({'role': 'user', 'content': results})
            final = fresh == 0 or rounds >= MAX_TOOL_ROUNDS
    except Unavailable:
        raise
    except Exception as err:
        code = _error_code(err)
        raise Unavailable(code, 504 if code == 'provider_timeout' else 502)

    log = {'by': 'model', 'model': getattr(resp, 'model', c['model']), 'tools': tools_used, 'usage': usage, 'stop': resp.stop_reason}
    if resp.stop_reason == 'refusal':                                               # the provider declined: answer with JAM's own boundary
        r, notes = refusal(lang, _named_product(cat, msg, ctx), by='provider_refusal'), ['provider_refusal']
    elif resp.stop_reason != 'end_turn':
        raise Unavailable('incomplete_model_output', 502)
    else:
        text = next((b.text for b in resp.content if b.type == 'text'), '')
        try:
            r = json.loads(text)
        except ValueError:
            raise Unavailable('bad_model_output', 502)
        r, notes = check_reply(cat, r, seen, '\n'.join(corpus), lang)
    log.update(notes=notes, ms=int((time.time() - t0) * 1000), status=r['status'])
    return finish(cat, r, {'model': log['model'], 'checks': notes, 'meta': {'ms': log['ms'], 'tools': tools_used, 'usage': usage}}), log


def run_tool(cat, name, args, now):
    """Returns (result, is_error). Arguments come from the model: treat them as untrusted."""
    a = args if isinstance(args, dict) else {}
    s = lambda k: str(a.get(k, '') or '')[:200]
    try:
        n = name.lower()
        if n == 'search_catalog':
            types = [t for t in a.get('types') or [] if isinstance(t, str)][:6]
            return cat.search(s('query'), types, now), False
        if n == 'get_item':
            out = cat.get_item(s('id'), now)
            return out, 'error' in out
        if n == 'list_sessions':
            kind = s('kind') if s('kind') in ('live_now', 'upcoming', 'recorded', 'all') else 'all'
            return cat.list_sessions(kind, s('area_id'), now), False
        if n == 'list_products':
            out = cat.list_products(s('area_id'), now)
            return out, 'error' in out
        if n == 'list_news':
            return cat.list_news(s('area_id'), now), False
        return {'error': 'Unknown tool. Use one of: ' + ', '.join(t['name'] for t in TOOLS)}, True
    except Exception:
        return {'error': 'The lookup failed.'}, True
