"""Local server for the Jamjoom HCP Portal demo.

Serves the static site in ./visual-directions and two small APIs for JAM:

  GET  /api/tts/status  -> {"configured": bool, "provider": "elevenlabs", "model": "...", "languages": ["en", "ar"]}
  POST /api/tts         -> audio/mpeg, streamed.  Body: {"text": "...", "lang": "en"|"ar", "prev": "...", "next": "..."}
  GET  /api/tts/keys    -> {"key_count": n, "keys": [{"position", "state": "ok"|"exhausted"|"invalid", "voice_en", "voice_ar"}]}
                           ElevenLabs keys: ELEVENLABS_API_KEY, then ELEVENLABS_API_KEY_2, _3 ... The next key is used only
                           when the current one answers quota_exceeded. Positions and states only, never a key.
  GET  /api/chat/status -> {"configured": bool, "provider": "anthropic", "model": "...", "model_verified": bool|null, ...}
  POST /api/chat        -> JSON reply from jam_ai.py.  Body: {"message": "...", "lang": "en"|"ar",
                           "history": [{"role": "user"|"assistant", "text": "..."}], "context": {"page", "entity", "area", "step"}}

Hosting (all optional; unset, the server behaves as it always has on one computer):
  HOST                  address to listen on. 127.0.0.1 unless set; a host such as Render needs 0.0.0.0.
  JAM_ALLOWED_ORIGINS   comma-separated origins of pages on another address that may call the APIs (CORS),
                        for example https://ali-usama-gaber.github.io
  JAM_DEMO_CODE         when set, POST /api/chat and POST /api/tts need the header X-Demo-Code with this value.
                        Hosted (any of: HOST not this computer, JAM_ALLOWED_ORIGINS set, JAM_SERVE_SITE=0, or running
                        on Render) and no code set: chat, voice and key status refuse every request. Never open.
  JAM_TIMEZONE          IANA zone for "now" and session times in JAM's answers, e.g. Asia/Riyadh. Unset: this computer's.
  JAM_DAILY_CHAT_LIMIT  questions a day, all visitors together (0 or unset: no limit)
  JAM_DAILY_TTS_CHARS   characters of speech a day, all visitors together (0 or unset: no limit)
  JAM_SERVE_SITE=0      APIs only: the pages are served somewhere else
  JAM_TRUST_PROXY=1     behind the host's proxy: take the visitor's address from X-Forwarded-For for the rate limits
  GET  /healthz         -> {"ok": true}
  GET  /api/access      -> {"access": "open"|"ok"|"code_required"|"not_configured"}

API keys (ElevenLabs, Anthropic) are read from the environment (or from a .env file next to this script) and are only
ever used here, on the server. They are never sent to the browser and never written to a log.
The voice API needs only the standard library; the chat API also needs the anthropic package (requirements.txt).
  python server.py [port]
"""
import hmac
import json
import re
import os
import sys
import threading
import time
import urllib.error
import urllib.request
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse

ROOT = os.path.dirname(os.path.abspath(__file__))
SITE = os.path.join(ROOT, 'visual-directions')
MAX_CHARS = 3000            # one request is one whole reply: a single generation keeps one tempo and has no seams
RATE = (40, 60.0)           # at most 40 requests a minute from one address
CHAT_RATE = (20, 60.0)      # at most 20 questions a minute from one address
_hits = {}
_chat_hits = {}


def load_env(path):
    """KEY=value lines from .env; real environment variables win."""
    if not os.path.isfile(path):
        return
    with open(path, encoding='utf-8') as f:
        for line in f:
            line = line.strip()
            if not line or line.startswith('#') or '=' not in line:
                continue
            k, v = line.split('=', 1)
            k, v = k.strip(), v.strip().strip('"').strip("'")
            if k and v and k not in os.environ:
                os.environ[k] = v


load_env(os.path.join(ROOT, '.env'))


def _int(name):
    try:
        return max(0, int(os.environ.get(name, '') or 0))
    except ValueError:
        return 0


HOST = os.environ.get('HOST', '') or '127.0.0.1'
ALLOWED = {o.strip().rstrip('/') for o in os.environ.get('JAM_ALLOWED_ORIGINS', '').split(',') if o.strip()}
DEMO_CODE = os.environ.get('JAM_DEMO_CODE', '').strip()
SERVE_SITE = os.environ.get('JAM_SERVE_SITE', '1') != '0'
TRUST_PROXY = os.environ.get('JAM_TRUST_PROXY', '') == '1'
DAILY = {'chat': _int('JAM_DAILY_CHAT_LIMIT'), 'tts': _int('JAM_DAILY_TTS_CHARS')}   # 0: no limit
# Hosted: reachable from somewhere other than this computer's own pages. A hosted server with no access code refuses to spend anything.
HOSTED = HOST not in ('127.0.0.1', 'localhost', '::1') or bool(ALLOWED) or not SERVE_SITE or bool(os.environ.get('RENDER'))
CODE_RATE = (10, 60.0)      # wrong access codes from one address: ten a minute, then wait
_code_hits = {}
_day = {'date': '', 'chat': 0, 'tts': 0}
_day_lock = threading.Lock()


def spend(kind, n):
    """Count n against today's allowance (UTC day, all visitors together). False when it would go over.
    A negative n gives back what a failed request did not use. Kept in memory: a restart starts the day again."""
    with _day_lock:
        today = time.strftime('%Y-%m-%d', time.gmtime())
        if _day['date'] != today:
            _day.update(date=today, chat=0, tts=0)
        if n > 0 and DAILY[kind] and _day[kind] + n > DAILY[kind]:
            return False
        _day[kind] = max(0, _day[kind] + n)
        return True
import jam_ai                                         # after .env is loaded: it reads its settings from the environment


KEY_NAME = re.compile(r'^ELEVENLABS_API_KEY(?:_(\d+))?$')
QUOTA_HOLD = 3600.0         # a key that reported quota_exceeded is left alone for an hour, then tried again
_keys = {}                  # key position -> {'state', 'until', 'why', 'voices'}; positions and codes only, never a key
_keys_lock = threading.Lock()


def api_keys():
    """[(position, key)]: ELEVENLABS_API_KEY is 1, then ELEVENLABS_API_KEY_2, _3 ... in number order. A repeated value counts once."""
    found = []
    for name, v in os.environ.items():
        m = KEY_NAME.match(name.upper())
        v = v.strip()
        if m and v:
            found.append((int(m.group(1) or 1), v))
    found.sort()
    out, seen = [], set()
    for pos, v in found:
        if v not in seen:
            seen.add(v)
            out.append((pos, v))
    return out


def _st(pos):
    return _keys.setdefault(pos, {'state': 'ok', 'until': 0.0, 'why': '', 'voices': {}})


def key_mark(pos, state, why='', hold=0.0):
    with _keys_lock:
        _st(pos).update(state=state, why=why, until=time.time() + hold if hold else 0.0)


def key_voice(pos, lang, ok):
    with _keys_lock:
        _st(pos)['voices'][lang] = ok


def key_usable(pos, lang):
    """False for a key that is invalid, still inside its quota hold, or known not to have this language's voice."""
    with _keys_lock:
        s = _st(pos)
        if s['state'] == 'exhausted' and time.time() >= s['until']:
            s.update(state='ok', why='', until=0.0)
        return s['state'] == 'ok' and s['voices'].get(lang) is not False


def classify(code, raw):
    """(category, provider's short code). Only the provider's own quota_exceeded code counts as a quota failure."""
    why = ''
    try:
        d = json.loads(raw.decode('utf-8')).get('detail')
        why = re.sub(r'[^a-z_]', '', str(d.get('status', '')).lower())[:40] if isinstance(d, dict) else ''
    except Exception:
        pass
    if why == 'quota_exceeded':
        return 'quota', why
    if code == 429 or why in ('too_many_concurrent_requests', 'system_busy', 'rate_limit_exceeded'):
        return 'rate_limit', why
    if why == 'voice_not_found' or code == 404:
        return 'voice', why
    if code in (401, 403):
        return 'invalid_key', why
    if code in (400, 422):
        return 'bad_request', why
    return 'provider', why


def provider_tts(url, body, key):
    req = urllib.request.Request(url, data=body, method='POST', headers={'xi-api-key': key, 'Content-Type': 'application/json', 'Accept': 'audio/mpeg'})
    return urllib.request.urlopen(req, timeout=30)


def provider_get(url, key):
    with urllib.request.urlopen(urllib.request.Request(url, headers={'xi-api-key': key}), timeout=20) as r:
        return r.read()


def check_voices():
    """Once, at startup: can each key see the configured English and Arabic voices? Costs no characters."""
    c = cfg()
    for pos, key in c['keys']:
        for lang in ('en', 'ar'):
            if not c['voice'][lang]:
                continue
            try:
                provider_get('https://api.elevenlabs.io/v1/voices/%s' % c['voice'][lang], key)
                key_voice(pos, lang, True)
            except urllib.error.HTTPError as err:
                kind, why = classify(err.code, err.read())
                if kind == 'voice':
                    key_voice(pos, lang, False)
                elif kind == 'invalid_key' and why != 'missing_permissions':    # a key limited to speech cannot list voices: leave it unknown
                    key_mark(pos, 'invalid', why or 'unauthorized')
                sys.stderr.write('voice check: key %d %s %s %s\n' % (pos, lang, kind, why))
            except Exception:
                sys.stderr.write('voice check: key %d %s unreachable\n' % (pos, lang))


def keys_status():
    """Safe to show: positions, states and short codes. No key, no voice id, no quota figure."""
    c, now, out = cfg(), time.time(), []
    with _keys_lock:
        for pos, _ in c['keys']:
            s = _st(pos)
            if s['state'] == 'exhausted' and now >= s['until']:
                s.update(state='ok', why='', until=0.0)
            v = lambda l: {True: 'ok', False: 'no_access'}.get(s['voices'].get(l), 'unknown')
            row = {'position': pos, 'state': s['state'], 'voice_en': v('en'), 'voice_ar': v('ar')}
            if s['why']:
                row['last_error'] = s['why']
            if s['state'] == 'exhausted':
                row['retry_in_seconds'] = int(s['until'] - now)
            out.append(row)
    return {'configured': configured(c), 'key_count': len(out), 'keys': out}


def cfg():
    e = os.environ.get
    ks = api_keys()
    return {
        'keys': ks,
        'key': ks[0][1] if ks else '',
        'voice': {'en': e('ELEVENLABS_VOICE_ID_EN', ''), 'ar': e('ELEVENLABS_VOICE_ID_AR', '') or e('ELEVENLABS_VOICE_ID_EN', '')},
        'model': e('ELEVENLABS_MODEL_ID', '') or 'eleven_multilingual_v2',
        'format': e('ELEVENLABS_OUTPUT_FORMAT', 'mp3_44100_128'),
        'speed': {'en': float(e('ELEVENLABS_SPEED_EN', '') or e('ELEVENLABS_SPEED', '') or 1.15), 'ar': float(e('ELEVENLABS_SPEED_AR', '') or e('ELEVENLABS_SPEED', '') or 1.15)},
        'stability': float(e('ELEVENLABS_STABILITY', '') or 0.45),
    }


def configured(c):
    return bool(c['key'] and c['voice']['en'])


class Handler(SimpleHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'

    def __init__(self, *a, **k):
        super().__init__(*a, directory=SITE, **k)

    def log_message(self, fmt, *args):          # one short line per request; never a header or a body
        sys.stderr.write('%s %s\n' % (self.log_date_time_string(), fmt % args))

    def end_headers(self):
        o = (self.headers.get('Origin') or '').rstrip('/')
        if o and o in ALLOWED and self.path.startswith('/api/'):      # a page on an allowed address may read the reply
            self.send_header('Access-Control-Allow-Origin', o)
            self.send_header('Vary', 'Origin')
        if not self.path.startswith('/api/'):
            self.send_header('Cache-Control', 'no-cache')     # the site is edited while it is being reviewed
        if self.command == 'POST':
            self.send_header('Connection', 'close')           # POST connections are closed after the reply: say so, or the browser reuses a dead socket
        super().end_headers()

    def _json(self, code, obj):
        body = json.dumps(obj).encode('utf-8')
        self.send_response(code)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()
        try:
            self.wfile.write(body)
        except (BrokenPipeError, ConnectionError):
            pass                                              # the browser gave up waiting (a newer question, a closed page)

    def _same_origin(self):                                  # this site's own pages, or a page on an allowed address
        o = self.headers.get('Origin')
        return not o or urlparse(o).netloc == self.headers.get('Host') or o.rstrip('/') in ALLOWED

    def _access(self):
        """'open': no code is set (one computer). 'ok': the request carries the code. 'code_required': it does not.
        'not_configured': hosted with no code set; nothing is answered until the owner sets one."""
        if not DEMO_CODE:
            return 'not_configured' if HOSTED else 'open'
        got = (self.headers.get('X-Demo-Code') or '').strip()
        if got and hmac.compare_digest(got.encode('utf-8'), DEMO_CODE.encode('utf-8')):
            return 'ok'
        if got:
            self._limited(_code_hits, CODE_RATE)              # a wrong code counts against this address
        return 'code_required'

    def _refused(self):
        """The reply for a request that may not use the AI or the voice, or None when it may."""
        a = 'code_required' if self._locked() else self._access()
        if a == 'not_configured':                            # says what is wrong, and nothing else
            return 503, {'error': 'access_not_configured', 'detail': 'The demo access code is not set on the server.', 'fallback': 'rules'}
        if a == 'code_required':
            return 401, {'error': 'access_code', 'fallback': 'rules'}
        return None

    def _locked(self):                                       # too many wrong codes from this address: no more tries for a minute
        now, q = time.time(), _code_hits.get(self._ip(), [])
        return len([t for t in q if now - t < CODE_RATE[1]]) > CODE_RATE[0]

    def _ip(self):
        if TRUST_PROXY:
            f = (self.headers.get('X-Forwarded-For') or '').split(',')[0].strip()
            if f:
                return f
        return self.client_address[0]

    def do_OPTIONS(self):                                    # the browser asks first, before a request from another address
        o = (self.headers.get('Origin') or '').rstrip('/')
        if not self.path.startswith('/api/') or o not in ALLOWED:
            return self._json(403, {'error': 'forbidden'})
        self.send_response(204)
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type, X-Demo-Code')
        self.send_header('Access-Control-Max-Age', '600')
        self.send_header('Content-Length', '0')
        self.end_headers()

    def _limited(self, hits=_hits, rate=RATE):
        now, ip = time.time(), self._ip()
        q = [t for t in hits.get(ip, []) if now - t < rate[1]]
        q.append(now)
        hits[ip] = q
        return len(q) > rate[0]

    def _chat(self):
        """POST /api/chat. Every failure is a short code; the browser then answers with its own rules."""
        if not self._same_origin():
            return self._json(403, {'error': 'forbidden'})
        no = self._refused()
        if no:
            return self._json(*no)
        if 'application/json' not in (self.headers.get('Content-Type') or '').lower():
            return self._json(415, {'error': 'unsupported_media_type'})
        if self._limited(_chat_hits, CHAT_RATE):
            return self._json(429, {'error': 'rate_limited'})
        try:
            n = int(self.headers.get('Content-Length') or 0)
            if n <= 0 or n > jam_ai.MAX_BODY:
                raise ValueError
            data = json.loads(self.rfile.read(n).decode('utf-8'))
        except Exception:
            return self._json(400, {'error': 'bad_request'})
        if not spend('chat', 1):
            sys.stderr.write('%s chat daily limit reached\n' % self.log_date_time_string())
            return self._json(429, {'error': 'daily_limit', 'fallback': 'rules'})
        try:
            out, log = jam_ai.answer(data)
        except jam_ai.BadRequest as err:
            return self._json(400, {'error': 'bad_request', 'field': str(err)})
        except jam_ai.Unavailable as err:
            sys.stderr.write('%s chat unavailable: %s\n' % (self.log_date_time_string(), err.code))
            return self._json(err.status, {'error': err.code, 'fallback': 'rules'})
        except Exception as err:                              # never a traceback or a provider message to the browser
            sys.stderr.write('%s chat error: %s\n' % (self.log_date_time_string(), type(err).__name__))
            return self._json(500, {'error': 'internal', 'fallback': 'rules'})
        # the log line carries counts and labels only: no question, no reply, no key
        sys.stderr.write('%s chat %s\n' % (self.log_date_time_string(), json.dumps(log, ensure_ascii=True)))
        return self._json(200, out)

    def do_GET(self):
        path = urlparse(self.path).path
        if path == '/healthz':
            return self._json(200, {'ok': True})
        if path.startswith('/api/') and self._locked():
            return self._json(429, {'error': 'rate_limited'})
        if path == '/api/access':
            return self._json(200, {'access': self._access()})
        if path == '/api/tts/status':
            c = cfg()
            return self._json(200, {'configured': configured(c), 'provider': 'elevenlabs', 'model': c['model'], 'languages': ['en', 'ar'], 'access': self._access()})
        if path == '/api/tts/keys':
            no = self._refused()
            if no:
                return self._json(*no)
            return self._json(200, keys_status())
        if path == '/api/chat/status':
            return self._json(200, dict(jam_ai.status(), access=self._access()))
        if path.startswith('/api/'):
            return self._json(404, {'error': 'not_found'})
        if not SERVE_SITE:                                    # APIs only: the pages live on another address
            return self._json(404, {'error': 'not_found', 'service': 'jam-backend'})
        return super().do_GET()

    def do_HEAD(self):
        if not SERVE_SITE or self.path.startswith('/api/'):
            self.send_response(404 if self.path != '/healthz' else 200)
            self.send_header('Content-Length', '0')
            return self.end_headers()
        return super().do_HEAD()

    def do_POST(self):
        self.close_connection = True                          # an unread body must never be parsed as the next request
        if urlparse(self.path).path == '/api/chat':
            return self._chat()
        if urlparse(self.path).path != '/api/tts':
            return self._json(404, {'error': 'not_found'})
        if not self._same_origin():
            return self._json(403, {'error': 'forbidden'})
        no = self._refused()
        if no:
            return self._json(*no)
        if self._limited():
            return self._json(429, {'error': 'rate_limited'})
        c = cfg()
        if not configured(c):
            return self._json(503, {'error': 'not_configured'})
        try:
            n = int(self.headers.get('Content-Length') or 0)
            if n <= 0 or n > 40000:
                raise ValueError
            data = json.loads(self.rfile.read(n).decode('utf-8'))
            text = str(data.get('text', '')).strip()
            lang = data.get('lang') if data.get('lang') in ('en', 'ar') else 'en'
            if not text or len(text) > MAX_CHARS:
                raise ValueError
        except Exception:
            return self._json(400, {'error': 'bad_request'})
        if not spend('tts', len(text)):
            sys.stderr.write('%s tts daily limit reached\n' % self.log_date_time_string())
            return self._json(429, {'error': 'daily_limit'})
        payload = {
            'text': text,
            'model_id': c['model'],
            'voice_settings': {'stability': c['stability'], 'similarity_boost': 0.8, 'style': 0.0, 'use_speaker_boost': True, 'speed': max(0.7, min(1.2, c['speed'][lang]))},
        }
        if c['model'] in ('eleven_flash_v2_5', 'eleven_turbo_v2_5'):
            payload['language_code'] = lang                    # these models accept a forced language
        for k, src in (('previous_text', 'prev'), ('next_text', 'next')):   # keeps the intonation continuous across pieces
            v = str(data.get(src, '')).strip()[:400]
            if v:
                payload[k] = v
        url = 'https://api.elevenlabs.io/v1/text-to-speech/%s/stream?output_format=%s' % (c['voice'][lang], c['format'])
        body = json.dumps(payload).encode('utf-8')
        # One pass over the keys, in order. Only a confirmed quota_exceeded moves on to the next key, with the same
        # request and the same voice; every other failure ends the request. Nothing has been sent to the browser yet,
        # so it receives one reply and plays one audio.
        up, stamp, skipped = None, self.log_date_time_string(), set()
        for pos, key in c['keys']:
            if not key_usable(pos, lang):
                skipped.add(_st(pos)['state'])
                continue
            try:
                up = provider_tts(url, body, key)
            except urllib.error.HTTPError as err:
                kind, why = classify(err.code, err.read())
                if kind == 'quota':
                    key_mark(pos, 'exhausted', why, hold=QUOTA_HOLD)
                    skipped.add('exhausted')
                    sys.stderr.write('%s tts key %d quota_exceeded; trying the next key\n' % (stamp, pos))
                    continue
                if kind == 'invalid_key':
                    key_mark(pos, 'invalid', why or 'unauthorized')       # not tried again until the server restarts
                elif kind == 'voice':
                    key_voice(pos, lang, False)                           # this key cannot use this voice: never another voice
                sys.stderr.write('%s tts key %d %s %s %s\n' % (stamp, pos, kind, err.code, why))
                spend('tts', -len(text))                                   # nothing was spoken: give the characters back
                if kind == 'rate_limit':
                    return self._json(503, {'error': 'provider_busy', 'reason': 'rate_limit'})
                return self._json(502, {'error': 'provider_error', 'status': err.code, 'reason': why or kind})   # the provider's message is not passed on
            except Exception:
                sys.stderr.write('%s tts key %d unreachable\n' % (stamp, pos))
                spend('tts', -len(text))
                return self._json(502, {'error': 'provider_unreachable'})
            key_voice(pos, lang, True)
            break
        if up is None:
            why = 'quota_exceeded' if 'exhausted' in skipped else 'no_usable_key'
            sys.stderr.write('%s tts no key left: %s\n' % (stamp, why))
            spend('tts', -len(text))
            return self._json(502, {'error': 'provider_error', 'status': 401, 'reason': why})
        try:
            self.send_response(200)
            self.send_header('Content-Type', 'audio/mpeg')
            self.send_header('Transfer-Encoding', 'chunked')
            self.send_header('Cache-Control', 'no-store')
            self.end_headers()
            while True:
                chunk = up.read(4096)
                if not chunk:
                    break
                self.wfile.write(b'%X\r\n' % len(chunk) + chunk + b'\r\n')
                self.wfile.flush()
            self.wfile.write(b'0\r\n\r\n')
        except (BrokenPipeError, ConnectionError):
            pass                                              # the listener stopped JAM mid-sentence
        finally:
            up.close()


if __name__ == '__main__':
    port = int(sys.argv[1]) if len(sys.argv) > 1 else int(os.environ.get('PORT', '4173'))
    c = cfg()
    print('Jamjoom HCP Portal demo  http://localhost:%d/v2/home.html' % port if SERVE_SITE else 'JAM backend (APIs only) on port %d' % port)
    if HOSTED and not DEMO_CODE:
        print('WARNING: hosted without JAM_DEMO_CODE. AI chat, voice and key status refuse every request until it is set.')
    print('Time zone for JAM answers: %s' % json.dumps(jam_ai.zone_info()))
    print('Access: %s; allowed page origins: %s; daily limits: %s questions, %s speech characters' % ('code required' if DEMO_CODE else 'REFUSING (hosted, no JAM_DEMO_CODE)' if HOSTED else 'open (this computer, no JAM_DEMO_CODE)', ', '.join(sorted(ALLOWED)) or 'this server only', DAILY['chat'] or 'none', DAILY['tts'] or 'none'))
    print('JAM voice: %s' % ('ElevenLabs configured (model %s, %d key%s); see GET /api/tts/keys' % (c['model'], len(c['keys']), '' if len(c['keys']) == 1 else 's') if configured(c) else 'ElevenLabs NOT configured; the browser voice is used. See .env.example'))
    if configured(c):
        threading.Thread(target=check_voices, daemon=True).start()
    a = jam_ai.cfg()
    print('JAM chat:  %s' % ('Anthropic key present (model %s); see GET /api/chat/status' % a['model'] if jam_ai.ready(a) else 'AI NOT configured; the rule engine answers. See .env.example'))
    ThreadingHTTPServer((HOST, port), Handler).serve_forever()
