(() => {
  const q = new URLSearchParams(location.search);
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const body = document.body, root = document.documentElement, stage = $('#stage'), shell = $('#shell'), svg = $('#threads'), jam = $('#jam'), top = $('#top');
  const still = q.has('still') || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const store = !q.has('nostore');
  const get = k => { try { return store ? localStorage.getItem(k) : null; } catch (e) { return null; } };
  const set = (k, v) => { try { if (store) localStorage.setItem(k, v); } catch (e) {} };
  if (still) root.classList.add('still');

  // --- JAM's look (a concept control for review, not a product feature): ?jam=a|b|c ---
  const look = q.get('jam');
  if (/^[abc]$/.test(look || '')) { root.dataset.jamLook = look; set('jamLook', look); }

  // --- first arrival: the page settles, then JAM's mark arrives. Later pages use the browser's view transition instead. ---
  let seen = false;
  try { seen = sessionStorage.getItem('jamSeen') === '1'; sessionStorage.setItem('jamSeen', '1'); } catch (e) {}
  if (false && !still && !seen && !q.has('present')) {      // superseded by motion.js: sections reveal as they scroll into view
    $$('.page > *').forEach((el, i) => el.style.setProperty('--i', i));
    $$('.brief > *').forEach((el, i) => el.style.setProperty('--i', i + 1));
    root.classList.add('intro');
    setTimeout(() => { root.classList.remove('intro'); draw(); }, 1700);
  }

  // --- header: lifts off the page once content scrolls under it ---
  const stuck = () => top.classList.toggle('is-stuck', scrollY > 8);
  addEventListener('scroll', stuck, { passive: true }); stuck();
  addEventListener('keydown', e => {
    if (e.key === '/' && !/^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName) && body.dataset.mode === 'page') { e.preventDefault(); $('#deskq').focus(); }
  });

  // --- language: swaps text and direction, and is remembered across pages ---
  // Every element carries both languages (its text is English, data-ar is Arabic). loc() applies the current language to a subtree,
  // so content drawn later (filtered grids, JAM's messages, tour cards) follows the same switch.
  let lang = 'en';
  const langCbs = [];
  function loc(scope) {
    const ar = lang === 'ar', each = (sel, fn) => { if (scope.matches && scope.matches(sel)) fn(scope); $$(sel, scope).forEach(fn); };
    each('[data-ar]', el => { if (el.dataset.en == null) el.dataset.en = el.textContent.trim(); el.textContent = ar ? el.dataset.ar : el.dataset.en; });
    each('[data-ar-placeholder]', el => { if (el.dataset.enPlaceholder == null) el.dataset.enPlaceholder = el.placeholder; el.placeholder = ar ? el.dataset.arPlaceholder : el.dataset.enPlaceholder; });
    each('[data-ar-label]', el => { if (el.dataset.enLabel == null) el.dataset.enLabel = el.getAttribute('aria-label'); el.setAttribute('aria-label', ar ? el.dataset.arLabel : el.dataset.enLabel); });
  }
  function setLang(next, remember) {
    lang = next;
    root.lang = lang; root.dir = lang === 'ar' ? 'rtl' : 'ltr';
    loc(document.body);
    $('#lang').textContent = lang === 'ar' ? 'English' : 'العربية';
    if (remember) { set('jamLang', lang); if (window.JJ.auth.signedIn) window.JJ.api.updatePrefs({ lang }); }      // one language choice, kept on the device and on the account
    if (body.dataset.mode === 'present') speakers.sline.start();
    langCbs.forEach(f => f(lang));
    follow(400);
  }
  loc(document.body);
  const say2 = (en, ar) => lang === 'ar' ? ar : en;

  // --- toast: says plainly when something is not built ---
  const toast = $('#toast'); let toastT = 0;
  function tell(en, ar) {
    toast.textContent = say2(en, ar); toast.classList.add('is-on');
    clearTimeout(toastT); toastT = setTimeout(() => toast.classList.remove('is-on'), 3200);
  }
  document.addEventListener('click', e => {
    if (!e.target.closest('[data-soon], a[href="#"]')) return;
    e.preventDefault(); tell('This action is not connected in the demo.', 'هذا الإجراء غير موصول في العرض التوضيحي.');
  });
  // mobile navigation: one menu button opens the same navigation and search the desktop header shows
  const menuBtn = $('#menuBtn');
  if (menuBtn) {
    const openNav = on => { body.classList.toggle('nav-open', on); menuBtn.setAttribute('aria-expanded', on ? 'true' : 'false'); };
    menuBtn.addEventListener('click', () => openNav(!body.classList.contains('nav-open')));
    addEventListener('keydown', e => { if (e.key === 'Escape' && body.classList.contains('nav-open')) { openNav(false); menuBtn.focus(); } });
    addEventListener('resize', () => { if (innerWidth > 1080) openNav(false); });
  }
  $$('form.ask').forEach(f => f.addEventListener('submit', e => {
    e.preventDefault();
    if (!still) { busy = 1; syncState(); setTimeout(() => { busy = 0; syncState(); }, 1500); }
    tell('Follow-up questions are not connected in the demo.', 'الأسئلة المتابعة غير موصولة في العرض التوضيحي.');
  }));

  // --- the spoken line: words appear in time (a simulation: no audio is played) ---
  function speaker(el) {
    if (!el) return null;
    let words = [], i = 0, timer = null, wait = null;
    const stop = () => { clearInterval(timer); clearTimeout(wait); timer = wait = null; };
    const tick = () => { if (i < words.length) { const w = words[i++]; w.classList.add('said'); beat(w.textContent.length); } else { stop(); syncState(); } };
    const run = () => { wait = null; timer = setInterval(tick, 240); syncState(); };
    return {
      // delay: JAM "thinks" before the first word. In production this is the real wait for the answer; here it is a fixed pause.
      start(delay) {
        stop();
        const t = el.textContent.trim(); el.textContent = '';
        words = t.split(/\s+/).map(w => { const s = document.createElement('span'); s.textContent = w + ' '; el.appendChild(s); return s; });
        i = 0;
        $$('[data-pause]').forEach(b => { if (speakers[b.dataset.pause] === this) b.setAttribute('aria-pressed', 'false'); });
        if (still) { words.forEach(s => s.classList.add('said')); i = words.length; syncState(); return; }
        if (delay) wait = setTimeout(run, delay); else run();
        syncState();
      },
      toggle() { if (timer || wait) { stop(); syncState(); return true; } if (i < words.length) run(); return false; },
      halt() { stop(); syncState(); },
      get thinking() { return !!wait; },
      get talking() { return !!timer; },
    };
  }
  const speakers = {}; speakers.line = speaker($('#line')); speakers.sline = speaker($('#sline'));
  $$('[data-pause]').forEach(b => b.addEventListener('click', () => {
    const paused = speakers[b.dataset.pause].toggle();
    b.setAttribute('aria-pressed', paused ? 'true' : 'false');
  }));
  $$('[data-replay]').forEach(b => b.addEventListener('click', () => speakers[b.dataset.replay].start()));

  // --- JAM's mark: one state at a time (idle, listening, thinking, speaking), derived from what is really happening ---
  const marks = $$('.jm'), rates = { idle: 1, listening: .55, thinking: 3.4, speaking: 1.6, tour: 1.25, paused: .0001, error: .25 };
  let listening = false, busy = 0, forced = '';
  const orbits = () => marks.flatMap(m => m.getAnimations({ subtree: true }).filter(a => a.animationName === 'jm-orbit'));
  function syncState() {
    const present = body.dataset.mode === 'present', sp = present ? speakers.sline : speakers.line;
    const speakingHere = present || body.dataset.jam === 'speaking';
    // jam.js owns the state while the assistant, a tour or the welcome is active (forced); otherwise it follows what the page is doing
    const s = !present && forced ? forced : busy || (sp && speakingHere && sp.thinking) ? 'thinking' : sp && speakingHere && sp.talking ? 'speaking' : listening && !present ? 'listening' : 'idle';
    if (body.dataset.jamState === s) return;
    body.dataset.jamState = s;
    // speed changes are eased by the browser, so orbits never jump
    requestAnimationFrame(() => orbits().forEach(a => a.updatePlaybackRate(rates[s])));
  }
  // one pulse per caption word: the mark moves when a word appears, and stops when the words stop. There is no audio to follow.
  function beat(len) {
    if (still || document.hidden) return;
    const k = .035 + Math.min(len, 11) * .007;
    marks.forEach(m => {
      if (!m.getClientRects().length) return;
      $('.jm-pair', m).animate([{ scale: 1 }, { scale: 1 + k * 1.6, offset: .35 }, { scale: 1 }], { duration: 230, easing: 'ease-out' });
      $('.jm-ripple', m).animate([{ transform: 'scale(1)', opacity: .5 }, { transform: 'scale(' + (1.25 + k * 2) + ')', opacity: 0 }], { duration: 620, easing: 'cubic-bezier(.16,1,.3,1)' });
    });
  }
  // listening: JAM attends while the doctor writes a question; each keystroke draws a ripple inward
  $$('#deskq, form.ask input, form.ask textarea').forEach(f => {
    f.addEventListener('focus', () => { listening = true; syncState(); });
    f.addEventListener('blur', () => { listening = false; syncState(); });
    f.addEventListener('input', () => { if (still) return; marks.forEach(m => { if (m.getClientRects().length) $('.jm-ripple', m).animate([{ transform: 'scale(1.9)', opacity: 0 }, { transform: 'scale(1.3)', opacity: .45, offset: .5 }, { transform: 'scale(1)', opacity: 0 }], { duration: 420, easing: 'ease-in' }); }); });
  });
  // nothing runs while the page is hidden or being left
  const rest = off => marks.forEach(m => m.getAnimations({ subtree: true }).forEach(a => { if (off) a.pause(); else a.play(); }));
  document.addEventListener('visibilitychange', () => rest(document.hidden));
  addEventListener('pagehide', () => { Object.values(speakers).forEach(s => s && s.halt()); rest(true); });

  // JAM speaks only when asked: the panel opens, the line starts, and the orange connection is drawn to what he is on
  function say() { body.dataset.jam = 'speaking'; speakers.line.start(still ? 0 : 750); follow(700); }
  $$('[data-say]').forEach(b => b.addEventListener('click', say));
  $$('[data-hush]').forEach(b => b.addEventListener('click', () => {
    body.dataset.jam = 'quiet'; jam.classList.remove('is-open'); speakers.line.halt();
    $$('[data-expand]').forEach(x => x.setAttribute('aria-expanded', 'false'));
    follow(700);
  }));
  // phone dock: expand to read the whole line and reach every control
  $$('[data-expand]').forEach(b => b.addEventListener('click', () => {
    b.setAttribute('aria-expanded', jam.classList.toggle('is-open') ? 'true' : 'false');
  }));

  // --- the thread layer: lines are drawn between real elements, so they follow layout, scroll and direction ---
  const NS = 'http://www.w3.org/2000/svg';
  const ids = new WeakMap(); let nextId = 0;
  const idOf = el => { if (!ids.has(el)) ids.set(el, ++nextId); return ids.get(el); };
  const centre = el => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r.width + r.height > 0]; };
  let pointReady = false;
  function pairs() {
    const out = [], present = body.dataset.mode === 'present';
    $$('[data-to]').forEach(a => {
      const b = $(a.dataset.to), kind = a.dataset.kind || '';
      if (!b) return;
      if (kind === 'live' && (present || body.dataset.jam !== 'speaking')) return;
      if (kind === 'point' && (!present || !pointReady || body.dataset.board === 'only')) return;
      out.push([a, b, kind]);
    });
    if (!present) {
      const sel = $('.pick button[aria-pressed="true"]');
      if (sel) $$('.conn li:not(.off)').forEach(li => out.push([$('.node', sel), $('.dot', li), li.classList.contains('leaves') ? 'leaves' : '']));
    }
    return out;
  }
  const paths = new Map();
  function drawNow() {
    svg.setAttribute('viewBox', '0 0 ' + innerWidth + ' ' + innerHeight);
    const live = new Set(), floor = top.getBoundingClientRect().bottom;
    pairs().forEach(([a, b, kind]) => {
      const [ax, ay, av] = centre(a), [bx, by, bv] = centre(b);
      if (!av || !bv) return;
      if (kind !== 'point' && (ay < floor || by < floor)) return;   // never draw across the header
      const key = idOf(a) + '>' + idOf(b), dx = (bx - ax) * .55;
      let p = paths.get(key);
      const fresh = !p;
      if (fresh) { p = document.createElementNS(NS, 'path'); if (kind) p.setAttribute('class', kind); paths.set(key, p); svg.appendChild(p); }
      p.setAttribute('d', `M${ax} ${ay} C${ax + dx} ${ay} ${bx - dx} ${by} ${bx} ${by}`);
      if (fresh && !still) {
        if (kind === 'leaves') p.classList.add('fade');
        else {
          const len = p.getTotalLength();
          p.style.strokeDasharray = len; p.style.setProperty('--len', len); p.classList.add('draw');
          p.addEventListener('animationend', () => { p.classList.remove('draw'); p.style.strokeDasharray = ''; }, { once: true });
        }
      }
      live.add(key);
    });
    paths.forEach((p, k) => { if (!live.has(k)) { p.remove(); paths.delete(k); } });
  }
  let raf = 0;
  function draw() { cancelAnimationFrame(raf); raf = requestAnimationFrame(drawNow); }
  // while a surface is moving, keep the lines attached to it
  let followUntil = 0, following = false;
  function follow(ms) {
    followUntil = Math.max(followUntil, performance.now() + ms);
    if (following) return; following = true;
    const step = () => { drawNow(); if (performance.now() < followUntil) requestAnimationFrame(step); else following = false; };
    requestAnimationFrame(step);
  }
  addEventListener('scroll', draw, { passive: true });
  addEventListener('resize', draw);
  if (document.fonts) document.fonts.ready.then(draw);

  // --- Topic page: choose an item, its connections show (the link data here is simulated) ---
  const picks = $$('.pick button'), conns = $$('.conn li'), connTitle = $('#connTitle');
  function choose(btn) {
    picks.forEach(b => b.setAttribute('aria-pressed', b === btn ? 'true' : 'false'));
    const on = btn.dataset.links.split(',');
    conns.forEach((li, n) => li.classList.toggle('off', !on.includes(String(n + 1))));
    const n = picks.indexOf(btn) + 1;
    connTitle.dataset.en = 'Connected to item ' + n; connTitle.dataset.ar = 'مرتبط بالعنصر ' + n;
    connTitle.textContent = say2(connTitle.dataset.en, connTitle.dataset.ar);
    paths.forEach((p, k) => { p.remove(); paths.delete(k); });   // the new selection draws its own lines
    follow(600);
  }
  picks.forEach(b => b.addEventListener('click', () => choose(b)));

  // --- Product page: sections open and close; "On this page" and JAM both lead to a section ---
  const accs = $$('.acc h2 button');
  accs.forEach(b => b.addEventListener('click', () => b.setAttribute('aria-expanded', b.getAttribute('aria-expanded') === 'true' ? 'false' : 'true')));
  const tocLinks = $$('[data-open]');
  tocLinks.forEach(a => a.addEventListener('click', e => {
    e.preventDefault();
    const sec = document.getElementById(a.dataset.open), b = $('h2 button', sec);
    b.setAttribute('aria-expanded', 'true');
    tocLinks.forEach(x => x.classList.toggle('is-on', x === a));
    sec.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' });
    b.focus({ preventScroll: true });
  }));
  // JAM leads to a part of the page and marks it for a moment
  $$('[data-goto]').forEach(b => b.addEventListener('click', () => {
    const t = $(b.dataset.goto); if (!t) return;
    t.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' });
    t.classList.add('is-flash'); setTimeout(() => t.classList.remove('is-flash'), 1800);
  }));
  // registering is a real, remembered state on this device; no registration system is connected
  $$('[data-register]').forEach(b => b.addEventListener('click', () => {
    if (b.getAttribute('aria-pressed') === 'true') return tell('You are already registered on this device.', 'أنت مسجَّل بالفعل على هذا الجهاز.');
    b.setAttribute('aria-pressed', 'true'); window.JJ.engine.record('register', b.dataset.register);
    tell('You are registered. In the demo this is kept in this browser only.', 'تم تسجيلك. في العرض التوضيحي يُحفظ ذلك في هذا المتصفح فقط.');
  }));
  $$('[data-find]').forEach(b => b.addEventListener('click', () => {
    const toc = $('#toc'); if (!toc) return;
    toc.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'center' });
    toc.classList.add('is-flash'); setTimeout(() => toc.classList.remove('is-flash'), 1600);
    tocLinks[0].focus({ preventScroll: true });
  }));

  // --- Session page: chapters move the playhead (there is no recording yet, so nothing plays) ---
  const seeks = $$('.seek'), at = $('#playAt'), fill = $('#playFill'), time = $('#playTime');
  const current = el => seeks.forEach(s => s.closest('.chapter').classList.toggle('is-current', s === el));
  if (seeks.length) current(seeks.filter(s => Number(s.dataset.seek) <= 30).pop());
  seeks.forEach(s => s.addEventListener('click', () => {
    at.style.left = fill.style.width = s.dataset.seek + '%'; time.textContent = s.dataset.time; current(s);
  }));
  // the demo player: Play moves the timeline at 20x so a chapter change can be seen; there is no video file
  const player = $('#player'); let playT = 0;
  if (player) {
    const total = Number(player.dataset.min) * 60, clock = p => { const x = Math.round(total * p / 100); return String(Math.floor(x / 60)).padStart(2, '0') + ':' + String(x % 60).padStart(2, '0'); };
    const stop = () => { clearInterval(playT); playT = 0; player.classList.remove('is-playing'); $$('[data-play]', player).forEach(b => b.setAttribute('aria-pressed', 'false')); };
    $$('[data-play]', player).forEach(b => b.addEventListener('click', () => {
      if (playT) return stop();
      player.classList.add('is-playing', 'was-played'); $$('[data-play]', player).forEach(x => x.setAttribute('aria-pressed', 'true'));
      playT = setInterval(() => {
        let p = parseFloat(at.style.left) || 0; p = Math.min(100, p + 100 / total * 5);
        at.style.left = fill.style.width = p + '%'; time.textContent = clock(p); current(seeks.filter(x => Number(x.dataset.seek) <= p).pop());
        if (p >= 100) stop();
      }, 250);
    }));
  }
  $$('[data-cc]').forEach(b => b.addEventListener('click', () => b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') === 'true' ? 'false' : 'true')));

  // --- Save: remembered on this device ---
  // saving, following and registering belong to an account: a guest is taken to sign in and comes back to the same page
  const needAccount = () => { if (window.JJ.auth.signedIn) return false; tell('Sign in to keep this in your profile.', 'سجّل الدخول لحفظ هذا في ملفك.'); setTimeout(() => { location.href = 'signin.html?next=' + encodeURIComponent(location.pathname.split('/').pop() + location.search); }, still ? 0 : 900); return true; };
  window.JJ.needAccount = needAccount;
  // one Save control everywhere (views.js saveBtn). Delegated, so cards drawn later behave the same; every copy of the same item stays in step.
  document.addEventListener('click', ev => {
    const b = ev.target.closest('[data-save]'); if (!b) return;
    ev.preventDefault(); ev.stopPropagation();
    if (needAccount()) return;
    const on = window.JJ.saved.toggle(b.dataset.save);
    $$('[data-save="' + b.dataset.save + '"]').forEach(x => x.setAttribute('aria-pressed', on ? 'true' : 'false'));
    tell(on ? 'Saved. You will find it under Saved in your profile.' : 'Removed from your saved items.', on ? 'حُفظ. تجده ضمن «المحفوظات» في ملفك.' : 'أُزيل من عناصرك المحفوظة.');
    document.dispatchEvent(new CustomEvent('jj:saved', { detail: { id: b.dataset.save, on } }));
  });
  // following a therapeutic area is the doctor's own choice; it is what "Your choice" reasons are built from
  document.addEventListener('click', ev => {
    const b = ev.target.closest('[data-follow]'); if (!b) return;
    if (needAccount()) return;
    const P = window.JJ.engine.prefs, id = b.dataset.follow, i = P.interests.indexOf(id);
    if (i < 0) P.interests.push(id); else P.interests.splice(i, 1);
    window.JJ.engine.savePrefs(); b.setAttribute('aria-pressed', i < 0 ? 'true' : 'false');
    tell(i < 0 ? 'You follow this area. It now shapes what Home shows first.' : 'You no longer follow this area.', i < 0 ? 'أنت تتابع هذا المجال. سيؤثر الآن في ما تعرضه الرئيسية أولًا.' : 'لم تعد تتابع هذا المجال.');
  });

  // --- Presentation Mode: a layer over the page; the page never unloads, so Return restores it exactly ---
  let opener = null;
  function enter(push) {
    opener = document.activeElement;
    body.dataset.mode = 'present';
    stage.setAttribute('aria-hidden', 'false'); stage.inert = false;
    shell.inert = true;
    if (push) history.pushState({ present: true }, '');
    if (window.JJ.jam) window.JJ.jam.quiet();
    speakers.sline.start(still ? 0 : 1000);
    $('[data-return]', stage).focus({ preventScroll: true });
    pointReady = false;
    setTimeout(() => { if (body.dataset.mode === 'present') { pointReady = true; follow(500); } }, still ? 0 : 900);
    follow(1000);
  }
  function leave() {
    body.dataset.mode = 'page'; delete body.dataset.board; pointReady = false; speakers.sline.halt();
    $$('[data-board]', stage).forEach(b => b.setAttribute('aria-pressed', 'false'));
    stage.setAttribute('aria-hidden', 'true'); stage.inert = true;
    shell.inert = false;
    if (opener && opener.focus) opener.focus({ preventScroll: true });
    follow(1000);
  }
  stage.inert = true;
  $$('[data-present], [data-present-live]').forEach(b => b.addEventListener('click', () => enter(true)));
  $('[data-return]', stage).addEventListener('click', () => history.back());
  addEventListener('popstate', () => { if (body.dataset.mode === 'present') leave(); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && body.dataset.mode === 'present') history.back(); });
  // "Board only": hide JAM so the approved content has the whole screen
  $$('[data-board]', stage).forEach(b => b.addEventListener('click', () => {
    const only = body.dataset.board !== 'only';
    if (only) body.dataset.board = 'only'; else delete body.dataset.board;
    b.setAttribute('aria-pressed', only ? 'true' : 'false');
    follow(700);
  }));

  // steps (simulated content: every step shows the same placeholder; the highlight, marker and label are real state)
  const spots = { 1: ['58%', '30%', '20%', '40%'], 2: ['22%', '18%', '26%', '46%'], 3: ['40%', '12%', '22%', '52%'], 4: ['10%', '32%', '30%', '36%'] };
  let step = 2;
  const lis = $$('.steps li', stage), label = $('#stepLabel'), sline = $('#sline'), spot = $('#spot'), fig = $('#boardFig');
  const stepBtns = $$('[data-step]', stage);
  function showStep(dir) {
    lis.forEach((li, n) => {
      if (n + 1 === step) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current');
      li.classList.toggle('is-done', n + 1 < step);
    });
    const [sx, sy, sw, sh] = spots[step];
    spot.style.setProperty('--sx', sx); spot.style.setProperty('--sy', sy); spot.style.setProperty('--sw', sw); spot.style.setProperty('--sh2', sh);
    stepBtns.forEach(b => { b.disabled = (Number(b.dataset.step) < 0 && step === 1) || (Number(b.dataset.step) > 0 && step === 4); });
    if (!dir) return;
    label.dataset.en = 'Step ' + step + ' of 4'; label.dataset.ar = 'الخطوة ' + step + ' من 4';
    label.textContent = say2(label.dataset.en, label.dataset.ar);
    sline.dataset.en = sline.dataset.en.replace(/\d/, step); sline.dataset.ar = sline.dataset.ar.replace(/\d/, step);
    sline.textContent = say2(sline.dataset.en, sline.dataset.ar);
    if (!still) {
      fig.style.setProperty('--from', (dir * (root.dir === 'rtl' ? -1 : 1) * 18) + 'px');
      fig.classList.remove('swap'); void fig.offsetWidth; fig.classList.add('swap');
    }
    speakers.sline.start(still ? 0 : 450);
    follow(700);
  }
  stepBtns.forEach(b => b.addEventListener('click', () => {
    const next = Math.min(4, Math.max(1, step + Number(b.dataset.step)));
    if (next === step) return;
    const dir = next > step ? 1 : -1; step = next; showStep(dir);
  }));
  showStep(0);

  // --- live details ---
  // the countdown shows real time to the (sample) start, and stops while the tab is hidden
  $$('.count[data-until]').forEach(c => {
    const until = Number(c.dataset.until);
    const paint = () => {
      let s = Math.max(0, Math.floor((until - Date.now()) / 1000)); const d = Math.floor(s / 86400); s -= d * 86400; const h = Math.floor(s / 3600); s -= h * 3600; const m = Math.floor(s / 60); s -= m * 60;
      [['d', d], ['h', h], ['m', m], ['s', s]].forEach(([u, v]) => {
        const el = $('[data-u="' + u + '"]', c), t = String(v).padStart(2, '0');
        if (el.textContent === t) return;
        el.textContent = t;
        if (!still) el.animate([{ transform: 'translateY(-40%)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 320, easing: 'cubic-bezier(.16,1,.3,1)' });
      });
    };
    paint();
    if (still) return;
    const timer = setInterval(() => { if (!document.hidden) paint(); }, 1000);
    addEventListener('pagehide', () => clearInterval(timer));
  });
  // with a mouse, JAM's mark and the topic illustration lean a little toward the pointer, and the lead card is lit where it is
  if (!still && matchMedia('(hover: hover) and (pointer: fine)').matches) {
    const fig = $('#jamFig'), eye = $('.th-art'), leadCard = $('.lead');
    const lean = (el, e, a, b) => { const r = el.getBoundingClientRect(), cl = v => Math.max(-1, Math.min(1, v)); el.style.setProperty(a, cl((e.clientX - r.left - r.width / 2) / (innerWidth / 2)).toFixed(3)); el.style.setProperty(b, cl((e.clientY - r.top - r.height / 2) / (innerHeight / 2)).toFixed(3)); };
    let last = null, queued = false;
    addEventListener('pointermove', e => {
      last = e; if (queued) return; queued = true;
      requestAnimationFrame(() => {
        queued = false;
        if (fig && body.dataset.mode !== 'present') lean(fig, last, '--px', '--py');
        if (eye) lean(eye, last, '--px', '--py');
        if (leadCard) { const r = leadCard.getBoundingClientRect(); leadCard.style.setProperty('--mx', (last.clientX - r.left) + 'px'); leadCard.style.setProperty('--my', (last.clientY - r.top) + 'px'); }
      });
    }, { passive: true });
  }

  $('#lang').addEventListener('click', () => setLang(lang === 'ar' ? 'en' : 'ar', true));

  // what jam.js and later scripts use: one language, one toast, one state for the mark
  window.JJ.ui = {
    loc, tell, still, store, get, set, beat, marks,
    get lang() { return lang; }, onLang: f => langCbs.push(f), say2,
    state(s) { forced = s || ''; syncState(); },
    ripple() { if (still) return; marks.forEach(m => { if (m.getClientRects().length) $('.jm-ripple', m).animate([{ transform: 'scale(1.9)', opacity: 0 }, { transform: 'scale(1.3)', opacity: .45, offset: .5 }, { transform: 'scale(1)', opacity: 0 }], { duration: 420, easing: 'ease-in' }); }); },
  };
  const want = q.get('lang') || get('jamLang');
  if (want === 'ar') setLang('ar', false);
  if (q.has('present')) enter(false);
  if (q.has('board')) body.dataset.board = 'only';
  syncState();
  draw();
})();
