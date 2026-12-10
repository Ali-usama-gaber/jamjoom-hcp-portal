/* The relevance engine. Pure functions over the content graph (data.js) and one HCP's context.
   It ranks eligible content, and for every item returns the parts that produced its place, each tagged with its basis:
     observed  = something the doctor did (an event)
     selected  = something the doctor chose (a followed topic)
     linked    = a documented relationship in approved metadata
     timing    = a date (upcoming, newly published)
     editorial = placed by the Jamjoom team
   Nothing is recommended on a shared word; an item needs a relationship, a choice, an event or an editorial decision.
   In production this runs on the server behind GET /briefing and GET /entities/{id}/connections; the shapes stay the same. */
(() => {
  const JJ = window.JJ, { entities, relations, REL, sample, now, day } = JJ;
  const q = new URLSearchParams(location.search), store = !q.has('nostore');
  const byId = Object.fromEntries(entities.map(e => [e.id, e]));
  const read = (k, d) => { try { return store ? JSON.parse(localStorage.getItem(k)) || d : d; } catch (e) { return d; } };
  const write = (k, v) => { try { if (store) localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };

  // ---- the doctor's context: choices, consent, and events (sample history plus what really happens on this device) ----
  // Whose context: the signed-in doctor's (kept under their own keys). A guest is never observed. The sample history belongs to one
  // demonstration account only, so no real account ever starts with someone else's activity.
  const A = JJ.auth, K = A.key, demo = !!(A.user && A.user.sampleActivity);
  const prefs = Object.assign(demo ? { on: sample.consent.activity, interests: sample.interests.slice() } : { on: false, interests: [] }, read(K('jjPrefs'), {}));
  if (!A.signedIn) prefs.on = false;
  const local = read(K('jjEvents'), []);
  const events = () => prefs.on ? (demo ? sample.events : []).concat(local) : [];
  function record(kind, id, extra) {
    if (!prefs.on || !store || q.has('as')) return;        // no consent, no record; the ?as= review switch only looks
    const last = local[local.length - 1];
    if (kind === 'view' && last && last.kind === 'view' && last.id === id && now - last.at < 30 * 60e3) return;   // one visit, not every reload
    local.push(Object.assign({ kind, id, at: now }, extra)); write(K('jjEvents'), local.slice(-200));
  }
  const savePrefs = () => write(K('jjPrefs'), prefs);
  const forget = () => { local.length = 0; write(K('jjEvents'), []); };

  // ---- graph helpers ----
  const edges = id => relations.filter(r => r.from === id || r.to === id).map(r => ({ other: r.from === id ? r.to : r.from, rel: r.rel, out: r.from === id, source: r.source }));
  const topicsOf = id => byId[id] && byId[id].type === 'topic' ? [id] : edges(id).filter(e => byId[e.other] && byId[e.other].type === 'topic').map(e => e.other);
  const relLabel = e => REL[e.rel][e.out ? 0 : 1];
  // "It ___ X": how an item's own metadata relates it to X
  const VERB = { covers: ['covers', 'يتناول'], discusses: ['discusses', 'يناقش'], 'resource-of': ['is an approved resource for', 'مرجع معتمد لـ'], about: ['is about', 'يتعلق بـ'], 'refers-to': ['refers to', 'يشير إلى'], follows: ['continues', 'تكملة لـ'], 'presented-by': ['is presented by', 'يقدّمه'], 'in-area': ['belongs to', 'ينتمي إلى'] };
  const verb = (e, l) => e.out ? VERB[e.rel][l === 'ar' ? 1 : 0] : (l === 'ar' ? 'مرتبط بـ' : 'is connected to');

  // ---- what was observed, per entity. Recent events count more (half-life 30 days). Counts are kept so reasons can state them. ----
  const W = { view: 1, open: 1.5, watch: 2, save: 2, register: 3 };
  function activity() {
    const m = {};
    events().forEach(ev => {
      const id = ev.id.split('@')[0], a = m[id] || (m[id] = { id, n: 0, views: 0, weight: 0, last: 0, first: now, progress: 0, savedVersion: 0, registered: false, sample: true });
      const age = Math.max(0, (now - ev.at) / day);
      a.n++; if (ev.kind === 'view') a.views++;
      a.weight += (W[ev.kind] || 1) * Math.pow(.5, age / 30);
      a.last = Math.max(a.last, ev.at); a.first = Math.min(a.first, ev.at);
      if (ev.progress != null) a.progress = Math.max(a.progress, ev.progress);
      if (ev.kind === 'save') a.savedVersion = Number(ev.id.split('@')[1] || 1);
      if (ev.kind === 'register') a.registered = true;
      if (!ev.sample) a.sample = false;
    });
    Object.values(m).forEach(a => { a.affinity = 1 - Math.exp(-a.weight / 2.5); a.days = Math.max(1, Math.ceil((now - a.first) / day)); });
    return m;
  }

  // ---- ranking ----
  const RANKED = ['live', 'recorded', 'evidence', 'document', 'video', 'news'];
  function rank(opts) {
    const context = opts && opts.context, act = activity(), out = [], skipped = [];
    entities.forEach(e => {
      if (!RANKED.includes(e.type) || e.id === context) return;
      // eligibility comes first and is not a score: unapproved, past or finished items are simply not candidates
      if (e.status !== 'approved') return skipped.push({ id: e.id, why: 'not approved' });
      if (e.type === 'live' && e.starts + e.minutes * 6e4 < now) return skipped.push({ id: e.id, why: 'event is over' });
      const mine = act[e.id], ed = edges(e.id), tp = topicsOf(e.id), parts = [];
      if (mine && mine.progress >= 1) return skipped.push({ id: e.id, why: 'already completed' });

      if (context) {
        const direct = ed.find(x => x.other === context);
        if (direct) parts.push({ basis: 'linked', kind: 'context', w: 40, rel: direct, to: context });
        else if (tp.some(x => topicsOf(context).includes(x))) parts.push({ basis: 'linked', kind: 'context-topic', w: 14, topic: tp.find(x => topicsOf(context).includes(x)), to: context });
      }
      const followed = tp.find(x => prefs.interests.includes(x));
      if (followed) parts.push({ basis: 'selected', kind: 'interest', w: 22, topic: followed });

      // the strongest single observed link only, so one habit is not counted several times
      let best = null;
      Object.values(act).forEach(a => {
        if (a.id === e.id || a.affinity < .15 || !byId[a.id]) return;
        const direct = ed.find(x => x.other === a.id), shared = tp.find(x => topicsOf(a.id).includes(x));
        const w = direct ? 30 * a.affinity : shared && ['product', 'topic'].includes(byId[a.id].type) ? 12 * a.affinity : 0;
        if (w && (!best || w > best.w)) best = { basis: 'observed', kind: direct ? 'seen-linked' : 'seen-topic', w, via: a, rel: direct, topic: shared };
      });
      if (best) parts.push(best);

      if (mine && mine.progress > 0) parts.push({ basis: 'observed', kind: 'continue', w: 30, progress: mine.progress });
      const updated = !!(mine && mine.savedVersion && e.version > mine.savedVersion);
      if (updated) parts.push({ basis: 'observed', kind: 'updated', w: 12 });
      if (mine && mine.registered) parts.push({ basis: 'observed', kind: 'registered', w: 20 });
      if (e.type === 'live') { const d = (e.starts - now) / day; if (d <= 14) parts.push({ basis: 'timing', kind: 'soon', w: 10 + 24 * (1 - Math.max(0, d) / 14), days: Math.max(0, Math.round(d)) }); }
      else if (e.published) { const d = (now - e.published) / day; if (d <= 14) parts.push({ basis: 'timing', kind: 'fresh', w: 10 * (1 - d / 14), days: Math.round(d) }); }
      if (e.editorial) parts.push({ basis: 'editorial', kind: 'editorial', w: 16 });
      if (mine && !mine.progress && !updated && mine.n && e.type !== 'live') parts.push({ basis: 'observed', kind: 'opened', w: -14, n: mine.n });

      // timing alone is never a reason to show something: there must be a link, a choice, an event or an editorial decision
      const grounded = parts.some(p => p.w > 0 && p.basis !== 'timing');
      const score = parts.reduce((s, p) => s + p.w, 0);
      if (!grounded || score < 12) return skipped.push({ id: e.id, why: 'no grounded reason' });
      parts.sort((a, b) => b.w - a.w);
      out.push({ id: e.id, entity: e, score, parts, primary: parts[0], progress: mine ? mine.progress : 0, registered: !!(mine && mine.registered) });
    });
    out.sort((a, b) => b.score - a.score);
    return { items: out, skipped, personalised: prefs.on };
  }

  // ---- explanations: one sentence per part, in both languages, built only from the facts in that part ----
  const name = (id, l) => byId[id].title[l].split(' · ')[0];
  const times = (n, l) => l === 'ar' ? (n === 1 ? 'مرة واحدة' : n === 2 ? 'مرتين' : n + ' مرات') : n === 1 ? 'once' : n === 2 ? 'twice' : n + ' times';
  const inDays = (n, l) => l === 'ar' ? (n === 0 ? 'اليوم' : n === 1 ? 'غدًا' : n === 2 ? 'بعد يومين' : 'بعد ' + n + ' أيام') : n === 0 ? 'today' : n === 1 ? 'tomorrow' : 'in ' + n + ' days';
  const ago = (n, l) => l === 'ar' ? (n === 0 ? 'اليوم' : n === 1 ? 'أمس' : n === 2 ? 'قبل يومين' : 'قبل ' + n + ' أيام') : n === 0 ? 'today' : n === 1 ? 'yesterday' : n + ' days ago';
  const span = (n, l) => l === 'ar' ? 'خلال آخر ' + n + ' يومًا' : 'in the last ' + n + ' days';
  function why(p, item, l) {
    const e = item.entity, mins = Math.round((e.minutes || 0) * (p.progress || 0));
    switch (p.kind) {
      case 'context': return l === 'ar' ? verb(p.rel, l) + (/ـ$/.test(verb(p.rel, l)) ? '' : ' ') + name(p.to, l) + '، بحسب بياناته المعتمدة.' : 'It ' + verb(p.rel, l) + ' ' + name(p.to, l) + ', per its approved metadata.';
      case 'context-topic': return l === 'ar' ? 'يتناول ' + name(p.topic, l) + '، وهو مجال ' + name(p.to, l) + '.' : 'Covers ' + name(p.topic, l) + ', the area of ' + name(p.to, l) + '.';
      case 'interest': return l === 'ar' ? 'يتناول ' + name(p.topic, l) + '، وهو موضوع تتابعه.' : 'Covers ' + name(p.topic, l) + ', a topic you follow.';
      case 'seen-linked': return l === 'ar' ? 'مرتبط مباشرةً بـ' + name(p.via.id, l) + '، وقد فتحته ' + times(p.via.n, l) + ' ' + span(p.via.days, l) + '.' : 'Directly connected to ' + name(p.via.id, l) + ', which you opened ' + times(p.via.n, l) + ' ' + span(p.via.days, l) + '.';
      case 'seen-topic': return l === 'ar' ? 'يتناول ' + name(p.topic, l) + '، مجال ' + name(p.via.id, l) + ' الذي فتحته ' + times(p.via.n, l) + ' ' + span(p.via.days, l) + '.' : 'Covers ' + name(p.topic, l) + ', the area of ' + name(p.via.id, l) + ', which you opened ' + times(p.via.n, l) + ' ' + span(p.via.days, l) + '.';
      case 'continue': return l === 'ar' ? 'توقفت عند الدقيقة ' + mins + ' من ' + e.minutes + '.' : 'You stopped at minute ' + mins + ' of ' + e.minutes + '.';
      case 'updated': return l === 'ar' ? 'نسخة معتمدة أحدث حلّت محل التي حفظتها.' : 'A newer approved version replaced the one you saved.';
      case 'registered': return l === 'ar' ? 'أنت مسجّل في هذه الندوة.' : 'You are registered for this webinar.';
      case 'soon': return l === 'ar' ? 'تُبث مباشرةً ' + inDays(p.days, l) + '.' : 'Live ' + inDays(p.days, l) + '.';
      case 'fresh': return l === 'ar' ? 'نُشر ' + ago(p.days, l) + '.' : 'Published ' + ago(p.days, l) + '.';
      case 'editorial': return l === 'ar' ? 'اختاره فريق جمجوم لجميع الأطباء.' : 'Chosen by the Jamjoom team for all doctors.';
      case 'opened': return l === 'ar' ? 'سبق أن فتحته، لذلك يأتي لاحقًا.' : 'You have already opened it, so it comes later.';
    }
    return '';
  }
  const BASIS = {
    observed: { en: 'Your activity', ar: 'نشاطك' }, selected: { en: 'Your choice', ar: 'اختيارك' }, linked: { en: 'Documented link', ar: 'ارتباط موثّق' },
    timing: { en: 'Timing', ar: 'التوقيت' }, editorial: { en: 'Editorial', ar: 'تحريري' },
  };

  // ---- JAM Connect: what the catalogue itself links to one page. Navigation, not advice. ----
  // Only relationships that exist as data: an item this one continues (or that continues it), the same speaker, the same
  // therapeutic area. A shared area is never called a direct link, and nothing is ranked by merit: the order is relationship
  // type, then date. An area tag that was only read from a headline (source "headline") is marked unconfirmed and comes last.
  // Saved items and followed areas only add a label; they never create a connection.
  const CONNECTS = ['product', 'live', 'recorded', 'news', 'topic'];
  function connections(id) {
    const e = byId[id];
    if (!e || !CONNECTS.includes(e.type) || e.status !== 'approved') return { supported: false, id, items: [], top: [] };
    if (e.type === 'topic') return areaConnections(e);
    const ed = edges(id), seen = new Set([id]), B = { follows: [], speaker: [], live: [], recorded: [], news: [], topic: [] }, late = [];
    const add = (b, x, o) => {
      if (!x || x.status !== 'approved' || !x.href || seen.has(x.id)) return;
      if (x.type === 'live' && x.starts + x.minutes * 6e4 < now) return;                       // a finished live session is not a candidate (same rule as rank)
      seen.add(x.id);
      const c = Object.assign({ id: x.id, entity: x, demo: !!x.demo, saved: !!(JJ.saved && JJ.saved.has(x.id)), followed: false, unconfirmed: false }, o);
      (c.unconfirmed ? late : B[b]).push(c);
    };
    const when = x => x.type === 'live' ? x.starts : -(x.published || 0);                       // live: soonest first; everything else: newest first
    ed.filter(r => r.rel === 'follows').forEach(r => add('follows', byId[r.other], { kind: 'follows', out: r.out }));
    if (e.speaker && byId[e.speaker]) entities.filter(x => x.speaker === e.speaker && ['live', 'recorded'].includes(x.type)).sort((a, b) => (a.type === 'live' ? 0 : 1) - (b.type === 'live' ? 0 : 1) || when(a) - when(b))
      .forEach(x => add('speaker', x, { kind: 'speaker', via: e.speaker }));
    const tag = (x, t) => { const r = relations.find(r => r.from === x && r.to === t); return r ? r.source : ''; };
    topicsOf(id).forEach(t => {
      const mine = tag(id, t) === 'headline', followed = prefs.interests.includes(t);
      ['live', 'recorded', 'news'].forEach(type => entities.filter(x => x.type === type && topicsOf(x.id).includes(t)).sort((a, b) => when(a) - when(b))
        .forEach(x => add(type, x, { kind: 'area', via: t, followed, unconfirmed: mine || tag(x.id, t) === 'headline' })));
      add('topic', byId[t], { kind: 'topic', via: t, followed, unconfirmed: mine, n: entities.filter(x => x.type === 'product' && x.area === t && x.status === 'approved').length });
    });
    const order = ['follows', 'speaker', 'live', 'recorded', 'news', 'topic'], items = order.reduce((l, k) => l.concat(B[k]), []).concat(late);
    // the first three: one of each kind before a second of any kind, so the first view shows the range of what is connected
    const top = [];
    for (let i = 0; top.length < 3 && order.some(k => B[k][i]); i++) order.forEach(k => { if (B[k][i] && top.length < 3) top.push(B[k][i]); });
    late.forEach(c => { if (top.length < 3) top.push(c); });
    return { supported: true, id, entity: e, items, top, confirmed: items.length - late.length, unconfirmed: late.length };
  }
  // A therapeutic-area page. What the catalogue files under the area: sessions, recordings and news, each through its own
  // item-to-area relation. Products are counted, not listed (the page itself lists them). Nothing here links a product to a
  // session or to a news item; they only share the area. A news tag read from a headline is unconfirmed and comes last.
  function areaConnections(a) {
    const id = a.id, B = { live: [], recorded: [], news: [] }, late = [], src = x => { const r = relations.find(r => r.from === x && r.to === id); return r ? r.source : ''; };
    const when = x => x.type === 'live' ? x.starts : -(x.published || 0);
    ['live', 'recorded', 'news'].forEach(type => entities.filter(x => x.type === type && x.status === 'approved' && x.href && topicsOf(x.id).includes(id) && !(type === 'live' && x.starts + x.minutes * 6e4 < now))
      .sort((p, q) => when(p) - when(q)).forEach(x => { const c = { id: x.id, entity: x, kind: 'area', via: id, self: true, demo: !!x.demo, saved: !!(JJ.saved && JJ.saved.has(x.id)), followed: false, unconfirmed: src(x.id) === 'headline' }; (c.unconfirmed ? late : B[type]).push(c); }));
    const order = ['live', 'recorded', 'news'], items = order.reduce((l, k) => l.concat(B[k]), []).concat(late), top = [];
    for (let i = 0; top.length < 3 && order.some(k => B[k][i]); i++) order.forEach(k => { if (B[k][i] && top.length < 3) top.push(B[k][i]); });
    late.forEach(c => { if (top.length < 3) top.push(c); });
    const n = t => items.filter(i => i.entity.type === t).length;
    return { supported: true, area: true, id, entity: a, items, top, confirmed: items.length - late.length, unconfirmed: late.length,
      overview: { products: entities.filter(x => x.type === 'product' && x.area === id && x.status === 'approved').length, live: n('live'), recorded: n('recorded'), news: n('news'), newsUnconfirmed: late.filter(i => i.entity.type === 'news').length, demo: items.filter(i => i.demo).length } };
  }
  // one line saying why, built only from the relationship. "Same therapeutic area" is all a shared area is ever called.
  function connectReason(c, l) {
    const ar = l === 'ar', nm = c.via && byId[c.via] ? byId[c.via].title[ar ? 'ar' : 'en'] : '';
    if (c.kind === 'follows') return c.out ? (ar ? 'هذه الصفحة تكملة له' : 'This page continues it') : (ar ? 'تكملة لهذه الصفحة' : 'Continues this page');
    if (c.kind === 'speaker') return (ar ? 'المتحدث نفسه: ' : 'Same speaker: ') + nm;
    if (c.unconfirmed) return (ar ? 'وسم مجال غير مؤكَّد، مأخوذ من العنوان: ' : 'Unconfirmed area tag, read from a headline: ') + nm;
    if (c.self) return ar ? 'مدرج ضمن هذا المجال العلاجي' : 'Filed under this therapeutic area';
    if (c.kind === 'topic') return ar ? 'المجال العلاجي لهذه الصفحة: ' + c.n + ' منتجًا مدرجًا' : 'Therapeutic area of this page: ' + c.n + ' products listed';
    return (ar ? 'المجال العلاجي نفسه: ' : 'Same therapeutic area: ') + nm;
  }
  const connectTags = c => [c.demo && { en: 'Demo content', ar: 'محتوى تجريبي' }, c.saved && { en: 'Saved by you', ar: 'محفوظ لديك' }, c.followed && { en: 'An area you follow', ar: 'مجال تتابعه' }].filter(Boolean);

  JJ.engine = { connections, connectReason, connectTags, byId, prefs, savePrefs, forget, record, events, activity, edges, topicsOf, relLabel, rank, why, BASIS, name, times, span, inDays, ago, store };
})();
