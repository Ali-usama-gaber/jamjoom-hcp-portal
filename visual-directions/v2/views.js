/* Page templates. Every page body is drawn here from the content graph (data.js) and the engine (engine.js):
   one card component, one section component, one template per kind of page. A new product, session or resource is a new record.
   Runs before portal.js, so everything drawn here gets the same language switch and behaviour. */
(() => {
  const JJ = window.JJ, E = JJ.engine, body = document.body, page = body.dataset.page, q = new URLSearchParams(location.search);
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const T = (tag, en, ar, cls, extra) => `<${tag}${cls ? ` class="${cls}"` : ''}${extra ? ' ' + extra : ''} data-ar="${esc(ar)}">${esc(en)}</${tag}>`;
  const DR = JJ.DR, DRA = JJ.DRA, view = $('#view'), crumbs = $('#crumbs');
  const IC = {
    live: '<circle cx="12" cy="12" r="2.5"/><path d="M7.5 7.5a6.4 6.4 0 0 0 0 9M16.5 7.5a6.4 6.4 0 0 1 0 9M4.6 4.6a10.5 10.5 0 0 0 0 14.8M19.4 4.6a10.5 10.5 0 0 1 0 14.8"/>',
    recorded: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10 9.5v5l4.5-2.5z"/>',
    video: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10 9.5v5l4.5-2.5z"/>',
    evidence: '<path d="M7 3h7l5 5v12a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z"/><path d="M14 3v5h5M9 17v-3M12 17v-6M15 17v-4"/>',
    document: '<path d="M7 3h7l5 5v12a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>',
    news: '<path d="M5 5h11v14H6a2 2 0 0 1-2-2V6a1 1 0 0 1 1-1zM16 9h3a1 1 0 0 1 1 1v7a2 2 0 0 1-2 2"/><path d="M8 9h5M8 13h5M8 16h3"/>',
    topic: '<circle cx="6" cy="6" r="2.5"/><circle cx="18" cy="9" r="2.5"/><circle cx="9" cy="18" r="2.5"/><path d="M8.3 7l7.3 1.5M16.4 11l-5.7 5.3M6.6 8.4l1.8 7.2"/>',
    product: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M4 7.5l8 4.5 8-4.5M12 12v9"/>',
    speaker: '<circle cx="12" cy="8" r="3.5"/><path d="M5 20a7 7 0 0 1 14 0"/>',
    present: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M12 16v4M8 20h8"/>',
    play: '<path d="M8 5.5v13l11-6.5z"/>', go: '<path d="M5 12h14M13 6l6 6-6 6"/>', down: '<path d="M6 9l6 6 6-6"/>', check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    sliders: '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
    info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 7.6v.4"/>', ext: '<path d="M14 5h5v5M19 5l-8 8M11 7H6a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1v-5"/>',
    save: '<path d="M7 4h10a1 1 0 0 1 1 1v15l-6-4-6 4V5a1 1 0 0 1 1-1z"/>', alert: '<path d="M12 4l9 15H3z"/><path d="M12 10v4M12 17v.5"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4"/>', mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M4 7l8 6 8-6"/>',
    download: '<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>', lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    user: '<circle cx="12" cy="8" r="3.5"/><path d="M5 20a7 7 0 0 1 14 0"/>', shield: '<path d="M12 3l7 3v5.5c0 4.2-2.9 7.6-7 9.5-4.1-1.9-7-5.3-7-9.5V6z"/><path d="M9 12l2.2 2.2L15.2 10"/>', bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20a2 2 0 0 0 4 0"/>', chat: '<path d="M5 5h14a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-7l-4.5 3.5V16H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z"/>', clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  };
  const ic = (n, cls) => `<svg class="ic${cls ? ' ' + cls : ''}" viewBox="0 0 24 24" aria-hidden="true">${IC[n]}</svg>`;
  const KIND = {
    live: ['Live session', 'جلسة مباشرة'], recorded: ['Recorded session', 'جلسة مسجّلة'], news: ['Company news', 'أخبار الشركة'], topic: ['Therapeutic area', 'مجال علاجي'], product: ['Product', 'منتج'], speaker: ['Speaker', 'متحدث'],
  };
    const fmt = (ts, l, o) => new Intl.DateTimeFormat(l === 'ar' ? 'ar-SA-u-nu-latn-ca-gregory' : 'en-GB', o).format(ts);
  const dateOf = (ts, l) => fmt(ts, l, { weekday: 'long', day: 'numeric', month: 'long' });
  const dmy = (ts, l) => fmt(ts, l, { day: 'numeric', month: 'short', year: 'numeric' });
  const hm = (e, l) => fmt(e.starts, l, { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: e.tz });
  const timeOf = (e, l) => hm(e, l) + (l === 'ar' ? ' بتوقيت الرياض (UTC+3)' : ' Riyadh time (UTC+3)');
  const mins = (n, l) => l === 'ar' ? n + ' دقيقة' : n + ' min';
  const all = type => JJ.entities.filter(e => (Array.isArray(type) ? type.includes(e.type) : e.type === type) && e.status === 'approved');
  const inArea = (id, types) => E.edges(id).map(x => E.byId[x.other]).filter(o => o && o.status === 'approved' && types.includes(o.type));
  const areaOf = e => E.byId[e.area || E.topicsOf(e.id)[0]];
  const loc = el => { if (JJ.ui) JJ.ui.loc(el); };

  // ---- saved items: ids of catalogue records, kept for the signed-in doctor (GET/PUT /me/saved). Saving needs an account. ----
  const SK = JJ.auth.key('jjSaved');
  const sv = () => { try { return E.store && JJ.auth.signedIn ? (JSON.parse(localStorage.getItem(SK)) || []).filter(i => E.byId[i]) : []; } catch (e) { return []; } };
  JJ.saved = { list: sv, has: id => sv().includes(id), toggle(id) { const l = sv(), i = l.indexOf(id); if (i < 0) l.unshift(id); else l.splice(i, 1); try { if (E.store) localStorage.setItem(SK, JSON.stringify(l)); } catch (e) {} return i < 0; } };

  // ---- search: one function for the header search, the Search page and JAM. Matches names only; it never reads meaning into a name. ----
  const norm = s => String(s).toLowerCase().normalize('NFKD').replace(/[̀-ًͯ-ْ]/g, '').replace(/[^a-z0-9؀-ۿ]+/g, ' ').trim();
  const STOP = new Set('the a an of for and or in on to is are do does you have any about show me find open what which with from that this it its please jamjoom pharma product products'.split(' '));
  const index = JJ.entities.filter(e => e.status === 'approved' && e.type !== 'speaker').map(e => ({ e, hay: ' ' + norm(e.title.en + ' ' + e.title.ar + (e.area ? ' ' + E.byId[e.area].title.en + ' ' + E.byId[e.area].title.ar : '') + (e.speaker ? ' ' + E.byId[e.speaker].title.en + ' ' + E.byId[e.speaker].title.ar + ' ' + E.byId[e.speaker].role.en : '') + (e.desc ? ' ' + e.desc.en + ' ' + e.desc.ar : '')), name: ' ' + norm(e.title.en + ' ' + e.title.ar) }));
  JJ.norm = norm;
  JJ.search = (text, types) => {
    const words = norm(text).split(' ').filter(w => w.length > 1 && !STOP.has(w));
    if (!words.length) return [];
    return index.map(r => {
      if (types && !types.includes(r.e.type)) return null;
      let s = 0;
      for (const w of words) { if (r.name.includes(' ' + w)) s += 3; else if (r.name.includes(w)) s += 2; else if (r.hay.includes(' ' + w)) s += 1; else return null; }
      if (r.e.type === 'topic') s += 1; if (r.e.img) s += .2;
      return { e: r.e, score: s };
    }).filter(Boolean).sort((a, b) => b.score - a.score || a.e.title.en.localeCompare(b.e.title.en)).map(r => r.e);
  };

  // ---- the card: one component for every kind of content ----
  const small = (en, ar) => T('small', en, ar);
  const spk = e => E.byId[e.speaker];
  const liveState = e => { const end = e.starts + e.minutes * 6e4; return Date.now() >= e.starts && Date.now() < end ? ['Live now', 'مباشر الآن', 'now'] : e.registration === 'open' ? ['Registration open', 'التسجيل مفتوح', 'up'] : ['Registration opens soon', 'يُفتح التسجيل قريبًا', 'soon']; };
  function cover(e) {
    if (e.type === 'product') return e.img ? `<span class="cover c-pack"><img src="img/products/${e.img}" alt="" loading="lazy" decoding="async"></span>` : `<span class="cover c-pack c-art"><img src="${e.art}" alt="" loading="lazy" decoding="async">${T('span', 'Illustration', 'رسم توضيحي', 'art-tag')}</span>`;
    if (e.type === 'live') { const s = liveState(e); return `<span class="cover c-shot"><img src="${e.img}" alt="" loading="lazy" decoding="async">${s[2] === 'now' ? `<span class="shot-chip is-live"><i aria-hidden="true"></i>${T('b', 'Live now', 'مباشر الآن')}</span>` : `<span class="shot-chip">${T('b', fmt(e.starts, 'en', { day: 'numeric', month: 'short' }) + ' · ' + hm(e, 'en'), fmt(e.starts, 'ar', { day: 'numeric', month: 'short' }) + ' · ' + hm(e, 'ar'))}</span>`}</span>`; }
    if (e.type === 'recorded') return `<span class="cover c-shot"><img src="${e.img}" alt="" loading="lazy" decoding="async"><span class="playdot">${ic('play')}</span><span class="shot-chip at-end">${T('b', mins(e.minutes, 'en'), mins(e.minutes, 'ar'))}</span></span>`;
    if (e.type === 'news' && e.img) return `<span class="cover c-photo"><img src="img/news/${e.img}" alt="" loading="lazy" decoding="async"><span class="datechip">${T('b', dmy(e.published, 'en'), dmy(e.published, 'ar'))}</span></span>`;
    if (e.type === 'news') return `<span class="cover c-news">${T('b', fmt(e.published, 'en', { day: 'numeric' }), fmt(e.published, 'ar', { day: 'numeric' }))}${T('i', fmt(e.published, 'en', { month: 'short', year: 'numeric' }), fmt(e.published, 'ar', { month: 'short', year: 'numeric' }))}${ic('news')}</span>`;
    const ps = inArea(e.id, ['product']), n = ps.length, pk = ps.filter(p => p.img).slice(0, 3);
    if (pk.length) return `<span class="cover c-range">${pk.map((p, i) => `<img class="k${i}" src="img/products/${p.img}" alt="" loading="lazy" decoding="async">`).join('')}<span class="datechip">${T('b', n + (n === 1 ? ' product' : ' products'), n + ' منتجًا')}</span></span>`;
    return `<span class="cover c-area"><span class="orbs" aria-hidden="true"></span><b>${n}</b>${T('i', n === 1 ? 'product' : 'products', n === 1 ? 'منتج' : 'منتجًا')}</span>`;
  }
  const who = (e, big) => { const s = spk(e); return s ? `<span class="tile-sp${big ? ' is-big' : ''}"><img src="${s.img}" alt="" loading="lazy" decoding="async"><span>${T('b', s.title.en, s.title.ar)}${T('i', s.role.en, s.role.ar)}</span></span>` : ''; };
  function meta(e) {
    const row = (en, ar, cls) => T('span', en, ar, 'tile-m' + (cls ? ' ' + cls : ''));
    if (e.type === 'product') { const a = E.byId[e.area]; return row(a.title.en, a.title.ar); }
    if (e.type === 'live') { const s = liveState(e); return T('span', e.desc.en, e.desc.ar, 'tile-d') + who(e) + `<span class="tile-row">${row(dmy(e.starts, 'en') + ' · ' + hm(e, 'en') + ' · ' + mins(e.minutes, 'en'), dmy(e.starts, 'ar') + ' · ' + hm(e, 'ar') + ' · ' + mins(e.minutes, 'ar'))}${row(s[0], s[1], 'pill st-' + s[2])}</span>`; }
    if (e.type === 'recorded') return T('span', e.desc.en, e.desc.ar, 'tile-d') + who(e) + row(mins(e.minutes, 'en') + ' · ' + dmy(e.published, 'en'), mins(e.minutes, 'ar') + ' · ' + dmy(e.published, 'ar'));
    if (e.type === 'news') return row(dmy(e.published, 'en') + ' · jamjoompharma.com', dmy(e.published, 'ar') + ' · jamjoompharma.com');
    if (e.type === 'topic') return e.about ? T('span', e.about.en, e.about.ar, 'tile-d') : '';
    return '';
  }
  // ---- Save: ONE component. On a card it is the round control in the top corner; on a detail page it carries its label. ----
  const saveBtn = (id, label) => `<button type="button" class="sv${label ? ' sv-label' : ''}" data-save="${id}" aria-pressed="${JJ.saved.has(id)}" aria-label="Save" data-ar-label="حفظ" data-label-on="Saved. Press to remove" data-ar-label-on="محفوظ. اضغط للإزالة">${ic('save')}${label ? T('span', 'Save', 'حفظ', 'when-off') + T('span', 'Saved', 'محفوظ', 'when-on') : ''}</button>`;
  const CAN_SAVE = ['product', 'live', 'recorded', 'news'];
  function card(e, extra) {
    const k = KIND[e.type];
    return `<article class="tile t-${e.type}" data-id="${e.id}"><a class="tile-a" href="${e.href}">${cover(e)}<span class="tile-b">${T('span', k[0], k[1], 'eyebrow')}${T('strong', e.title.en, e.title.ar, 'tile-t', 'dir="auto"')}${meta(e)}${extra || ''}</span></a>${CAN_SAVE.includes(e.type) ? saveBtn(e.id) : ''}${JJ.auth.can(e.access) ? '' : `<span class="tag lock-tag">${ic('lock')}${e.access === 'verified' ? T('span', 'Verified HCPs', 'للممارسين الموثَّقين') : T('span', 'Sign in', 'سجّل الدخول')}</span>`}</article>`;
  }
  JJ.card = card; JJ.kind = KIND; JJ.ic = ic; JJ.saveBtn = saveBtn;
  const grid = (items, n, fx) => `<div class="grid g${n}">${items.map(e => card(e, fx && fx(e))).join('')}</div>`;
  const band = (id, en, ar, inner, more, sub) => `<section class="band" id="${id}"><header class="band-h"><div>${T('h2', en, ar)}${sub || ''}</div>${more ? `<a class="more-link" href="${more[0]}">${T('span', more[1], more[2])}${ic('go', 'flip')}</a>` : ''}</header>${inner}</section>`;
  const demoTag = (en, ar) => T('span', en || 'Demo content', ar || 'محتوى للعرض', 'demo-tag');
  const setCrumbs = rows => { crumbs.innerHTML = `<a href="home.html" data-ar="الرئيسية">Home</a>` + rows.map(r => `<span aria-hidden="true">/</span>` + (r[2] ? `<a href="${r[2]}" data-ar="${esc(r[1])}" dir="auto">${esc(r[0])}</a>` : T('span', r[0], r[1], 'here', 'aria-current="page" dir="auto"'))).join(''); };
  const fact = (a, b, c, d) => `<div>${T('dt', a, b)}${T('dd', c, d)}</div>`;
  const basis = b => T('span', E.BASIS[b].en, E.BASIS[b].ar, 'basis b-' + b);
  const lead = it => it.parts.filter(p => p.w > 0).find(p => p.basis !== 'timing') || it.parts[0];
  const reason = it => { const p = lead(it); return `<span class="why">${basis(p.basis)}${T('span', E.why(p, it, 'en'), E.why(p, it, 'ar'))}</span>`; };
  const missing = (href, en, ar) => { setCrumbs([['Not found', 'غير موجود']]); view.innerHTML = `<header class="hero">${T('h1', 'This page does not exist', 'هذه الصفحة غير موجودة')}${T('p', 'The address does not match any item in the portal.', 'العنوان لا يطابق أي عنصر في البوابة.', 'lede')}<div class="acts bar-acts"><a class="act primary" href="${href}">${T('span', en, ar)}</a></div></header>`; };
  const get = (types) => { const e = E.byId[q.get('id')]; return e && e.status === 'approved' && types.includes(e.type) ? e : null; };
  const titleRow = (h, id) => `<div class="title-row">${h}${saveBtn(id, true)}</div>`;
  // the speaker: a fictional demo profile with a generated portrait, labelled as such wherever it is shown in full
  const speakerCard = e => { const s = spk(e); if (!s) return ''; const n = JJ.entities.filter(x => x.speaker === s.id && x.id !== e.id && x.status === 'approved'); return `<section class="card spk" id="speaker"><img class="spk-img" src="${s.img}" alt="${esc(s.title.en)}" width="560" height="560" loading="lazy"><div class="spk-b">${T('p', 'Speaker', 'المتحدث', 'eyebrow')}<h2 class="spk-n">${T('span', s.title.en, s.title.ar)}${demoTag('Fictional demo profile', 'ملف تعريفي خيالي للعرض')}</h2>${T('p', s.role.en + ' · ' + s.org.en, s.role.ar + ' · ' + s.org.ar, 'spk-r')}${T('p', s.bio.en, s.bio.ar)}${n.length ? `<p class="spk-more">${T('span', 'Also presenting:', 'يقدّم أيضًا:')} ${n.map(x => `<a href="${x.href}" data-ar="${esc(x.title.ar)}">${esc(x.title.en)}</a>`).join(' · ')}</p>` : ''}</div></section>`; };
  // related content for a detail page: everything that shares its therapeutic area, grouped by kind
  function related(e, a) {
    if (!a) return '';
    const others = t => inArea(a.id, t).filter(o => o.id !== e.id);
    const groups = [[['live'], 'Live and upcoming', 'مباشرة وقادمة', 3], [['recorded'], 'Recorded sessions', 'جلسات مسجّلة', 3], [['news'], 'News', 'أخبار', 3]]
      .map(g => [others(g[0]).slice(0, 3), g[1], g[2], g[3]]).filter(g => g[0].length);
    if (!groups.length) return '';
    return band('related', 'Related in ' + a.title.en, 'مرتبط في ' + a.title.ar, groups.map(g => `<h3 class="bucket-t">${T('span', g[1], g[2])}</h3>${grid(g[0], g[3])}`).join(''), [a.href, 'All ' + a.title.en + ' products', 'كل منتجات ' + a.title.ar]);
  }

  const nextHere = () => encodeURIComponent(location.pathname.split('/').pop() + location.search);
  function gateBox(level, id) {
    const guest = !JJ.auth.signedIn, v = level === 'verified';
    return `<section class="gate" id="${id || 'gate'}"><span class="gate-ic" aria-hidden="true">${ic(v && !guest ? 'shield' : 'lock')}</span><div>
      ${guest ? T('h2', v ? 'For verified healthcare professionals' : 'Sign in to open this', v ? 'للممارسين الصحيين الموثَّقين' : 'سجّل الدخول لفتح هذا', 'card-t') : T('h2', 'For verified healthcare professionals', 'للممارسين الصحيين الموثَّقين', 'card-t')}
      ${guest ? T('p', v ? 'This content opens once you are signed in and Jamjoom has confirmed your healthcare professional status.' : 'This content is for registered healthcare professionals. Sign in, or create an account, and you return to this page.', v ? 'يُفتح هذا المحتوى بعد تسجيل الدخول وتأكيد جمجوم لصفتك كممارس صحي.' : 'هذا المحتوى للممارسين الصحيين المسجّلين. سجّل الدخول أو أنشئ حسابًا وستعود إلى هذه الصفحة.') : T('p', 'Your account is registered, and your healthcare professional status has not been confirmed yet. Request verification from your profile.', 'حسابك مسجّل، ولم تُؤكَّد صفتك كممارس صحي بعد. اطلب التوثيق من ملفك.')}
      <div class="acts">${guest ? `<a class="act primary" href="signin.html?next=${nextHere()}">${T('span', 'Sign in', 'تسجيل الدخول')}</a><a class="act" href="signup.html?next=${nextHere()}">${T('span', 'Create an account', 'إنشاء حساب')}</a>` : `<a class="act primary" href="account.html?tab=verification">${T('span', 'Go to HCP verification', 'انتقل إلى توثيق الممارس')}</a>`}</div></div></section>`;
  }
  // a gated session still shows its cover, title, speaker and summary, so the invitation to sign in is a complete page
  const gated = (e, back) => { if (JJ.auth.can(e.access)) return false; setCrumbs([back, [E.name(e.id, 'en'), E.name(e.id, 'ar')]]); view.innerHTML = `<header class="ev-head is-gated"><div class="ev-text"><p class="pillrow">${T('span', KIND[e.type][0], KIND[e.type][1], 'tag')}</p>${T('h1', e.title.en, e.title.ar, 'title')}${e.desc ? T('p', e.desc.en, e.desc.ar, 'lede') : ''}${who(e, true)}</div>${e.img ? `<figure class="ev-media"><img src="${e.img}" alt=""></figure>` : ''}</header>${gateBox(e.access)}`; body.dataset.gated = '1'; return true; };
  JJ.gateBox = gateBox;

  const products = all('product'), areas = all('topic'), news = all('news').sort((a, b) => b.published - a.published);
  const lives = all('live').filter(e => e.starts + e.minutes * 6e4 > Date.now()).sort((a, b) => a.starts - b.starts), recs = all('recorded').sort((a, b) => b.published - a.published);
  const PAGES = {};
  const areaTiles = () => `<div class="grid g4 area-grid">${areas.map(a => { const l = inArea(a.id, ['product']), n = l.length, pk = l.find(p => p.img); return `<a class="area${pk ? ' has-pk' : ''}" href="${a.href}"><span class="orbs" aria-hidden="true"></span>${pk ? `<img class="area-pk" src="img/products/${pk.img}" alt="" loading="lazy">` : ''}${T('strong', a.title.en, a.title.ar)}${T('span', n + (n === 1 ? ' product' : ' products'), n + ' منتجًا')}${ic('go', 'flip')}</a>`; }).join('')}</div>`;

  // ------------------------------------------------------------------ Home
  PAGES.home = () => {
    crumbs.innerHTML = '';
    const r = E.rank({}), mine = r.items.slice(0, 3), follow = E.prefs.interests;
    const withImg = products.filter(p => p.img), pick = a => withImg.find(p => p.area === a);
    const featured = withImg.filter(p => follow.includes(p.area)).concat(withImg.filter(p => !follow.includes(p.area))).slice(0, 8);
    const liveNow = lives.find(e => liveState(e)[2] === 'now') || lives[0], pack = pick(follow[0]) || pick('a-ophthalmic-solutions'), story = news[0];
    const tpl = $('#jmTpl'), mark = tpl ? tpl.innerHTML : '';
    const first = JJ.auth.user && JJ.auth.user.first;
    // The hero is JAM's field: the mark sits at the centre and its strokes reach the three things a doctor comes for.
    const node = (cls, e, kEn, kAr, sub) => e ? `<a class="hf-node ${cls}" href="${e.href}">${e.type === 'product' ? `<img class="is-pack" src="img/products/${e.img}" alt="">` : `<img src="${e.type === 'news' ? 'img/news/' + e.img : e.img}" alt="">`}<span>${T('i', kEn, kAr)}<b dir="auto"${e.type === 'product' || e.type === 'news' ? '' : ` data-ar="${esc(e.title.ar)}"`}>${esc(e.title.en)}</b>${sub || ''}</span></a>` : '';
    view.innerHTML = `<section class="hf" id="hero">
      <div class="hf-glow" aria-hidden="true"><i></i><i></i><i></i></div>
      <div class="hf-text">
        ${first ? T('p', 'Welcome back, Dr. ' + first, 'مرحبًا بعودتك، د. ' + first, 'hf-eyebrow') : T('p', 'Jamjoom Pharma · for healthcare professionals', 'جمجوم فارما · للممارسين الصحيين', 'hf-eyebrow')}
        <h1>${T('span', 'Ask once.', 'اسأل مرة واحدة.')} ${T('em', 'JAM takes you there.', 'وجام يوصلك.')}</h1>
        ${T('p', 'Every Jamjoom Pharma product, live and recorded sessions with specialists, and company news, in one portal. JAM stays beside the page to answer, guide and explain.', 'كل منتجات جمجوم فارما، وجلسات مباشرة ومسجّلة مع المختصين، وأخبار الشركة، في بوابة واحدة. يبقى جام إلى جانب الصفحة ليجيب ويرشد ويشرح.', 'hf-lede')}
        <form class="hf-ask" id="hfAsk" role="search">${ic('search')}<label class="vh" for="hfq" data-ar="اسأل جام أو ابحث في البوابة">Ask JAM or search the portal</label>
          <input id="hfq" name="q" type="search" placeholder="Ask JAM: a product, a session, a topic" data-ar-placeholder="اسأل جام: منتج، جلسة، موضوع" autocomplete="off">
          <button type="submit">${T('span', 'Ask JAM', 'اسأل جام')}${ic('go', 'flip')}</button></form>
        <div class="hf-try">${T('span', 'Try', 'جرّب', 'hf-try-l')}${[['What is live now?', 'ما المباشر الآن؟'], ['Show ophthalmic products', 'اعرض منتجات العيون'], ['Explain this page', 'اشرح هذه الصفحة']].map(c => `<button type="button" data-hf-ask="${esc(c[0])}" data-ar-ask="${esc(c[1])}" data-ar="${esc(c[1])}">${esc(c[0])}</button>`).join('')}</div>
        <dl class="hf-stats"><div><dt>${products.length}</dt>${T('dd', 'products', 'منتجًا')}</div><div><dt>${areas.length}</dt>${T('dd', 'therapeutic areas', 'مجالًا علاجيًا')}</div><div><dt>${lives.length + recs.length}</dt>${T('dd', 'sessions', 'جلسة')}</div><div><dt>${news.length}</dt>${T('dd', 'announcements', 'إعلانًا')}</div></dl>
      </div>
      <div class="hf-field" id="hfField"></div>
    </section>
    <nav class="hf-doors" aria-label="Sections" data-ar-label="الأقسام">
      <a href="products.html">${ic('product')}<span>${T('b', 'Products', 'المنتجات')}${T('i', products.length + ' products in ' + areas.length + ' therapeutic areas', products.length + ' منتجًا في ' + areas.length + ' مجالًا علاجيًا')}</span>${ic('go', 'flip')}</a>
      <a href="sessions.html">${ic('live')}<span>${T('b', 'Sessions', 'الجلسات')}${T('i', lives.length + ' upcoming · ' + recs.length + ' recorded', lives.length + ' قادمة · ' + recs.length + ' مسجّلة')}</span>${ic('go', 'flip')}</a>
      <a href="newsroom.html">${ic('news')}<span>${T('b', 'News', 'الأخبار')}${T('i', 'Latest: ' + dmy(news[0].published, 'en'), 'الأحدث: ' + dmy(news[0].published, 'ar'))}</span>${ic('go', 'flip')}</a>
    </nav>
    ${!JJ.auth.signedIn ? `<section class="band invite" id="foryou"><div>${T('h2', 'Make the portal yours', 'اجعل البوابة لك')}${T('p', 'Sign in to save products and sessions, follow therapeutic areas, register for live sessions and open content for registered healthcare professionals.', 'سجّل الدخول لحفظ المنتجات والجلسات، ومتابعة المجالات العلاجية، والتسجيل في الجلسات المباشرة، وفتح المحتوى المخصّص للممارسين الصحيين المسجّلين.', 'band-sub')}</div><div class="acts"><a class="act primary" href="signin.html">${T('span', 'Sign in', 'تسجيل الدخول')}</a><a class="act" href="signup.html">${T('span', 'Create an account', 'إنشاء حساب')}</a></div></section>` : mine.length ? band('foryou', 'For you today', 'لك اليوم', grid(mine.map(i => i.entity), 3, e => reason(mine.find(i => i.entity === e))), null,
      `<p class="band-sub">${r.personalised ? T('span', 'Ordered by what you opened, the areas you follow and what is coming up. Each card says why it is here.', 'مرتّبة بحسب ما فتحته والمجالات التي تتابعها وما هو قادم. كل بطاقة تذكر سبب وجودها.') : T('span', 'Your activity is not used. Ordered by the areas you follow, dates and editorial choices.', 'نشاطك غير مستخدم. الترتيب بحسب المجالات التي تتابعها والتواريخ والاختيارات التحريرية.')} <button type="button" class="more-link" data-prefs>${ic('sliders')}${T('span', 'How this is ordered', 'كيف يُرتَّب هذا')}</button></p>`) : ''}
    ${band('live', 'Live and upcoming', 'مباشرة وقادمة', grid(lives.slice(0, 3), 3), ['sessions.html#live', 'View all sessions', 'عرض كل الجلسات'])}
    ${band('products', 'Products', 'المنتجات', grid(featured, 4), ['products.html', 'View all ' + products.length + ' products', 'عرض كل المنتجات (' + products.length + ')'])}
    ${band('areas', 'Products by therapeutic area', 'المنتجات بحسب المجال العلاجي', areaTiles(), ['products.html', 'All products', 'كل المنتجات'])}
    ${band('ondemand', 'Recorded sessions', 'جلسات مسجّلة', grid(recs.slice(0, 3), 3), ['sessions.html#recorded', 'View all recordings', 'عرض كل التسجيلات'])}
    ${band('news', 'News from Jamjoom Pharma', 'أخبار جمجوم فارما', grid(news.slice(0, 3), 3), ['newsroom.html', 'View all news', 'عرض كل الأخبار'])}`;
    if (JJ.heroArt) JJ.heroArt.mount($('#hfField'));
    // the hero's question goes to JAM (the side panel, or the sheet on a phone); the portal's own search stays in the header
    const ask = text => { if (JJ.jam && JJ.jam.ask) JJ.jam.ask(text); else location.href = 'desk.html?q=' + encodeURIComponent(text); };
    $('#hfAsk').addEventListener('submit', ev => { ev.preventDefault(); const v = $('#hfq').value.trim(); if (v) { ask(v); $('#hfq').value = ''; } else if (JJ.jam) JJ.jam.open(); });
    $$('[data-hf-ask]').forEach(b => b.addEventListener('click', () => { const tx = document.documentElement.lang === 'ar' ? b.dataset.arAsk || b.dataset.hfAsk : b.dataset.hfAsk; if (tx) ask(tx); else if (JJ.jam) JJ.jam.open(); }));
  };

  // ------------------------------------------------------------------ Products: listing. Therapeutic areas live here, as the filter and as the header of a filtered list.
  PAGES.products = () => {
    const pre = q.get('area') || q.get('id');
    let area = E.byId[pre] && E.byId[pre].type === 'topic' ? pre : '', text = '';
    const count = id => products.filter(p => p.area === id).length;
    view.innerHTML = `<header class="hero" id="pHead"></header>
      <div class="filters" id="filters"><div class="chips" role="group" aria-label="Therapeutic area" data-ar-label="المجال العلاجي">
        <button type="button" class="chip" data-area="">${T('span', 'All areas', 'كل المجالات')}<b>${products.length}</b></button>
        ${areas.filter(a => count(a.id)).map(a => `<button type="button" class="chip" data-area="${a.id}">${T('span', a.title.en, a.title.ar)}<b>${count(a.id)}</b></button>`).join('')}</div>
        <label class="find">${ic('search')}<span class="vh" data-ar="تصفية بالاسم">Filter by name</span><input class="field" id="pfind" type="search" placeholder="Filter by name" data-ar-placeholder="تصفية بالاسم" autocomplete="off"></label></div>
      <p class="count-line" id="pcount" role="status"></p><div class="grid g4" id="pgrid"></div><div id="areaMoreSlot"></div>`;
    const g = $('#pgrid'), c = $('#pcount'), chips = $$('#filters .chip'), head = $('#pHead'), moreSlot = $('#areaMoreSlot');
    // one line of counts under the area's name, and one band under the products: the sessions, recordings and news the catalogue
    // files under this area (the same list JAM Connect reads, engine.js). They share the area with the products; nothing more is claimed.
    const areaOv = a => { const o = E.connections(a.id).overview, it = (n, en, ar, href) => `<li>${href && n ? `<a href="${href}">` : '<span>'}<b>${n}</b>${T('span', en, ar)}${href && n ? '</a>' : '</span>'}</li>`;
      return `<ul class="area-ov" id="areaOv" aria-label="In this area" data-ar-label="في هذا المجال">${it(o.products, 'Products', 'منتجات', '#pgrid')}${it(o.live, 'Live and upcoming', 'مباشرة وقادمة', '#areaMore')}${it(o.recorded, 'Recordings', 'تسجيلات', '#areaMore')}${it(o.news, o.newsUnconfirmed ? 'News, tag not confirmed' : 'News', o.newsUnconfirmed ? 'أخبار، وسمها غير مؤكَّد' : 'أخبار', '#areaMore')}</ul>`; };
    const areaMore = a => { const cn = E.connections(a.id), of = (t, unc) => cn.items.filter(i => i.entity.type === t && !!i.unconfirmed === unc).map(i => i.entity);
      const groups = [[of('live', false), 'Live and upcoming', 'مباشرة وقادمة'], [of('recorded', false), 'Recorded sessions', 'جلسات مسجّلة'], [of('news', false), 'News', 'أخبار'], [of('news', true), 'News · area tag not confirmed, read from the headline', 'أخبار · وسم المجال غير مؤكَّد، مأخوذ من العنوان']].filter(x => x[0].length);
      if (!groups.length) return '';
      return band('areaMore', 'Also in ' + a.title.en, 'أيضًا في ' + a.title.ar, groups.map(x => `<h3 class="bucket-t">${T('span', x[1], x[2])}</h3>${grid(x[0].slice(0, 6), 3)}`).join(''), null,
        T('p', 'Sessions and news the catalogue files under this area. They share the area with the products above; none is linked to a specific product.' + (cn.overview.demo ? ' The sessions are demo content.' : ''), 'جلسات وأخبار يدرجها الفهرس ضمن هذا المجال. تشترك مع المنتجات أعلاه في المجال فقط، ولا يرتبط أي منها بمنتج بعينه.' + (cn.overview.demo ? ' الجلسات محتوى تجريبي.' : ''), 'band-note')); };
    const draw = () => {
      const t = JJ.norm(text), list = products.filter(p => (!area || p.area === area) && (!t || JJ.norm(p.title.en).includes(t)));
      chips.forEach(b => b.setAttribute('aria-pressed', b.dataset.area === area ? 'true' : 'false'));
      const a = area && E.byId[area];
      setCrumbs(a ? [['Products', 'المنتجات', 'products.html'], [a.title.en, a.title.ar]] : [['Products', 'المنتجات']]);
      head.className = a ? 'hero area-head' : 'hero';
      head.innerHTML = a ? `${T('p', 'Therapeutic area', 'مجال علاجي', 'eyebrow')}${T('h1', a.title.en, a.title.ar)}${a.about ? T('p', a.about.en, a.about.ar, 'lede') : ''}<div class="acts"><button type="button" class="act" data-follow="${a.id}" aria-pressed="${E.prefs.interests.includes(a.id)}">${ic('check')}${T('span', 'Follow this area', 'تابع هذا المجال', 'when-off')}${T('span', 'Following', 'تتابعه', 'when-on')}</button></div>${areaOv(a)}`
        : `${T('h1', 'Products', 'المنتجات')}${T('p', 'The Jamjoom Pharma range, with names and pack images as published. Choose a therapeutic area, or filter by name.', 'مجموعة جمجوم فارما بالأسماء وصور العبوات كما نُشرت. اختر مجالًا علاجيًا أو صفِّ بالاسم.', 'lede')}`;
      c.innerHTML = list.length ? T('span', list.length + (list.length === 1 ? ' product' : ' products') + (a ? ' in ' + a.title.en : ''), list.length + ' منتجًا' + (a ? ' في ' + a.title.ar : '')) : T('span', 'No product matches. Clear the filter to see all products.', 'لا يوجد منتج مطابق. امسح التصفية لعرض كل المنتجات.');
      g.innerHTML = list.map(p => card(p)).join('');
      moreSlot.innerHTML = a && !t ? areaMore(a) : '';
      [g, c, head, crumbs, moreSlot].forEach(loc);
      if (a) E.record('view', a.id);
    };
    chips.forEach(b => b.addEventListener('click', () => { area = b.dataset.area; history.replaceState(null, '', area ? '?area=' + area : location.pathname); draw(); document.dispatchEvent(new CustomEvent('jj:area')); }));   // JAM follows the area on screen
    $('#pfind').addEventListener('input', ev => { text = ev.target.value; draw(); });
    draw();
  };

  // ------------------------------------------------------------------ Product: detail
  // Form and strength are read from the published name only. The section text is DEMO COPY: general wording that makes no
  // product-specific claim (no indication, dose or effect is invented). Approved prescribing information replaces it.
  const FORMS = [[/eye\s*drops?|opht?h?(a|\.|thalmic)[a-z.]*\s*(solution|susp)|e\/d\b|\bud\b|minim/i, 'Eye drops', 'قطرة للعين', 'eye'], [/eye\s*(oint|gel)|opht?h?[a-z.]*\s*(oint|gel)/i, 'Eye ointment or gel', 'مرهم أو جل للعين', 'eye'], [/cream/i, 'Cream', 'كريم', 'skin'], [/ointment/i, 'Ointment', 'مرهم', 'skin'], [/lotion/i, 'Lotion', 'غسول', 'skin'], [/shampoo/i, 'Shampoo', 'شامبو', 'skin'], [/\bgel\b/i, 'Gel', 'جل', 'skin'],
    [/inj|vial|amp/i, 'Injection', 'حقن', 'inj'], [/syrup/i, 'Syrup', 'شراب', 'oral'], [/susp/i, 'Oral suspension', 'معلّق فموي', 'oral'], [/sachet/i, 'Sachets', 'أكياس', 'oral'], [/cap(s|sul)/i, 'Capsules', 'كبسولات', 'oral'], [/tab|f\.?\s?c\b/i, 'Tablets', 'أقراص', 'oral'], [/drops/i, 'Drops', 'قطرة', 'oral'], [/spray/i, 'Spray', 'بخاخ', 'oral'], [/solution/i, 'Solution', 'محلول', 'oral']];
  const ROUTE = { eye: ['For topical ophthalmic use.', 'للاستعمال الموضعي في العين.'], skin: ['For external use on the skin.', 'للاستعمال الخارجي على الجلد.'], inj: ['For administration by a healthcare professional.', 'يُعطى بواسطة ممارس صحي.'], oral: ['For oral use.', 'للاستعمال عن طريق الفم.'], '': ['Route of administration as stated on the pack.', 'طريق الإعطاء كما هو مذكور على العبوة.'] };
  const CARE = { eye: ['Avoid touching the dropper tip to the eye or any surface. Contact lens wearers should follow the advice in the prescribing information.', 'تجنّب ملامسة طرف القطّارة للعين أو لأي سطح. على مستخدمي العدسات اللاصقة اتباع ما ورد في نشرة الوصف.'], skin: ['Avoid contact with the eyes and mucous membranes unless the prescribing information says otherwise.', 'تجنّب ملامسة العينين والأغشية المخاطية ما لم تنص نشرة الوصف على غير ذلك.'], inj: ['Check the solution visually before use and follow aseptic technique.', 'افحص المحلول بصريًا قبل الاستعمال واتبع أسلوب التعقيم.'], oral: ['Review concomitant medicines and relevant comorbidities before prescribing.', 'راجع الأدوية المصاحبة والأمراض المرافقة ذات الصلة قبل الوصف.'], '': ['Review concomitant medicines and relevant comorbidities before prescribing.', 'راجع الأدوية المصاحبة والأمراض المرافقة ذات الصلة قبل الوصف.'] };
  const MARKET = { 'saudi-arabia': ['Saudi Arabia', 'المملكة العربية السعودية'], uae: ['United Arab Emirates', 'الإمارات العربية المتحدة'], egypt: ['Egypt', 'مصر'] };
  const P = (en, ar) => T('p', en, ar), LI = rows => `<ul class="pi-list">${rows.map(r => T('li', r[0], r[1])).join('')}</ul>`;

  // ------------------------------------------------------------------ Approved materials: a dialog on the product page only.
  // It lists what the content data holds for this product (`materials` in content/products.json). Nothing is invented.
  // A material counts only when it is a real document: it has a title and a file to open. A product with none shows no
  // button, no contents link and no section, and the dialog cannot be opened for it.
  const materialsOf = e => (e && e.materials || []).filter(m => m && typeof m.file === 'string' && m.file.trim() && (typeof m.title === 'string' ? m.title.trim() : m.title && m.title.en));
  JJ.materialsOf = materialsOf;
  function materialsDialog(e, opener) {
    const list = materialsOf(e), old = $('#matDialog'); if (old) old.remove();
    if (!list.length) return;
    const row = m => { const tt = typeof m.title === 'string' ? { en: m.title, ar: m.title_ar || m.title } : m.title, meta = [m.kind, m.version, m.date].filter(Boolean).join(' · ');
      return `<li>${ic('document')}<span class="t">${T('b', tt.en, tt.ar)}${meta ? `<i dir="auto">${esc(meta)}</i>` : ''}</span>${m.file ? `<a class="act" href="${esc(m.file)}" target="_blank" rel="noopener">${T('span', 'Open', 'فتح')}</a>` : ''}</li>`; };
    const d = document.createElement('div'); d.className = 'modal'; d.id = 'matDialog';
    d.innerHTML = `<div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="matT">
        <header class="modal-h"><div>${T('p', 'Approved materials', 'المواد المعتمدة', 'eyebrow')}<h2 id="matT" dir="auto">${esc(e.title.en)}</h2></div>
          <button type="button" class="modal-x" data-close aria-label="Close" data-ar-label="إغلاق"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></header>
        <div class="modal-b"><ul class="docs">${list.map(row).join('')}</ul></div>
        <footer class="modal-f"><button type="button" class="act" data-close>${T('span', 'Close', 'إغلاق')}</button></footer></div>`;
    document.body.append(d); loc(d); document.body.classList.add('modal-open');
    const close = () => { d.remove(); document.body.classList.remove('modal-open'); document.removeEventListener('keydown', key); if (opener && document.contains(opener)) opener.focus(); };
    const key = ev => { if (ev.key === 'Escape') { ev.preventDefault(); close(); } else if (ev.key === 'Tab') { const f = $$('button, a[href]', d).filter(x => x.offsetParent); if (!f.length) return; const a = f[0], z = f[f.length - 1]; if (ev.shiftKey && document.activeElement === a) { ev.preventDefault(); z.focus(); } else if (!ev.shiftKey && document.activeElement === z) { ev.preventDefault(); a.focus(); } } };
    d.addEventListener('click', ev => { if (ev.target === d || ev.target.closest('[data-close]')) close(); });
    document.addEventListener('keydown', key);
    $('.modal-x', d).focus();
  }
  PAGES.product = () => {
    const e = get(['product']); if (!e) return missing('products.html', 'All products', 'كل المنتجات');
    const a = E.byId[e.area], sib = products.filter(p => p.area === e.area && p.id !== e.id), more = sib.filter(p => p.img).concat(sib.filter(p => !p.img)).slice(0, 4);
    const mk = e.markets.map(m => MARKET[m]).filter(Boolean), nm = e.title.en, f = FORMS.find(x => x[0].test(nm)) || [0, 'As stated on the pack', 'كما هو مذكور على العبوة', ''];
    const st = (nm.match(/\d+(?:[.,]\d+)?(?:\s?\/\s?\d+(?:[.,]\d+)?)?\s?(?:mg|mcg|gm|g|iu|%)(?:\s?\/\s?\d*\s?ml)?/i) || [''])[0].replace(/\s+/g, ' '), brand = nm.split(/\s+\d|\s+(?:tab|cap|eye|oph|opt|cream|gel|inj|syr|susp|f\.?c)\b|\s[–(\/[]/i)[0].trim() || nm;
    const hasMat = materialsOf(e).length > 0;
    const SEC = [
      ['Description', 'الوصف', P(brand + ' is part of the Jamjoom Pharma ' + a.title.en + ' range. Pharmaceutical form: ' + f[1].toLowerCase() + (st ? ', ' + st : '') + '. This page gathers its prescribing information' + (hasMat ? ', approved materials' : '') + ' and the sessions and news connected to the same therapeutic area.', brand + ' أحد منتجات مجموعة ' + a.title.ar + ' من جمجوم فارما. الشكل الصيدلاني: ' + f[2] + (st ? '، ' + st : '') + '. تجمع هذه الصفحة نشرة الوصف' + (hasMat ? ' والمواد المعتمدة' : '') + ' والجلسات والأخبار المرتبطة بالمجال العلاجي نفسه.')],
      ['Indications', 'دواعي الاستعمال', P('Use ' + brand + ' only for the indications listed in its approved prescribing information.', 'يُستعمل ' + brand + ' فقط لدواعي الاستعمال الواردة في نشرة الوصف المعتمدة.') + LI([['Therapeutic area: ' + a.title.en, 'المجال العلاجي: ' + a.title.ar], ['Prescription status and patient groups: as stated in the prescribing information', 'حالة الوصف وفئات المرضى: كما ورد في نشرة الوصف']])],
      ['Dosage and administration', 'الجرعة وطريقة الاستعمال', `<table class="pi-table"><tbody><tr>${T('th', 'Adults', 'البالغون')}${T('td', 'As directed by the prescriber, within the approved prescribing information.', 'بحسب توجيه الطبيب المعالج وضمن نشرة الوصف المعتمدة.')}</tr><tr>${T('th', 'Children and adolescents', 'الأطفال والمراهقون')}${T('td', 'Only where the prescribing information provides for it.', 'فقط حيث تنص نشرة الوصف على ذلك.')}</tr><tr>${T('th', 'Older patients, renal or hepatic impairment', 'كبار السن وقصور الكلى أو الكبد')}${T('td', 'Assess individually before prescribing.', 'يُقيَّم كل مريض على حدة قبل الوصف.')}</tr><tr>${T('th', 'Administration', 'طريقة الاستعمال')}${T('td', ROUTE[f[3]][0], ROUTE[f[3]][1])}</tr></tbody></table>`],
      ['Contraindications', 'موانع الاستعمال', LI([['Hypersensitivity to the active substance or to any of the excipients.', 'فرط الحساسية للمادة الفعالة أو لأي من السواغات.'], ['Any further contraindication listed in the prescribing information.', 'أي مانع استعمال آخر وارد في نشرة الوصف.']])],
      ['Warnings and precautions', 'التحذيرات والاحتياطات', LI([CARE[f[3]], ['Pregnancy and breast-feeding: follow the prescribing information.', 'الحمل والرضاعة: اتبع ما ورد في نشرة الوصف.']])],
      ['Adverse reactions', 'التفاعلات الجانبية', P('Adverse reactions are listed by system organ class and frequency in the prescribing information.', 'تُدرج التفاعلات الجانبية بحسب أجهزة الجسم ومعدل التكرار في نشرة الوصف.')],
      ['Storage', 'التخزين', LI([['Store in the original package.', 'يُحفظ في العبوة الأصلية.'], ['Keep out of the sight and reach of children.', 'يُحفظ بعيدًا عن مرأى ومتناول الأطفال.'], f[3] === 'eye' ? ['Discard after the in-use period stated on the pack.', 'يُتخلَّص منه بعد انتهاء مدة الاستعمال المذكورة على العبوة.'] : ['Do not use after the expiry date on the pack.', 'لا يُستعمل بعد تاريخ الانتهاء المدوَّن على العبوة.']])],
    ];
    setCrumbs([['Products', 'المنتجات', 'products.html'], [a.title.en, a.title.ar, a.href], [e.title.en, e.title.ar]]);
    view.addEventListener('click', ev => { const b = ev.target.closest('[data-materials]'); if (b) { ev.preventDefault(); materialsDialog(e, b); } });
    E.record('view', e.id);
    view.innerHTML = `<article class="sheet pd">
      <div class="pd-top" id="pdTop">
        <figure class="pd-media">${e.img ? `<img src="img/products/${e.img}" alt="${esc(e.title.en)}, pack">` : `<img class="is-art" src="${e.art}" alt=""><figcaption>${T('span', 'Illustration of the pharmaceutical form. This is not the product pack.', 'رسم توضيحي للشكل الصيدلاني، وليس عبوة المنتج.')}</figcaption>`}</figure>
        <div class="pd-info">
          <a class="chip" href="${a.href}">${ic('topic')}${T('span', a.title.en, a.title.ar)}</a>
          ${titleRow(`<h1 class="title" dir="auto">${esc(e.title.en)}</h1>`, e.id)}
          ${T('p', f[1] + (st ? ' · ' + st : '') + ' · ' + a.title.en, f[2] + (st ? ' · ' + st : '') + ' · ' + a.title.ar, 'lede')}
          <dl class="facts">
            ${fact('Pharmaceutical form', 'الشكل الصيدلاني', f[1], f[2])}
            ${st ? fact('Strength', 'التركيز', st, st) : ''}
            ${fact('Therapeutic area', 'المجال العلاجي', a.title.en, a.title.ar)}
            ${mk.length ? fact('Markets', 'الأسواق', mk.map(m => m[0]).join(', '), mk.map(m => m[1]).join('، ')) : ''}
            ${fact('Prescribing information', 'نشرة الوصف', 'Demo version 1.0 · December 2026', 'نسخة العرض 1.0 · ديسمبر 2026')}
          </dl>
          <div class="acts bar-acts">
            <a class="act primary" href="#s0" data-open="s0">${ic('document')}${T('span', 'Prescribing information', 'نشرة الوصف')}</a>
            ${hasMat ? `<button type="button" class="act" data-materials>${ic('document')}${T('span', 'Approved materials', 'المواد المعتمدة')}</button>` : ''}
          </div>
        </div>
      </div>
      <div class="split" id="pdInfo">
        <nav class="toc" id="toc" aria-labelledby="tocT">${T('h2', 'On this page', 'في هذه الصفحة', 'panel-t', 'id="tocT"')}<ol>${SEC.map((s, i) => `<li>${T('a', s[0], s[1], '', `href="#s${i}" data-open="s${i}"`)}</li>`).join('')}${hasMat ? `<li>${T('a', 'Approved materials', 'المواد المعتمدة', '', 'href="#materials" data-materials')}</li>` : ''}</ol></nav>
        <div class="pi"><p class="pi-demo">${demoTag()}${T('span', 'Sample wording for the demonstration. It is not approved prescribing information and must not be relied on.', 'صياغة نموذجية للعرض. ليست نشرة وصف معتمدة ولا يُعتمد عليها.')}</p>
          ${SEC.map((s, i) => `<section class="acc" id="s${i}"><h2><button type="button" aria-expanded="${i < 2}" aria-controls="s${i}p">${T('span', s[0], s[1])}${ic('down')}</button></h2><div class="acc-body" id="s${i}p"><div>${s[2]}</div></div></section>`).join('')}
          ${hasMat ? `<section id="materials" class="mat">${T('h2', 'Approved materials', 'المواد المعتمدة', 'card-t')}
            ${T('p', 'Documents approved for this product, in one place.', 'المستندات المعتمدة لهذا المنتج في مكان واحد.', 'hint')}
            <button type="button" class="act" data-materials>${ic('document')}${T('span', 'View approved materials', 'عرض المواد المعتمدة')}</button></section>` : ''}
        </div>
      </div>
    </article>
    ${more.length ? band('more', 'More in ' + a.title.en, 'المزيد في ' + a.title.ar, grid(more, 4), [a.href, 'View all ' + (sib.length + 1) + ' in this area', 'عرض كل منتجات المجال (' + (sib.length + 1) + ')']) : ''}
    ${related(e, a)}`;
    if (!JJ.auth.can('member')) $('#pdInfo').outerHTML = gateBox('member', 'pdInfo');      // prescribing information and materials: registered HCPs
  };

  // ------------------------------------------------------------------ Sessions: listing, event, recording
  const sesNote = () => `<p class="demo-line">${demoTag()}${T('span', 'Sessions and speakers are fictional, created for this demonstration.', 'الجلسات والمتحدثون خياليون، أُعدّوا لهذا العرض.')}</p>`;
  PAGES.sessions = () => {
    setCrumbs([['Sessions', 'الجلسات']]);
    const on = lives.find(e => liveState(e)[2] === 'now'), rest = lives.filter(e => e !== on);
    view.innerHTML = `<header class="hero">${T('h1', 'Sessions', 'الجلسات')}${T('p', 'Live sessions with specialists you can register for, and recordings you can watch at any time.', 'جلسات مباشرة مع مختصين يمكنك التسجيل فيها، وتسجيلات يمكنك مشاهدتها في أي وقت.', 'lede')}
      <nav class="subnav" id="subnav" aria-label="Collections" data-ar-label="المجموعات"><a href="#live">${ic('live')}${T('span', 'Live and upcoming', 'مباشرة وقادمة')}<b>${lives.length}</b></a><a href="#recorded">${ic('recorded')}${T('span', 'Recorded', 'مسجّلة')}<b>${recs.length}</b></a></nav></header>
      ${on ? `<section class="onair" id="onair"><a class="onair-a" href="${on.href}"><span class="onair-media"><img src="${on.img}" alt=""><span class="shot-chip is-live"><i aria-hidden="true"></i>${T('b', 'Live now', 'مباشر الآن')}</span></span>
        <span class="onair-b">${T('span', 'On air', 'على الهواء', 'eyebrow')}${T('strong', on.title.en, on.title.ar)}${T('span', on.desc.en, on.desc.ar, 'tile-d')}${who(on, true)}<span class="act primary">${ic('live')}${T('span', 'Join the session', 'انضم إلى الجلسة')}</span></span></a>${saveBtn(on.id)}${JJ.auth.can(on.access) ? '' : `<span class="tag lock-tag">${ic('lock')}${T('span', 'Sign in', 'سجّل الدخول')}</span>`}</section>` : ''}
      ${band('live', 'Live and upcoming', 'مباشرة وقادمة', grid(rest, 3))}
      ${band('recorded', 'Recorded sessions', 'جلسات مسجّلة', grid(recs, 4))}
      ${sesNote()}`;
  };
  const countdown = e => {
    let s = Math.max(0, Math.floor((e.starts - Date.now()) / 1000)); const d = Math.floor(s / 86400); s -= d * 86400; const h = Math.floor(s / 3600); s -= h * 3600; const m = Math.floor(s / 60); s -= m * 60;
    const cell = (u, v, en, ar) => `<span><b data-u="${u}">${String(v).padStart(2, '0')}</b>${T('i', en, ar)}</span>`;
    return `<div class="count" data-until="${e.starts}" role="timer">${T('span', 'Starts in', 'تبدأ بعد', 'vh')}${cell('d', d, 'days', 'يوم')}${cell('h', h, 'hrs', 'ساعة')}${cell('m', m, 'min', 'دقيقة')}${cell('s', s, 'sec', 'ثانية')}</div>`;
  };
  const goals = e => `<section class="card" id="evGoals">${T('h2', 'What you will take away', 'ما ستخرج به', 'card-t')}<ul class="goals">${e.goals.map(g => `<li>${ic('check')}${T('span', g.en, g.ar)}</li>`).join('')}</ul></section>`;
  PAGES.webinar = () => {
    const e = get(['live']); if (!e) return missing('sessions.html', 'All sessions', 'كل الجلسات');
    if (gated(e, ['Sessions', 'الجلسات', 'sessions.html'])) return;
    const a = areaOf(e), st = liveState(e), reg = !!(E.activity()[e.id] || {}).registered, s = spk(e), step = Math.round(e.minutes / e.parts.length);
    const clock = i => fmt(e.starts + i * step * 6e4, 'en', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: e.tz });
    setCrumbs([['Sessions', 'الجلسات', 'sessions.html'], ['Live and upcoming', 'مباشرة وقادمة', 'sessions.html#live'], [E.name(e.id, 'en'), E.name(e.id, 'ar')]]);
    E.record('view', e.id);
    view.innerHTML = `<header class="ev-head" id="evHead">
        <div class="ev-text">
          <p class="pillrow"><span class="pill ${st[2] === 'now' ? 'is-live' : 'upcoming'}">${ic('live')}${T('span', st[2] === 'now' ? 'Live now' : 'Live session · ' + st[0].toLowerCase(), st[2] === 'now' ? 'مباشر الآن' : 'جلسة مباشرة · ' + st[1])}</span>${a ? `<a class="chip" href="${a.href}">${ic('topic')}${T('span', a.title.en, a.title.ar)}</a>` : ''}</p>
          ${titleRow(T('h1', e.title.en, e.title.ar, 'title'), e.id)}
          ${T('p', e.desc.en, e.desc.ar, 'lede')}
          ${who(e, true)}
          <dl class="facts">
            ${fact('Date', 'التاريخ', dateOf(e.starts, 'en'), dateOf(e.starts, 'ar'))}
            ${fact('Time', 'الوقت', timeOf(e, 'en'), timeOf(e, 'ar'))}
            ${fact('Duration', 'المدة', mins(e.minutes, 'en'), mins(e.minutes, 'ar'))}
            ${fact('Format', 'الصيغة', 'Live webinar with questions', 'ندوة مباشرة مع أسئلة')}
          </dl>
          <div class="acts bar-acts"><button type="button" class="act primary" data-register="${e.id}" aria-pressed="${reg}">${ic('check')}${T('span', st[2] === 'now' ? 'Register and join' : 'Register', st[2] === 'now' ? 'سجّل وانضم' : 'سجّل', 'when-off')}${T('span', 'Registered', 'مسجَّل', 'when-on')}</button>
            <a class="act" href="#" data-soon>${ic('clock')}${T('span', 'Add to calendar', 'أضف إلى التقويم')}</a></div>
        </div>
        <figure class="ev-media" id="evStream"><img src="${e.img}" alt="">
          <figcaption class="ev-over">${st[2] === 'now' ? `<span class="shot-chip is-live"><i aria-hidden="true"></i>${T('b', 'Live now', 'مباشر الآن')}</span>${T('p', 'The session is on air.', 'الجلسة على الهواء الآن.')}<button type="button" class="act primary" data-soon>${ic('play')}${T('span', 'Join the session', 'انضم إلى الجلسة')}</button>` : `${T('p', 'Starts in', 'تبدأ بعد', 'ev-in')}${countdown(e)}`}</figcaption></figure>
      </header>
      <div class="two" id="evAbout">
        <section class="card">${T('h2', 'About this session', 'عن هذه الجلسة', 'card-t')}${T('p', e.desc.en, e.desc.ar)}${T('p', 'The session is ' + mins(e.minutes, 'en') + ' long and ends with questions from the audience. A recording is added to Recorded sessions afterwards.', 'مدة الجلسة ' + mins(e.minutes, 'ar') + ' وتُختتم بأسئلة الحضور. يُضاف التسجيل لاحقًا إلى الجلسات المسجّلة.')}</section>
        ${goals(e)}
      </div>
      <section class="panel" id="agenda" aria-labelledby="agT">${T('h2', 'Agenda', 'جدول الجلسة', 'panel-t', 'id="agT"')}
        <ol class="chapters">${e.parts.map((p, i) => `<li class="chapter"><span class="num" aria-hidden="true">${i + 1}</span><div class="body">${T('h3', p.en, p.ar)}</div><span class="ch-time">${clock(i)}</span></li>`).join('')}</ol></section>
      ${speakerCard(e)}
      ${sesNote()}
      ${related(e, a)}`;
  };
  PAGES.session = () => {
    const e = get(['recorded']); if (!e) return missing('sessions.html#recorded', 'All recordings', 'كل التسجيلات');
    if (gated(e, ['Sessions', 'الجلسات', 'sessions.html'])) return;
    const a = areaOf(e), act = E.activity()[e.id], prog = act ? Math.round(act.progress * 100) : 0;
    const tm = p => { const s = Math.round(e.minutes * 60 * p / 100); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };
    const ch = [0, 21, 55, 80];
    setCrumbs([['Sessions', 'الجلسات', 'sessions.html'], ['Recorded', 'مسجّلة', 'sessions.html#recorded'], [E.name(e.id, 'en'), E.name(e.id, 'ar')]]);
    E.record('view', e.id);
    view.innerHTML = `<header class="hero rec-head"><p class="pillrow">${T('span', 'Recorded session', 'جلسة مسجّلة', 'tag')}${a ? `<a class="chip" href="${a.href}">${ic('topic')}${T('span', a.title.en, a.title.ar)}</a>` : ''}</p>
        ${titleRow(T('h1', e.title.en, e.title.ar, 'title'), e.id)}
        ${T('p', e.desc.en, e.desc.ar, 'lede')}${who(e, true)}</header>
      <div class="player" id="player" role="group" aria-label="Recording" data-ar-label="التسجيل" data-min="${e.minutes}">
        <div class="screen has-poster"><img src="${e.img}" alt=""><button type="button" class="big-play" data-play aria-label="Play" data-ar-label="تشغيل">${ic('play')}</button>${T('p', 'Demo player. No video file is attached, so the timeline moves without a picture.', 'مشغّل للعرض. لا يوجد ملف فيديو مرفق، لذا يتحرك الشريط الزمني دون صورة.', 'screen-note')}</div>
        <div class="bar">
          <button type="button" class="play" data-play aria-pressed="false" aria-label="Play" data-ar-label="تشغيل">${ic('play')}</button>
          <span class="time" id="playTime">${tm(prog)}</span>
          <span class="track" aria-hidden="true"><b id="playFill" style="width:${prog}%"></b>${ch.map(c => `<i style="left:${c}%"></i>`).join('')}<em id="playAt" style="left:${prog}%"></em></span>
          <span class="time">${tm(100)}</span>
          ${T('button', 'Captions', 'الترجمة', 'cc', 'type="button" data-cc aria-pressed="true"')}
        </div>
      </div>
      <dl class="facts rec-facts">${fact('Published', 'تاريخ النشر', dmy(e.published, 'en'), dmy(e.published, 'ar'))}${fact('Duration', 'المدة', mins(e.minutes, 'en'), mins(e.minutes, 'ar'))}${fact('Captions', 'الترجمة النصية', 'Arabic and English', 'العربية والإنجليزية')}${fact('Format', 'الصيغة', 'Recorded webinar', 'ندوة مسجّلة')}</dl>
      <div class="two" id="recAbout">
        <section class="card">${T('h2', 'About this recording', 'عن هذا التسجيل', 'card-t')}${T('p', e.desc.en, e.desc.ar)}
          ${prog ? `<p class="why">${basis('observed')}${T('span', 'You stopped at ' + tm(prog) + '.', 'توقفت عند ' + tm(prog) + '.')}</p>` : ''}</section>
        ${goals(e)}
      </div>
      <section class="panel" id="chapters" aria-labelledby="chT">${T('h2', 'Chapters', 'الفصول', 'panel-t', 'id="chT"')}
        <ol class="chapters">${ch.map((c, i) => `<li class="chapter"><span class="num" aria-hidden="true">${i + 1}</span><div class="body">${T('h3', e.parts[i].en, e.parts[i].ar)}</div><button type="button" class="seek" data-seek="${c}" data-time="${tm(c)}" aria-label="Go to ${tm(c)}" data-ar-label="انتقل إلى ${tm(c)}">${ic('play')}<span>${tm(c)}</span></button></li>`).join('')}</ol></section>
      ${speakerCard(e)}
      ${sesNote()}
      ${related(e, a)}`;
  };

  // ------------------------------------------------------------------ News: the list and the article are one page. An article opens in place; nothing leads to a separate page.
  PAGES.newsroom = () => {
    const paras = e => e.body.map((b, i) => b[0] === 'h' ? `<h2 dir="auto">${esc(b[1])}</h2>` : b[0] === 'li' ? `<p class="nr-li" dir="auto">${esc(b[1])}</p>` : `<p dir="auto"${i === 0 ? ' class="nr-lead"' : ''}>${esc(b[1])}</p>`).join('');
    const listItem = (e, cur) => `<a class="nr-item${cur ? ' is-current' : ''}" href="${e.href}" data-news="${e.id}"${cur ? ' aria-current="true"' : ''}>${e.img ? `<img src="img/news/${e.img}" alt="" loading="lazy">` : `<span class="nr-ph">${ic('news')}</span>`}<span>${T('i', dmy(e.published, 'en'), dmy(e.published, 'ar'))}<b dir="auto">${esc(e.title.en)}</b></span></a>`;
    const draw = (id, push) => {
      const e = E.byId[id] && E.byId[id].type === 'news' ? E.byId[id] : null;
      if (push) history.pushState({ news: id || '' }, '', id && e ? '?id=' + id : location.pathname);
      body.dataset.kind = e ? 'detail' : 'listing';
      if (!e) {
        setCrumbs([['News', 'الأخبار']]);
        const top = news[0];
        view.innerHTML = `<header class="hero">${T('h1', 'News from Jamjoom Pharma', 'أخبار جمجوم فارما')}${T('p', 'Company announcements as published on jamjoompharma.com. Choose one to read it in full, here.', 'إعلانات الشركة كما نُشرت على jamjoompharma.com. اختر إعلانًا لقراءته كاملًا هنا.', 'lede')}</header>
          <section class="nr-top" id="nrTop"><a class="nr-feature" href="${top.href}" data-news="${top.id}">${top.img ? `<img src="img/news/${top.img}" alt="">` : ''}<span class="nr-fb">${T('span', 'Latest · ' + dmy(top.published, 'en'), 'الأحدث · ' + dmy(top.published, 'ar'), 'eyebrow')}<strong dir="auto">${esc(top.title.en)}</strong>${top.body[0] ? `<span class="tile-d" dir="auto">${esc(top.body[0][1])}</span>` : ''}<span class="more-link">${T('span', 'Read the article', 'اقرأ المقال')}${ic('go', 'flip')}</span></span></a>${saveBtn(top.id)}</section>
          <div id="nrGrid">${grid(news.slice(1), 3)}</div>
          <p class="demo-line">${T('span', 'Articles appear in the language they were published in.', 'تظهر المقالات باللغة التي نُشرت بها.')}</p>`;
      } else {
        const as = E.topicsOf(e.id).map(i => E.byId[i]), i = news.indexOf(e), prev = news[i - 1], next = news[i + 1];
        setCrumbs([['News', 'الأخبار', 'newsroom.html'], [e.title.en.length > 48 ? e.title.en.slice(0, 46) + '…' : e.title.en, e.title.en.length > 48 ? e.title.en.slice(0, 46) + '…' : e.title.en]]);
        E.record('view', e.id);
        view.innerHTML = `<div class="nr">
          <article class="nr-article" id="newsSheet">
            <a class="more-link nr-back" href="newsroom.html" data-news="">${ic('go', 'flip back')}${T('span', 'All news', 'كل الأخبار')}</a>
            <p class="eyebrow">${T('span', 'Company news', 'أخبار الشركة')} · ${T('span', dateOf(e.published, 'en') + ' ' + new Date(e.published).getFullYear(), dateOf(e.published, 'ar') + ' ' + new Date(e.published).getFullYear())}</p>
            ${titleRow(`<h1 class="title" dir="auto">${esc(e.title.en)}</h1>`, e.id)}
            ${e.img ? `<figure class="news-hero"><img src="img/news/${e.img}" alt=""></figure>` : ''}
            <div class="nr-body">${e.body.length ? paras(e) : `<p class="nr-missing">${ic('info')}${T('span', 'The full text of this announcement is not available in the portal yet.', 'النص الكامل لهذا الإعلان غير متاح في البوابة بعد.')}</p>`}</div>
            <footer class="nr-foot">${as.length ? `<ul class="chips">${as.map(a => `<li><a class="chip" href="${a.href}">${ic('topic')}${T('span', a.title.en, a.title.ar)}</a></li>`).join('')}</ul>` : ''}
              <p class="nr-src">${T('span', 'Published by Jamjoom Pharma on', 'نشرته جمجوم فارما على')} <a href="${e.source}" target="_blank" rel="noopener">jamjoompharma.com</a></p>
              <nav class="nr-pn" aria-label="More articles" data-ar-label="مقالات أخرى">${prev ? `<a href="${prev.href}" data-news="${prev.id}">${T('i', 'Newer', 'الأحدث')}<b dir="auto">${esc(prev.title.en)}</b></a>` : '<span></span>'}${next ? `<a class="is-next" href="${next.href}" data-news="${next.id}">${T('i', 'Older', 'الأقدم')}<b dir="auto">${esc(next.title.en)}</b></a>` : ''}</nav></footer>
          </article>
          <aside class="nr-side" aria-labelledby="nrSideT">${T('h2', 'More news', 'أخبار أخرى', 'panel-t', 'id="nrSideT"')}<div class="nr-list">${news.map(n => listItem(n, n === e)).join('')}</div></aside>
        </div>`;
      }
      loc(view); loc(crumbs);
      if (push) { window.scrollTo({ top: 0 }); document.dispatchEvent(new CustomEvent('jj:view')); }
    };
    draw(q.get('id'));
    // opening an article never leaves the page
    view.addEventListener('click', ev => { const a = ev.target.closest('a[data-news], a[href^="newsroom.html?id="]'); if (!a || ev.metaKey || ev.ctrlKey || ev.shiftKey) return; ev.preventDefault(); draw(a.dataset.news != null ? a.dataset.news : new URL(a.href).searchParams.get('id'), true); });
    addEventListener('popstate', () => draw(new URLSearchParams(location.search).get('id')));
  };

  // ------------------------------------------------------------------ Search
  PAGES.desk = () => {
    const text = (q.get('q') || '').trim(), res = text ? JJ.search(text) : [];
    setCrumbs([['Search', 'البحث']]);
    const f = $('#deskq'); if (f) f.value = text;
    const groups = [[['product'], 'Products', 'المنتجات', 4], [['topic'], 'Therapeutic areas', 'المجالات العلاجية', 4], [['live', 'recorded'], 'Sessions', 'الجلسات', 3], [['news'], 'News', 'الأخبار', 3]]
      .map(g => [res.filter(e => g[0].includes(e.type)), g[1], g[2], g[3]]).filter(g => g[0].length);
    view.innerHTML = `<header class="hero">${text ? `<h1 class="asked" dir="auto">${esc(text)}</h1>` : T('h1', 'Search the portal', 'ابحث في البوابة')}
        ${text ? T('p', res.length ? res.length + ' results, matched on names and titles in the portal.' : 'Nothing in the portal matches these words.', res.length ? res.length + ' نتيجة، بمطابقة الأسماء والعناوين في البوابة.' : 'لا شيء في البوابة يطابق هذه الكلمات.', 'lede') : T('p', 'Search products, therapeutic areas, sessions, speakers and news.', 'ابحث في المنتجات والمجالات العلاجية والجلسات والمتحدثين والأخبار.', 'lede')}
        <form class="hx-search" action="desk.html" role="search">${ic('search')}<label class="vh" for="hxq" data-ar="ابحث في البوابة">Search the portal</label><input class="field" id="hxq" name="q" type="search" value="${esc(text)}" placeholder="Search a product, a session or an announcement" data-ar-placeholder="ابحث عن منتج أو جلسة أو إعلان" autocomplete="off"><button class="act primary" type="submit">${T('span', 'Search', 'بحث')}</button></form></header>
      ${groups.map((g, i) => band('sr' + i, g[1] + ' (' + g[0].length + ')', g[2] + ' (' + g[0].length + ')', grid(g[0].slice(0, 12), g[3]))).join('')}
      ${!res.length ? band('browse', 'Browse products by therapeutic area', 'تصفّح المنتجات بحسب المجال العلاجي', areaTiles()) : ''}
      <div class="notice">${ic('mail')}${T('p', 'Search matches names and titles only. It does not answer medical questions. For those, the answer must come from an approved source or from Medical Information.', 'يطابق البحث الأسماء والعناوين فقط، ولا يجيب عن الأسئلة الطبية. إجابة هذه الأسئلة يجب أن تأتي من مصدر معتمد أو من المعلومات الطبية.')}
        ${T('a', 'Medical enquiry', 'استفسار طبي', 'act', 'href="#" data-soon')}</div>`;
  };

  if (PAGES[page]) PAGES[page]();
  if (page !== 'newsroom') body.dataset.kind = q.get('id') ? 'detail' : 'listing';

  // Interests, activity, saved items and recently opened now live on the account page (account-ui.js). Every "your profile" control leads there.
  document.addEventListener('click', ev => { if (!ev.target.closest('[data-prefs]')) return; ev.preventDefault(); location.href = JJ.auth.signedIn ? 'account.html?tab=preferences' : 'signin.html?next=' + encodeURIComponent('account.html?tab=preferences'); });
  JJ.views = { areas, kind: KIND, dmy, fmt, liveState, speakerOf: spk };
})();
