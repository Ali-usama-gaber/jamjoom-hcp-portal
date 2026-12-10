/* JAM: one guide, one interface. Behind it, separate parts with one job each:
     voice         speech in and out, through the browser's own speech features (nothing is faked when they are missing)
     knowledge     look-ups over the portal's verified catalogue (data.js); the only source JAM answers from
     agents        specialists: navigation, product knowledge, sessions, scientific resources, research (news), guided tours,
                   your profile, and the medical boundary. Each answers one kind of request and names its sources
     orchestrator  reads a request, decides which agents it needs, combines what they return into one reply, and acts (opens a page, starts a tour)
     conversation  the panel: messages, typing, microphone, playback controls; kept for the session so it survives moving between pages
     tours         the engine for "Explain this page" and the first-visit welcome; the steps themselves are data (tours.js)
   THREE EXPERIENCES, ONE JAM: Ask JAM (the button on every page) walks through the page you are on and can switch to conversation;
   the conversation panel answers typed or spoken requests with the page as context; the portal journey introduces the whole site on a first visit.
   WHAT IS REAL: a question goes to the server (POST /api/chat, jam_ai.py), where a language model answers it from the portal's catalogue
   and the medical boundary is enforced; the reply comes back as text in the language of the question, with the catalogue's own cards.
   The voice is ElevenLabs through POST /api/tts: one configured voice per language, never mixed with the browser's voice.
   THE FALLBACK: when the AI service is not configured or does not answer, the rule engine below (orchestrate) answers instead,
   from the same catalogue. It is never used when the AI answered. Keys live on the server only.
   EXPLAIN THIS PAGE CAN BE INTERRUPTED: type or speak while JAM explains and he stops, answers with the step as context, and
   continues from the sentence he was in when asked. States: idle, explaining, interrupted, answering, resuming (body[data-explain]). */
(() => {
  const JJ = window.JJ, UI = JJ.ui, E = JJ.engine, body = document.body, page = body.dataset.page, q = new URLSearchParams(location.search);
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const T = (tag, en, ar, cls, extra) => `<${tag}${cls ? ` class="${cls}"` : ''}${extra ? ' ' + extra : ''} data-ar="${esc(ar)}">${esc(en)}</${tag}>`;
  const L = () => UI.lang, ic = JJ.ic, launch = $('#jam'), panel = $('#jamPanel');
  const here = E.byId[q.get('id')] || null;                       // what this page is about, if anything
  // what JAM keeps between pages belongs to this tab only (JJ.tab, account.js): a tab JAM opens starts with nothing of this one
  const sget = (k, d) => { try { return UI.store ? JSON.parse(sessionStorage.getItem(JJ.tab.key(k))) || d : d; } catch (e) { return d; } };
  const sset = (k, v) => { try { if (UI.store) sessionStorage.setItem(JJ.tab.key(k), JSON.stringify(v)); } catch (e) {} };
  const prefs = { voice: UI.get('jjVoice') === '1', micOk: UI.get('jjMicOk') === '1' };
  let mode = '';                                                    // '' | 'tour'
  const base = () => mode === 'tour' ? 'tour' : '';
  let errT = 0;
  const setState = s => { clearTimeout(errT); UI.state(s); label(s); };
  const flashError = () => { setState('error'); errT = setTimeout(() => setState(base()), 2600); };
  const STATE = { '': ['Ready', 'جاهز'], listening: ['Listening', 'أستمع'], thinking: ['Working on it', 'أعمل على ذلك'], speaking: ['Speaking', 'أتحدث'], tour: ['Guided tour', 'جولة إرشادية'], paused: ['Paused', 'متوقف مؤقتًا'], error: ['Unavailable', 'غير متاح'] };
  function label(s) { const el = $('#jpState'); if (!el) return; el.dataset.en = STATE[s][0]; el.dataset.ar = STATE[s][1]; el.textContent = STATE[s][L() === 'ar' ? 1 : 0]; }

  // ================================================================== voice
  const B = window.JJ_BACKEND || { api: '', remote: false, url: p => p, headers: h => h || {} };   // where the AI and the voice are answered (config.js)
  // ---- a backend on another address may be asleep (a free host stops it when idle) and take up to a minute to answer.
  // Its status is asked with a time limit and asked again until it answers or the wait is over; meanwhile anyone who is
  // waiting for JAM is told so. Nothing is posted until it has answered, so a question or a reply is sent once, never twice.
  // After a wait that ended without an answer, the next question or reply asks once more (at most every 30 seconds).
  // On the same address as the pages (one computer) the status is asked once, exactly as before.
  const svc = (() => {
    const TRY = 10000, EVERY = 4000, GIVE_UP = 75000, AGAIN = 30000, D = document.documentElement, last = {};
    let wanted = false, lost = false, open = 0, since = 0, tick = 0;
    const once = path => { const c = new AbortController(), t = setTimeout(() => c.abort(), TRY); return fetch(B.url(path), { headers: B.headers(), signal: c.signal }).then(r => r.ok ? r.json() : null).then(j => { clearTimeout(t); return j; }, e => { clearTimeout(t); throw e; }); };
    // the notice is a short one; while someone waits it is shown again every few seconds, from 2.5 s into the wait, so it stays on screen
    const slow = () => open > 0 && (D.dataset.jamBackend === 'waking' || Date.now() - since > 2500);
    const watch = () => { if (tick || !wanted) return; tick = setInterval(() => { if (!open) { clearInterval(tick); tick = 0; } else say(); }, 2800); };
    const say = () => { if (wanted && slow()) UI.tell('JAM’s service is waking up. This can take up to a minute.', 'خدمة جام قيد التشغيل. قد يستغرق ذلك دقيقة واحدة.'); };
    const up = () => { if (D.dataset.jamBackend === 'waking' && wanted) UI.tell('JAM is connected.', 'جام متصل الآن.'); D.dataset.jamBackend = 'ready'; lost = false; };
    const down = () => { if (!lost && wanted) UI.tell('JAM’s service could not be reached. JAM answers from the portal’s own content, as text.', 'تعذّر الوصول إلى خدمة جام. يجيب جام من محتوى البوابة نفسه، نصًا.'); lost = true; D.dataset.jamBackend = 'unreachable'; };
    return {
      get(path) {                                             // -> { j, reached }
        if (!B.remote) return fetch(path).then(r => r.ok ? r.json() : null).then(j => ({ j, reached: true })).catch(() => ({ j: null, reached: false }));
        const t0 = Date.now(); last[path] = t0; if (!open++) since = t0; watch();
        const go = () => once(path).then(j => { open--; up(); return { j, reached: true }; }, () => {
          if (Date.now() - t0 > GIVE_UP) { open--; down(); return { j: null, reached: false }; }
          D.dataset.jamBackend = 'waking'; say(); return new Promise(r => setTimeout(r, EVERY)).then(go);
        });
        return go();
      },
      again(path) {                                           // one more try after a wait that failed; null when it is too soon
        if (!B.remote || Date.now() - (last[path] || 0) < AGAIN) return null;
        last[path] = Date.now(); if (!open++) since = last[path]; watch();
        return once(path).then(j => { open--; up(); return { j, reached: true }; }, () => { open--; return { j: null, reached: false }; });
      },
      want() { wanted = true; say(); watch(); },                       // someone is waiting for JAM now: tell them if it is still waking
    };
  })();
  const usable = j => !!j && (!j.access || j.access === 'ok' || j.access === 'open');
  const access = j => { const D = document.documentElement; if (!j || !j.access) return; if (j.access === 'code_required') D.dataset.jamAccess = 'needed'; else if (j.access === 'not_configured') D.dataset.jamAccess = 'unset'; else delete D.dataset.jamAccess; };
  // the public demo, when JAM's voice cannot be used: say why, and stay with text
  const NOVOICE = () => document.documentElement.dataset.jamAccess === 'unset' ? ['The demo service is not set up yet, so replies are shown as text.', 'خدمة العرض التوضيحي غير مهيأة بعد، لذلك تُعرض الردود نصًا.'] : document.documentElement.dataset.jamAccess === 'needed' ? ['JAM’s voice needs the demo access code. Replies are shown as text. Open the Demo menu to enter the code.', 'صوت جام يحتاج إلى رمز الوصول للعرض التوضيحي. تُعرض الردود نصًا. افتح قائمة العرض التوضيحي لإدخال الرمز.'] : ['JAM’s voice is not available right now, so replies are shown as text.', 'صوت جام غير متاح الآن، لذلك تُعرض الردود نصًا.'];
  const voice = (() => {
    const synth = window.speechSynthesis, Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
    let voices = [], cur = null, rec = null, tok = 0, held = false;
    const load = () => { try { voices = synth ? synth.getVoices() : []; } catch (e) { voices = []; } };
    if (synth) { load(); if (synth.addEventListener) synth.addEventListener('voiceschanged', load); }
    const chosen = {};                                               // the browser voice, once picked for a language, stays the voice for that language
    const pick = l => { if (chosen[l]) return chosen[l]; load(); const v = voices.filter(x => x.lang.toLowerCase().startsWith(l)), p = v.find(x => x.localService) || v[0]; if (p) chosen[l] = p; return p; };
    // ---- cloud voice: ElevenLabs, through this site's own endpoint (/api/tts on server.py). The API key stays on the server.
    // A reply is cut into sentences. The first is requested at once and starts playing as its first bytes arrive (MediaSource);
    // the next is requested while the current one streams, so there is no silent gap. Without MediaSource the pieces play one after another.
    const cloud = (() => {
      let ready = false, known = false, reached = true, a = null, ctl = null, job = 0, waiting = false;
      const take = o => { reached = o.reached; ready = !!(o.j && o.j.configured && usable(o.j)); access(o.j); document.documentElement.dataset.jamVoice = ready ? 'elevenlabs' : B.remote ? 'off' : 'browser'; };
      // which voice this page uses is decided once, here, before anything is spoken: ElevenLabs when the server has it, otherwise the browser's
      const when = svc.get('/api/tts/status').then(take).then(() => { known = true; });
      const again = () => { if (ready || reached) return null; const p = svc.again('/api/tts/status'); return p && p.then(take); };   // the service was asleep when this page asked: ask once more
      const MSE = !!(window.MediaSource && MediaSource.isTypeSupported && MediaSource.isTypeSupported('audio/mpeg'));
      // One request for the whole reply: a single generation keeps one tempo and has no joins. Only a very long text is cut, at a sentence end.
      function pieces(text) {
        const out = []; let buf = '', at = 0;
        (text.match(/[^.!?؟\n]+[.!?؟\n]*\s*/g) || [text]).forEach(p => { if (buf && (buf + p).length > 2400) { out.push({ t: buf.trim(), end: at + buf.length }); at += buf.length; buf = ''; } buf += p; });
        if (buf.trim()) out.push({ t: buf.trim(), end: text.length });
        return out;
      }
      // What is sent to the voice: the same words without the marks a voice stumbles on (quotation marks, bullets, brackets) and with titles written out.
      const speakable = (t, l) => { const c = l === 'ar' ? '، ' : ', '; return t.replace(/[«»“”"‘]/g, '').replace(/\s*[·•|]\s*/g, c).replace(/\s*\(([^)]*)\)/g, (m, x) => c + x + c).replace(/\s*[؛;]\s*/g, c).replace(/أ\.\s?د\.\s?/g, 'الأستاذ الدكتور ').replace(/(^|\s)د\.\s?/g, '$1دكتور ').replace(/\bProf\.\s/g, 'Professor ').replace(/\bDr\.\s/g, 'Doctor ').replace(/\s+/g, ' ').replace(/([،,])\s*(?=[.،,؟?!])/g, '').trim(); };
      function stop() { job++; waiting = false; if (ctl) ctl.abort(); ctl = null; if (a) { try { a.pause(); a.removeAttribute('src'); a.load(); } catch (e) {} a = null; } }
      function speak(text, l, h) {
        stop(); const my = ++job, P = pieces(text), el = a = new Audio(), marks = [[0, 0]]; ctl = new AbortController(); const sig = ctl.signal; let started = false, piece = 0; waiting = true;
        const live = () => my === job;
        const get = k => fetch(B.url('/api/tts'), { method: 'POST', headers: B.headers({ 'Content-Type': 'application/json' }), signal: sig, body: JSON.stringify({ text: speakable(P[k].t, l), lang: l, prev: k ? speakable(P[k - 1].t, l).slice(-300) : '', next: P[k + 1] ? speakable(P[k + 1].t, l).slice(0, 300) : '' }) }).then(r => { if (!r.ok) throw new Error('tts ' + r.status); return r; });
        const fail = e => { if (!live()) return; const was = started; stop(); h.fail(e && e.name === 'NotAllowedError' ? 'not-allowed' : 'cloud', was); };
        const charAt = t => { let i = marks.length - 1; while (i > 0 && marks[i][0] > t) i--; const m = marks[i], n = marks[i + 1]; if (n) return m[1] + (n[1] - m[1]) * Math.min(1, (t - m[0]) / Math.max(.05, n[0] - m[0])); return Math.min(P[Math.min(piece, P.length - 1)].end, m[1] + (t - m[0]) * (l === 'ar' ? 11.5 : 14.5)); };
        el.addEventListener('playing', () => { if (live() && !started) { started = true; waiting = false; if (h.start) h.start(); } });
        el.addEventListener('timeupdate', () => { if (live() && h.word) h.word(charAt(el.currentTime)); });
        el.addEventListener('error', () => fail());
        if (MSE) {
          const ms = new MediaSource(); el.src = URL.createObjectURL(ms);
          ms.addEventListener('sourceopen', async () => {
            try {
              const sb = ms.addSourceBuffer('audio/mpeg'); sb.mode = 'sequence';
              const add = buf => new Promise((ok, no) => { const done = () => { sb.removeEventListener('error', bad); ok(); }, bad = () => { sb.removeEventListener('updateend', done); no(new Error('buffer')); }; sb.addEventListener('updateend', done, { once: true }); sb.addEventListener('error', bad, { once: true }); sb.appendBuffer(buf); });
              let next = get(0);
              for (let k = 0; k < P.length; k++) {
                const r = await next; next = P[k + 1] ? get(k + 1) : null; if (next) next.catch(() => {});
                piece = k; const rd = r.body.getReader();
                for (;;) { const { done, value } = await rd.read(); if (done) break; if (!live()) return; await add(value); }
                marks.push([sb.buffered.length ? sb.buffered.end(sb.buffered.length - 1) : 0, P[k].end]);
              }
              if (live() && ms.readyState === 'open') ms.endOfStream();
            } catch (e) { if (e && e.name !== 'AbortError') fail(e); }
          }, { once: true });
          el.addEventListener('ended', () => { if (live()) { a = null; h.end(); } });
          el.play().catch(fail);
        } else {
          (async () => {
            try {
              let next = get(0), base = 0;
              for (let k = 0; k < P.length; k++) {
                const r = await next; next = P[k + 1] ? get(k + 1) : null; if (next) next.catch(() => {});
                const url = URL.createObjectURL(await r.blob()); if (!live()) return; piece = k; marks.length = 0; marks.push([0, base]);
                el.src = url; await el.play();
                await new Promise((ok, no) => { el.onended = ok; el.onerror = no; el.onloadedmetadata = () => { if (isFinite(el.duration)) marks[1] = [el.duration, P[k].end]; }; });
                URL.revokeObjectURL(url); base = P[k].end; if (!live()) return;
              }
              a = null; h.end();
            } catch (e) { if (e && e.name !== 'AbortError') fail(e); }
          })();
        }
        return true;
      }
      return { get ready() { return ready; }, get known() { return known; }, when, again, get waiting() { return waiting; }, get active() { return !!a; }, speak, stop, pause() { if (a) a.pause(); }, resume() { if (a) a.play().catch(() => {}); } };
    })();
    return {
      canListen: !!Rec, get canSpeak() { return cloud.ready || (!B.remote && !!synth); }, hasVoice: l => cloud.ready || (!B.remote && !!pick(l)), get cloud() { return cloud.ready; }, get waiting() { return held || cloud.waiting; },
      // ONE VOICE. With ElevenLabs configured every sentence is spoken by it: the configured voice of the text's language, the same model and
      // settings (all three are set on the server). If a request fails the reply stays as text and JAM says so; the browser's voice never
      // steps in, so the voice cannot change in the middle of a visit. Only when ElevenLabs is not configured at all does the browser speak.
      speak(text, l, h) {
        const my = ++tok;
        const later = p => { held = true; svc.want(); p.then(() => { if (my !== tok) return; held = false; if (!this.go(text, l, h)) h.fail('no-voice'); }); return true; };   // this reply is spoken once, when the answer is known; a newer reply replaces it
        if (!cloud.known) return later(cloud.when);          // asked before the voice was decided: wait for the decision
        const p = cloud.again(); if (p) return later(p);
        return this.go(text, l, h);
      },
      go(text, l, h) {
        if (cloud.ready) { if (synth) synth.cancel(); return cloud.speak(text, l, Object.assign({}, h, { fail: err => h.fail(err === 'not-allowed' ? err : 'cloud') })); }
        if (B.remote) return false;                           // the public demo speaks with JAM's own voice or not at all: never the browser's
        return this.local(text, l, h);
      },
      local(text, l, h) {
        const v = synth && pick(l); if (!v) return false;
        cur = null; synth.cancel();
        const u = new SpeechSynthesisUtterance(text); u.voice = v; u.lang = v.lang;
        u.onboundary = e => { if (cur === u && h.word) h.word(e.charIndex); };
        u.onend = () => { if (cur === u) { cur = null; h.end(); } };
        u.onerror = e => { if (cur === u) { cur = null; h.fail(e.error); } };
        cur = u; synth.speak(u); return true;
      },
      pause() { if (cloud.active) cloud.pause(); else if (synth) synth.pause(); }, resume() { if (cloud.active) cloud.resume(); else if (synth) synth.resume(); }, stop() { tok++; held = false; cur = null; cloud.stop(); if (synth) synth.cancel(); },
      listen(l, h) {
        if (!Rec) return false;
        try {
          rec = new Rec(); rec.lang = l === 'ar' ? 'ar-SA' : 'en-US'; rec.interimResults = true; let heard = '', failed = false;
          rec.onresult = e => { heard = [...e.results].map(r => r[0].transcript).join(' '); h.partial(heard); };
          rec.onerror = e => { failed = true; h.fail(e.error); };
          rec.onend = () => { rec = null; if (!failed) h.end(heard.trim()); };
          rec.start(); return true;
        } catch (e) { return false; }
      },
      stopListening() { if (rec) rec.stop(); }, get listening() { return !!rec; },
    };
  })();

  // words light up as they are spoken. With no voice (or with voice replies off) the text is simply shown: nothing imitates audio.
  let talk = null, lastTalk = null, warned = false, voiceTold = false;
  function reveal(el) { $$('span', el).forEach(s => s.classList.add('said')); el.classList.remove('is-spoken'); }
  function stopTalk() { if (!talk) return; clearInterval(talk.tm); voice.stop(); reveal(talk.el); talk = null; setState(base()); ctrl(); }
  // o.lang: the language of the text itself (a reply can be in another language than the interface); the voice follows the text.
  // o.from: start speaking at this character. Everything before it is shown as already said (resuming an explanation).
  function sayText(el, text, done, o) {
    o = o || {}; const lang = o.lang || L(), from = Math.max(0, Math.min(text.length, o.from || 0));
    stopTalk();
    el.textContent = ''; let pos = 0; const spans = [];
    text.split(/(\s+)/).forEach(w => { if (!w) return; if (/^\s+$/.test(w)) el.append(w); else { const s = document.createElement('span'); s.textContent = w; s.dataset.at = pos; if (pos < from) s.classList.add('said'); el.append(s); spans.push(s); } pos += w.length; });
    lastTalk = { el, text, done, lang };
    const finish = () => { if (talk) clearInterval(talk.tm); reveal(el); talk = null; setState(base()); ctrl(); if (done) done(); };
    if (!prefs.voice || !text.slice(from).trim()) { reveal(el); if (done) done(); return; }
    let got = false, k = Math.max(0, spans.findIndex(s => +s.dataset.at >= from)), wait = 0;
    const ok = voice.speak(text.slice(from), lang, {
      word: i => { got = true; i += from; if (talk) talk.pos = Math.max(talk.pos, i); spans.forEach(s => { if (+s.dataset.at <= i) s.classList.add('said'); }); UI.beat(6); },
      start: () => { if (talk && talk.el === el && !talk.paused) setState('speaking'); if (o.started) o.started(); },
      end: finish,
      fail: err => {                                         // the reply is already on screen as text. Say once, plainly, that the voice did not answer.
        finish(); flashError(); if (o.failed) o.failed(err);
        if (!voiceTold) { voiceTold = true; if (err === 'not-allowed') UI.tell('The browser blocked audio until you click on the page. This reply is shown as text.', 'منع المتصفح الصوت إلى أن تنقر على الصفحة. يُعرض هذا الرد نصًا.'); else if (err === 'no-voice') { if (B.remote) UI.tell(NOVOICE()[0], NOVOICE()[1]); else UI.tell('No voice is available in this browser, so replies are shown as text.', 'لا يوجد صوت متاح في هذا المتصفح، لذلك تُعرض الردود نصًا.'); } else UI.tell('JAM’s voice is not responding right now, so this reply is shown as text.', 'صوت جام لا يستجيب الآن، لذلك يُعرض هذا الرد نصًا.'); }
      },
    });
    if (!ok) {
      reveal(el); if (done) done(); if (o.failed) o.failed('no-voice');
      if (!warned) { warned = true; UI.tell(L() === 'ar' ? 'No Arabic voice is installed in this browser, so replies are shown as text.' : 'No voice is available in this browser, so replies are shown as text.', L() === 'ar' ? 'لا يوجد صوت عربي مثبّت في هذا المتصفح، لذلك تُعرض الردود نصًا.' : 'لا يوجد صوت متاح في هذا المتصفح، لذلك تُعرض الردود نصًا.'); }
      return;
    }
    el.classList.add('is-spoken');
    // some voices report no word positions: then the words follow an even pace until the voice ends
    const tm = setInterval(() => { if (got || !talk || talk.paused || voice.waiting || ++wait < 3) return; if (k < spans.length) { talk.pos = Math.max(talk.pos, +spans[k].dataset.at); spans[k++].classList.add('said'); UI.beat(6); } }, 300);
    talk = { el, tm, paused: false, pos: from, text }; setState(voice.waiting ? 'thinking' : 'speaking'); ctrl();
  }
  const pauseTalk = () => { if (!talk) return; talk.paused = !talk.paused; if (talk.paused) { voice.pause(); setState('paused'); } else { voice.resume(); setState('speaking'); } ctrl(); };
  const replay = () => { if (lastTalk && document.contains(lastTalk.el)) sayText(lastTalk.el, lastTalk.text, null, { lang: lastTalk.lang }); };

  // ================================================================== knowledge: look-ups over the verified catalogue
  const ents = t => JJ.entities.filter(e => e.type === t && e.status === 'approved');
  const areas = ents('topic'), products = ents('product'), news = ents('news').sort((a, b) => b.published - a.published);
  const lives = ents('live').sort((a, b) => a.starts - b.starts), recs = ents('recorded').sort((a, b) => b.published - a.published), spkOf = e => E.byId[e.speaker];
  const ALIAS = { 'a-ophthalmic-solutions': 'ophthalm eye ocular عيون العين', 'a-dermatology-products': 'dermat skin جلد جلدية بشرة', 'a-cardiovascular-health': 'cardio heart قلب', 'a-antibiotics': 'antibiotic مضاد مضادات عدوى', 'a-central-nervous-system-range': 'cns neuro nervous عصب عصبي اعصاب',
    'a-pain-inflammation': 'pain inflammation ألم آلام التهاب مسكن', 'a-gastrointestinal-health': 'gastro digestive هضم هضمي معدة', 'a-diabetes-care': 'diabet endocrin سكري سكر غدد', 'a-consumer-health': 'consumer supplement مستهلك', 'a-mens-health': 'mens رجل', 'a-respiratory-health': 'respirat تنفس' };
  const GENERIC = new Set('mg ml tablets tablet tab tabs capsule capsules caps cap capsul cream ointment gel eye drops solution ophthalmic opthalmic oph optha suspension syrup injection plus forte fc tp ud s 30 28 60 10 20 5'.split(' '));
  const pidx = products.map(e => { const tk = JJ.norm(e.title.en).split(' '); return { e, brand: tk[0].length > 2 ? tk[0] : tk.slice(0, 2).join(' '), tk: tk.filter(t => !GENERIC.has(t)) }; });
  function findProducts(n) {
    let c = pidx.filter(p => n.includes(' ' + p.brand + ' '));
    if (!c.length) { const ws = n.trim().split(' ').filter(w => w.length > 3); c = pidx.filter(p => ws.some(w => p.brand.startsWith(w) && w.length >= Math.min(5, p.brand.length))); }
    if (!c.length) return [];
    const sc = p => p.tk.filter(t => n.includes(' ' + t + ' ')).length, best = Math.max(...c.map(sc));
    return c.filter(p => sc(p) === best).map(p => p.e);
  }
  const arHit = (w, m) => new RegExp(' [وبلفك]?(ال|لل)?' + w + (w.length <= 4 ? '(يه|ي|ات|ه|ين)? ' : '')).test(m);
  const findArea = n => areas.find(a => n.includes(' ' + JJ.norm(a.title.en) + ' ') || n.includes(' ' + JJ.norm(a.title.ar) + ' ') || (ALIAS[a.id] || '').split(' ').filter(Boolean).map(arn).some(w => /[؀-ۿ]/.test(w) ? arHit(w, ' ' + arn(n) + ' ') : (' ' + arn(n) + ' ').includes(' ' + w)));
  const inArea = (a, list) => list.filter(e => e.area === a.id || E.topicsOf(e.id).includes(a.id));
  const SRC = { en: 'jamjoompharma.com', href: JJ.catalog.range_page };

  // ================================================================== agents: one job each. Each returns part of a reply, or nothing.
  const NAME = { nav: ['Navigation', 'التنقل'], prod: ['Product knowledge', 'معرفة المنتجات'], ses: ['Sessions', 'الجلسات'], res: ['Research', 'البحث'], tour: ['Guided tours', 'الجولات الإرشادية'], me: ['Your profile', 'ملفك'], safe: ['Medical boundary', 'الحد الطبي'] };
  const DEST = [['home.html', 'Home', 'الرئيسية', 'home الرئيسية'], ['products.html', 'Products', 'المنتجات', 'product منتج therapeutic area range مجال مجموع دواء أدوية ادوية مستحضر'], ['sessions.html', 'Sessions', 'الجلسات', 'session webinar live recording recorded event speaker ندو جلس تسجيل بث متحدث مباشر محاضر'],
    ['newsroom.html', 'News', 'الأخبار', 'news announcement latest partnership article خبر أخبار اخبار إعلان مقال'], ['desk.html', 'Search', 'البحث', 'search بحث']], D = k => DEST.find(d => d[0] === k + '.html');
  const A = {
    nav: { dest: n => { const m = ' ' + arn(n) + ' '; return DEST.find(d => d[3].split(' ').map(arn).some(w => /[؀-ۿ]/.test(w) ? arHit(w, m) : m.includes(' ' + w))); }, link: d => ({ en: 'Open ' + d[1], ar: 'افتح ' + d[2], href: d[0] }) },
    prod: {
      one(p) { const a = E.byId[p.area]; return { en: `${p.title.en} is in the ${a.title.en} area. Its page has the pack image and the prescribing-information sections${JJ.materialsOf(p).length ? ', and its approved materials' : ''}.`, ar: `${p.title.en} ضمن مجال ${a.title.ar}. تضم صفحته صورة العبوة وأقسام نشرة الوصف${JJ.materialsOf(p).length ? ' والمواد المعتمدة' : ''}.`, cards: [p], actions: [{ en: 'Open the product page', ar: 'افتح صفحة المنتج', href: p.href }, { en: 'More in ' + a.title.en, ar: 'المزيد في ' + a.title.ar, href: 'products.html?area=' + a.id }], sources: [{ en: 'jamjoompharma.com product page', href: p.source }] }; },
      many(list, word) { return { en: `I found ${list.length} products matching “${word}”. Here are the first ${Math.min(4, list.length)}.`, ar: `وجدت ${list.length} منتجات تطابق «${word}». هذه أول ${Math.min(4, list.length)}.`, cards: list.slice(0, 4), actions: [{ en: 'See all ' + list.length, ar: 'عرض الكل (' + list.length + ')', href: 'desk.html?q=' + encodeURIComponent(word) }], sources: [SRC] }; },
      about(a) { const l = inArea(a, products); return { n: l.length, en: `${a.title.en} holds ${l.length} products on jamjoompharma.com.`, ar: `تضم ${a.title.ar} ${l.length} منتجًا على jamjoompharma.com.`, cards: l.filter(p => p.img).slice(0, 2), actions: [{ en: 'View its products', ar: 'عرض منتجاتها', href: 'products.html?area=' + a.id }] }; },
      total() { return { en: `The portal lists ${products.length} products across ${areas.length} therapeutic areas. Choose an area on the Products page to see its products.`, ar: `تدرج البوابة ${products.length} منتجًا ضمن ${areas.length} مجالًا علاجيًا. اختر مجالًا في صفحة المنتجات لترى منتجاته.`, cards: areas.slice(0, 4), actions: [A.nav.link(D('products'))], sources: [SRC] }; },
    },
    ses: {
      now() { const t = Date.now(), l = lives.filter(e => e.starts <= t && t < e.starts + e.minutes * 6e4), s = l[0] && spkOf(l[0]); return l.length ? { en: `“${l[0].title.en}” is live now` + (s ? `, presented by ${s.title.en}.` : '.'), ar: `«${l[0].title.ar}» مباشرة الآن` + (s ? `، يقدّمها ${s.title.ar}.` : '.'), cards: l.slice(0, 4), actions: [{ en: 'Join the session', ar: 'انضم إلى الجلسة', href: l[0].href }, A.nav.link(D('sessions'))] } : { en: 'No session is live right now. These are next.', ar: 'لا توجد جلسة مباشرة الآن. هذه هي القادمة.', cards: lives.filter(e => e.starts > t).slice(0, 2), actions: [A.nav.link(D('sessions'))] }; },
      about(a) { const t = Date.now(), l = (a ? inArea(a, lives) : lives).filter(e => e.starts + e.minutes * 6e4 > t), r = a ? inArea(a, recs) : recs; if (!l.length && !r.length) return null; return { en: `Sessions: ${l.length} live or upcoming and ${r.length} recorded.`, ar: `الجلسات: ${l.length} مباشرة أو قادمة و${r.length} مسجّلة.`, cards: [l[0], r[0], a ? null : l[1]].filter(Boolean), actions: [A.nav.link(D('sessions'))] }; },
      found(l) { const s = spkOf(l[0]); return { en: l.length === 1 ? `I found one session: “${l[0].title.en}”` + (s ? `, with ${s.title.en}.` : '.') : `I found ${l.length} sessions that match.`, ar: l.length === 1 ? `وجدت جلسة واحدة: «${l[0].title.ar}»` + (s ? ` مع ${s.title.ar}.` : '.') : `وجدت ${l.length} جلسات مطابقة.`, cards: l.slice(0, 4), actions: [A.nav.link(D('sessions'))] }; },
    },
    res: {
      about(a) { const l = inArea(a, news); if (!l.length) return null; return { en: `News: ${l.length} announcements whose headline names this specialty.`, ar: `الأخبار: ${l.length} إعلانات يذكر عنوانها هذا التخصص.`, cards: l.slice(0, 1), actions: [], sources: [{ en: 'jamjoompharma.com news', href: l[0].source }] }; },
      news(n) {
        const AR_NEWS = [[/شراك|شريك/, 'partner'], [/استحواذ|يستحوذ|شراء/, 'acquire'], [/مصنع|تصنيع/, 'manufactur'], [/اتفاق/, 'agreement'], [/نتائج|ارباح|مالي/, 'results'], [/مصر/, 'egypt'], [/العراق/, 'iraq'], [/الامارات/, 'uae'], [/السعوديه/, 'saudi'], [/اطلاق|يطلق/, 'launch'], [/عيون|العين/, 'ophthalm']];
        const m = ' ' + arn(n) + ' ', extra = AR_NEWS.filter(x => x[0].test(m)).map(x => x[1]);
        const ws = n.trim().split(' ').concat(extra).filter(w => w.length > 3 && !/^(news|latest|announcement|announcements|about|jamjoom|pharma|show|what|there|with)$/.test(w));
        const hit = ws.length ? news.map(e => [e, ws.filter(w => (' ' + JJ.norm(e.title.en)).includes(' ' + w) || (extra.includes(w) && JJ.norm(e.title.en).includes(w))).length]).filter(x => x[1]).sort((a, b) => b[1] - a[1]).map(x => x[0]) : [];
        const l = hit.length ? hit : news;
        return { en: hit.length ? `I found ${hit.length} announcements that match. Headlines and dates are as published.` : `Here are the latest announcements from Jamjoom Pharma. Headlines and dates are as published.`, ar: hit.length ? `وجدت ${hit.length} إعلانات مطابقة. العناوين والتواريخ كما نُشرت.` : `هذه أحدث إعلانات جمجوم فارما. العناوين والتواريخ كما نُشرت.`, cards: l.slice(0, 3), actions: [A.nav.link(D('newsroom'))], sources: [{ en: 'jamjoompharma.com news', href: l[0].source }] };
      },
      any(text) { const l = JJ.search(text); return l.length ? { en: `I found ${l.length} items in the portal that match.`, ar: `وجدت ${l.length} عناصر مطابقة في البوابة.`, cards: l.slice(0, 4), actions: [{ en: 'See all results', ar: 'عرض كل النتائج', href: 'desk.html?q=' + encodeURIComponent(text) }] } : null; },
    },
    me: {
      account() {
        const u = JJ.auth.user, R = { hcp: ['a registered healthcare professional', 'ممارس صحي مسجّل'], verified: ['a verified healthcare professional', 'ممارس صحي موثَّق'], admin: ['an administrator', 'مدير النظام'] }[JJ.auth.role];
        return u ? { en: `You are signed in as ${u.first} ${u.last}, ${R[0]}. Your account holds your profile, saved items, followed areas and saved conversations.` + (JJ.auth.role === 'hcp' ? ' Some content opens only after HCP verification.' : ''), ar: `أنت مسجّل الدخول باسم ${u.first} ${u.last}، ${R[1]}. يضم حسابك ملفك ومحفوظاتك والمجالات التي تتابعها ومحادثاتك المحفوظة.` + (JJ.auth.role === 'hcp' ? ' بعض المحتوى يُفتح بعد توثيق الممارس فقط.' : ''), actions: [{ en: 'Open your account', ar: 'افتح حسابك', href: 'account.html' }].concat(JJ.auth.role === 'hcp' ? [{ en: 'HCP verification', ar: 'توثيق الممارس', href: 'account.html?tab=verification' }] : []) }
          : { en: 'You are not signed in. An account lets you save products and sessions, follow therapeutic areas, register for sessions and open content for registered healthcare professionals.', ar: 'لم تسجّل الدخول. يتيح لك الحساب حفظ المنتجات والجلسات، ومتابعة المجالات العلاجية، والتسجيل في الجلسات، وفتح المحتوى المخصّص للممارسين المسجّلين.', actions: [{ en: 'Sign in', ar: 'تسجيل الدخول', do: 'signin' }, { en: 'Create an account', ar: 'إنشاء حساب', href: 'signup.html' }] };
      },
      // the areas the doctor chose to follow: a stated preference, the only personal context JAM uses unasked
      mine() {
        if (!JJ.auth.signedIn) return A.me.account();
        const fs = E.prefs.interests.map(i => E.byId[i]).filter(Boolean);
        if (!fs.length) return { en: 'You do not follow any therapeutic area yet. Follow one from the Products page or from Preferences, and I will use it when you ask what is here for you.', ar: 'لا تتابع أي مجال علاجي بعد. تابع مجالًا من صفحته أو من «التفضيلات» وسأستخدمه عندما تسأل عمّا يخصّك.', cards: areas.slice(0, 3), actions: [{ en: 'Open preferences', ar: 'افتح التفضيلات', do: 'prefs' }] };
        const items = fs.flatMap(a => inArea(a, lives).concat(inArea(a, recs), inArea(a, news)));
        return { en: `You follow ${fs.map(a => a.title.en).join(', ')}. Here is what the portal holds for ${fs.length === 1 ? 'that area' : 'those areas'}. I use only the areas you chose, never what you opened.`, ar: `تتابع ${fs.map(a => a.title.ar).join('، ')}. هذا ما تضمه البوابة لها. أستخدم فقط المجالات التي اخترتها، لا ما فتحته.`, cards: fs.slice(0, 1).concat(items.slice(0, 3)), actions: [{ en: 'Open preferences', ar: 'افتح التفضيلات', do: 'prefs' }] };
      },
      saved() { const l = JJ.saved.list().map(i => E.byId[i]).filter(Boolean); return l.length ? { en: `You have ${l.length} saved items.`, ar: `لديك ${l.length} عناصر محفوظة.`, cards: l.slice(0, 4), actions: [{ en: 'Open your profile', ar: 'افتح ملفك', do: 'prefs' }] } : { en: 'You have not saved anything yet. Use the bookmark on any product, session or announcement and I will find it for you here.', ar: 'لم تحفظ شيئًا بعد. استخدم «حفظ» في أي منتج أو جلسة أو إعلان وسأجده لك هنا.', actions: [] }; },
      recent() { const l = Object.values(E.activity()).sort((a, b) => b.last - a.last).map(a => E.byId[a.id]).filter(e => e && e.href); return l.length ? { en: 'These are the pages you opened most recently. I only know that they were opened, not why.', ar: 'هذه الصفحات التي فتحتها مؤخرًا. أعرف فقط أنها فُتحت، لا سبب فتحها.', cards: l.slice(0, 4), actions: [{ en: 'Open your profile', ar: 'افتح ملفك', do: 'prefs' }] } : { en: 'Nothing has been recorded. Activity is either switched off or empty.', ar: 'لم يُسجَّل شيء. النشاط إما متوقف أو فارغ.', actions: [] }; },
    },
    tour: {
      page() { const st = (JJ.tours[page] || []).filter(s => s.sel !== '#crumbs'); return { en: `This page has ${st.length} main parts: ${st.map(s => s.t.en.toLowerCase()).join(', ')}. I can walk you through them.`, ar: `في هذه الصفحة ${st.length} أجزاء رئيسية: ${st.map(s => s.t.ar).join('، ')}. يمكنني أن أشرحها لك.`, actions: [{ en: 'Explain this page', ar: 'اشرح هذه الصفحة', do: 'tour' }] }; },
    },
    safe: {
      refuse(p) { return { en: 'I cannot answer that. I never answer a medical question from memory or from a product name.' + (p ? ` The page for ${p.title.en} lists its prescribing-information sections.` : '') + ' Medical Information can answer you directly.', ar: 'لا أستطيع الإجابة عن ذلك. لا أجيب أبدًا عن سؤال طبي من الذاكرة أو من اسم منتج.' + (p ? ` تعرض صفحة ${p.title.en} أقسام نشرة الوصف.` : '') + ' يمكن لقسم المعلومات الطبية أن يجيبك مباشرة.', cards: p ? [p] : [], actions: [{ en: 'Medical enquiry', ar: 'استفسار طبي', do: 'soon' }].concat(p ? [{ en: 'Open the product page', ar: 'افتح صفحة المنتج', href: p.href }] : []) }; },
    },
  };

  // ================================================================== understanding: Arabic (standard and colloquial), English, and mixed
  // Still rules, not a language model. A question is reduced to a few intents (what is asked) and a referent (about what:
  // the item named, the page the doctor is on, or the item the conversation was last about). Answers use portal data only.
  const arn = t => String(t).toLowerCase().normalize('NFC').replace(/[ً-ْٰـ]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').replace(/[^a-z0-9ء-ي]+/g, ' ').trim();
  const INTENT = {
    live: /مباشر|لايف|البث|علي الهواء|\blive\b|on air/, now: /الان|دلوقت|حاليا|الحين|هسه|\bnow\b|currently|at the moment|today|النهارده|اليوم/, up: /قادم|جاي|الجايه|قريب|المقبل|upcoming|\bnext\b|coming/,
    rec: /مسجل|تسجيل|ريكورد|record/, ses: /جلس|ندو|محاضر|ويبينار|وبينار|session|webinar|lecture|\btalks?\b/, spk: /متحدث|المحاضر|المتكلم|يقدم|بيقدم|هيقدم|مقدم|speaker|present(s|ed|ing|er)\b|speaking/,
    who: / مين | من (هو|هي|ال|يقدم|سيقدم|يتحدث) |\bwho\b/, prod: /منتج|ادويه|دواء| دوا |مستحضر|product|medicine/, news: /خبر|اخبار|مقال|اعلان|\bnews\b|article|announcement/,
    area: /قسم|مجال|تخصص|مجموعه|الفيه|section|\barea\b|\brange\b|category/, here: / (ده|دي|دا|هذا|هذه|هاذا|هاد|هاي|هيدا) |الحالي|اللي قدامي|اللي انا في|\b(this|current)\b/,
    prev: /اللي قبل|السابق|قبل كده|قبله|قبلها|previous|before (it|this)|earlier one|last one/, explain: /اشرح|وضح|فهمني|عرفني|كلمني عن|قولي عن|احكيلي|حدثني عن|explain|tell me about|describe/,
    when: /امتي|متي|موعد|الساعه كام|اي ساعه|تاريخ|\bwhen\b|what time|\bdate\b/, long: /مده|كام دقيقه|كم دقيقه|قد ايه|how long|duration/, diff: /الفرق|فرق |قارن|مقارنه|يختلف|difference|compare|differ/,
    page: /الصفحه|\bpage\b/, content: /المحتوي|\bcontent\b/, what: / ايه | ماذا | ما | اي | شنو | وش |\bwhat\b|\bwhich\b|\bshow\b|\blist\b|اعرض|ورني|وريني|هات/, count: / كام | كم |عدد|how many/, latest: /اخر|احدث|جديد|latest|newest|recent/,
  };
  const V = JJ.views, dayOf = (ts, l) => V.dmy(ts, l), timeOf = (e, l) => V.fmt(e.starts, l, { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: e.tz });
  const isSes = e => e && (e.type === 'live' || e.type === 'recorded'), areaOf = e => e && (e.type === 'topic' ? e : E.byId[e.area || E.topicsOf(e.id)[0]]);
  const onAir = e => e.type === 'live' && e.starts <= Date.now() && Date.now() < e.starts + e.minutes * 6e4;
  // one sentence of published fact about an item, in either language
  function fact(e, l) {
    const ar = l === 'ar', a = areaOf(e), an = a ? (ar ? a.title.ar : a.title.en) : '', s = isSes(e) && spkOf(e), sn = s ? (ar ? s.title.ar : s.title.en) : '';
    if (e.type === 'live') return ar ? `«${e.title.ar}» جلسة ${onAir(e) ? 'مباشرة الآن' : 'مباشرة موعدها ' + dayOf(e.starts, 'ar') + ' الساعة ' + timeOf(e, 'ar')}، مدتها ${e.minutes} دقيقة${sn ? '، يقدّمها ' + sn : ''}${an ? '، ضمن مجال ' + an : ''}.` : `“${e.title.en}” is a live session, ${onAir(e) ? 'on air now' : 'on ' + dayOf(e.starts, 'en') + ' at ' + timeOf(e, 'en')}, ${e.minutes} minutes${sn ? ', presented by ' + sn : ''}${an ? ', in ' + an : ''}.`;
    if (e.type === 'recorded') return ar ? `«${e.title.ar}» جلسة مسجّلة مدتها ${e.minutes} دقيقة، نُشرت في ${dayOf(e.published, 'ar')}${sn ? '، يقدّمها ' + sn : ''}${an ? '، ضمن مجال ' + an : ''}.` : `“${e.title.en}” is a recorded session, ${e.minutes} minutes, published ${dayOf(e.published, 'en')}${sn ? ', presented by ' + sn : ''}${an ? ', in ' + an : ''}.`;
    if (e.type === 'product') return ar ? `${e.title.en} منتج ضمن مجال ${an} في مجموعة جمجوم فارما.` : `${e.title.en} is a product in the ${an} range.`;
    if (e.type === 'news') return ar ? `«${e.title.en}» إعلان نُشر في ${dayOf(e.published, 'ar')} على jamjoompharma.com.` : `“${e.title.en}” is an announcement published on ${dayOf(e.published, 'en')} on jamjoompharma.com.`;
    if (e.type === 'topic') { const n = inArea(e, products).length; return ar ? `${e.title.ar} مجال علاجي يضم ${n} منتجًا.` : `${e.title.en} is a therapeutic area with ${n} products.`; }
    return '';
  }
  const U = {
    session(e) {
      const s = spkOf(e), g = (e.goals || []).slice(0, 3);
      return { en: fact(e, 'en') + (s ? ` ${s.title.en} is ${s.role.en}.` : '') + ` ${e.desc.en}` + (g.length ? ` Learning goals: ${g.map(x => x.en).join('; ')}.` : '') + (e.type === 'live' ? (e.registration === 'open' ? ' Registration is open.' : ' Registration opens soon.') : ''),
        ar: fact(e, 'ar') + (s ? ` ${s.title.ar}، ${s.role.ar}.` : '') + ` ${e.desc.ar}` + (g.length ? ` أهداف التعلّم: ${g.map(x => x.ar).join('؛ ')}.` : '') + (e.type === 'live' ? (e.registration === 'open' ? ' التسجيل مفتوح.' : ' يُفتح التسجيل قريبًا.') : ''),
        cards: [e], actions: [{ en: e.type === 'live' ? 'Open the session' : 'Open the recording', ar: e.type === 'live' ? 'افتح الجلسة' : 'افتح التسجيل', href: e.href }] };
    },
    speaker(e) { const s = spkOf(e); if (!s) return null; return { en: `The speaker of “${e.title.en}” is ${s.title.en}, ${s.role.en}. ${s.bio.en}`, ar: `المتحدث في «${e.title.ar}» هو ${s.title.ar}، ${s.role.ar}. ${s.bio.ar}`, cards: [e], actions: [{ en: 'Open the session', ar: 'افتح الجلسة', href: e.href }] }; },
    when(e) { return e.type === 'live' ? { en: onAir(e) ? `“${e.title.en}” is on air now and runs for ${e.minutes} minutes in total.` : `“${e.title.en}” is on ${dayOf(e.starts, 'en')} at ${timeOf(e, 'en')} (Riyadh time) and runs for ${e.minutes} minutes.`, ar: onAir(e) ? `«${e.title.ar}» مباشرة الآن ومدتها الكاملة ${e.minutes} دقيقة.` : `موعد «${e.title.ar}» ${dayOf(e.starts, 'ar')} الساعة ${timeOf(e, 'ar')} بتوقيت الرياض، ومدتها ${e.minutes} دقيقة.`, cards: [e], actions: [{ en: 'Open the session', ar: 'افتح الجلسة', href: e.href }] }
      : { en: `“${e.title.en}” is a recording of ${e.minutes} minutes, published ${dayOf(e.published, 'en')}. You can watch it at any time.`, ar: `«${e.title.ar}» تسجيل مدته ${e.minutes} دقيقة، نُشر في ${dayOf(e.published, 'ar')}. يمكنك مشاهدته في أي وقت.`, cards: [e], actions: [{ en: 'Open the recording', ar: 'افتح التسجيل', href: e.href }] }; },
    // "is there a recording of this session?" The portal does not say whether a live session will be recorded, so JAM does not either.
    recordingOf(e) {
      if (e.type === 'recorded') return { en: `Yes. “${e.title.en}” is itself a recording: ${e.minutes} minutes, published ${dayOf(e.published, 'en')}.`, ar: `نعم. «${e.title.ar}» هي نفسها تسجيل: ${e.minutes} دقيقة، نُشر في ${dayOf(e.published, 'ar')}.`, cards: [e], actions: [{ en: 'Open the recording', ar: 'افتح التسجيل', href: e.href }] };
      const a = areaOf(e), same = a ? inArea(a, recs) : [], l = same.length ? same : recs;
      return { en: `“${e.title.en}” is a live session, and the portal does not say whether a recording will follow. ` + (same.length ? `There ${same.length === 1 ? 'is one recorded session' : 'are ' + same.length + ' recorded sessions'} in the same area, ${a.title.en}.` : `These are the most recent recorded sessions in the portal.`),
        ar: `«${e.title.ar}» جلسة مباشرة، ولا تذكر البوابة إن كان سيتبعها تسجيل. ` + (same.length ? `يوجد ${same.length === 1 ? 'تسجيل واحد' : same.length === 2 ? 'تسجيلان' : same.length + ' تسجيلات'} في المجال نفسه، ${a.title.ar}.` : `هذه أحدث الجلسات المسجّلة في البوابة.`), cards: l.slice(0, 3), actions: [{ en: 'All recordings', ar: 'كل التسجيلات', href: 'sessions.html#recorded' }] };
    },
    recorded(a) { const l = a ? inArea(a, recs) : recs; if (!l.length) return null; return { en: `There ${l.length === 1 ? 'is one recorded session' : 'are ' + l.length + ' recorded sessions'}${a ? ' in ' + a.title.en : ''}. The most recent is “${l[0].title.en}”, ${l[0].minutes} minutes.`, ar: `${l.length === 1 ? 'توجد جلسة مسجّلة واحدة' : l.length === 2 ? 'توجد جلستان مسجّلتان' : 'توجد ' + l.length + ' جلسات مسجّلة'}${a ? ' في ' + a.title.ar : ''}. أحدثها «${l[0].title.ar}»، ${l[0].minutes} دقيقة.`, cards: l.slice(0, 4), actions: [{ en: 'All recordings', ar: 'كل التسجيلات', href: 'sessions.html#recorded' }] }; },
    upcoming(a) { const t = Date.now(), l = (a ? inArea(a, lives) : lives).filter(e => e.starts > t); if (!l.length) return { en: 'No upcoming session is scheduled' + (a ? ' in ' + a.title.en : '') + '.', ar: 'لا توجد جلسة قادمة مجدولة' + (a ? ' في ' + a.title.ar : '') + '.', actions: [A.nav.link(D('sessions'))] }; return { en: `${l.length === 1 ? 'One session is' : l.length + ' sessions are'} coming up${a ? ' in ' + a.title.en : ''}. The next is “${l[0].title.en}” on ${dayOf(l[0].starts, 'en')} at ${timeOf(l[0], 'en')}.`, ar: `${l.length === 1 ? 'توجد جلسة قادمة واحدة' : 'توجد ' + l.length + ' جلسات قادمة'}${a ? ' في ' + a.title.ar : ''}. أقربها «${l[0].title.ar}» في ${dayOf(l[0].starts, 'ar')} الساعة ${timeOf(l[0], 'ar')}.`, cards: l.slice(0, 4), actions: [A.nav.link(D('sessions'))] }; },
    // every session that can be opened now: on air, coming up, recorded
    available() { const t = Date.now(), on = lives.filter(onAir), up = lives.filter(e => e.starts > t); return { en: (on.length ? `“${on[0].title.en}” is live now. ` : 'No session is live right now. ') + `${up.length} more ${up.length === 1 ? 'is' : 'are'} coming up` + (up[0] ? `, the next on ${dayOf(up[0].starts, 'en')}` : '') + `, and ${recs.length} recorded sessions can be watched at any time.`, ar: (on.length ? `«${on[0].title.ar}» مباشرة الآن. ` : 'لا توجد جلسة مباشرة الآن. ') + `وهناك ${up.length} جلسات قادمة` + (up[0] ? `، أقربها في ${dayOf(up[0].starts, 'ar')}` : '') + `، و${recs.length} جلسات مسجّلة يمكن مشاهدتها في أي وقت.`, cards: [on[0], up[0], up[1], recs[0]].filter(Boolean), actions: [A.nav.link(D('sessions'))] }; },
    area(a) { const l = inArea(a, products), nm = l.slice(0, 5).map(p => p.title.en), t = Date.now(), ls = inArea(a, lives).filter(e => e.starts + e.minutes * 6e4 > t).length, rs = inArea(a, recs).length;
      return { en: `${a.title.en} holds ${l.length} products` + (nm.length ? `, among them ${nm.join(', ')}` : '') + `. The portal also has ${ls} live or upcoming and ${rs} recorded sessions for this area. Names are as published on jamjoompharma.com.`, ar: `يضم مجال ${a.title.ar} ${l.length} منتجًا` + (nm.length ? `، منها ${nm.join('، ')}` : '') + `. وفي البوابة ${ls} جلسات مباشرة أو قادمة و${rs} مسجّلة لهذا المجال. الأسماء كما نُشرت على jamjoompharma.com.`, cards: l.filter(p => p.img).slice(0, 4), actions: [{ en: 'View all ' + l.length, ar: 'عرض الكل (' + l.length + ')', href: 'products.html?area=' + a.id }], sources: [SRC] }; },
    product(p) { const a = E.byId[p.area], sib = inArea(a, products).length - 1; return { en: `${p.title.en} is a Jamjoom Pharma product in the ${a.title.en} range, listed with ${sib} other products in that area. Its page holds the published name, the pack image where one was published, the prescribing-information sections and the approved documents. I can tell you what the portal lists; for indications, dosing or safety, open the prescribing information or ask Medical Information.`, ar: `${p.title.en} منتج من جمجوم فارما ضمن مجال ${a.title.ar}، ومعه ${sib} منتجًا آخر في المجال نفسه. تضم صفحته الاسم كما نُشر، وصورة العبوة إن نُشرت، وأقسام نشرة الوصف والوثائق المعتمدة. أخبرك بما تدرجه البوابة فقط؛ أما دواعي الاستعمال والجرعات والسلامة فارجع فيها إلى نشرة الوصف أو إلى قسم المعلومات الطبية.`, cards: [p], actions: [{ en: 'Open the product page', ar: 'افتح صفحة المنتج', href: p.href }, { en: 'More in ' + a.title.en, ar: 'المزيد في ' + a.title.ar, href: 'products.html?area=' + a.id }], sources: [{ en: 'jamjoompharma.com product page', href: p.source }] }; },
    article(e) { const lead = ((e.body || []).find(b => b[0] === 'p') || [0, ''])[1], cut = lead.length > 320 ? lead.slice(0, lead.lastIndexOf(' ', 320)) + '…' : lead; return { en: fact(e, 'en') + (cut ? ` It opens: “${cut}”` : ''), ar: fact(e, 'ar') + (cut ? ` ويبدأ نصّه كما نُشر: «${cut}»` : ''), cards: [e], actions: [{ en: 'Read the article', ar: 'اقرأ المقال', href: e.href }], sources: [{ en: 'jamjoompharma.com news', href: e.source }] }; },
    describe(e) { return isSes(e) ? U.session(e) : e.type === 'product' ? U.product(e) : e.type === 'news' ? U.article(e) : e.type === 'topic' ? U.area(e) : null; },
    // two items side by side, on published facts only
    compare(a, b) { const xa = areaOf(a), xb = areaOf(b), same = xa && xb && xa.id === xb.id, k = (e, l) => JJ.kind[e.type][l === 'ar' ? 1 : 0];
      return { en: `Here is what the portal publishes about each. ${fact(a, 'en')} ${fact(b, 'en')} ` + (a.type !== b.type ? `One is a ${k(a, 'en').toLowerCase()} and the other a ${k(b, 'en').toLowerCase()}. ` : '') + (xa && xb ? (same ? `Both belong to ${xa.title.en}. ` : `They belong to different areas: ${xa.title.en} and ${xb.title.en}. `) : '') + (isSes(a) && isSes(b) && a.speaker === b.speaker ? 'Both have the same speaker. ' : '') + 'I compare published facts only, not clinical content.',
        ar: `هذا ما تنشره البوابة عن كل منهما. ${fact(a, 'ar')} ${fact(b, 'ar')} ` + (a.type !== b.type ? `الأول ${k(a, 'ar')} والثاني ${k(b, 'ar')}. ` : '') + (xa && xb ? (same ? `كلاهما ضمن ${xa.title.ar}. ` : `وهما من مجالين مختلفين: ${xa.title.ar} و${xb.title.ar}. `) : '') + (isSes(a) && isSes(b) && a.speaker === b.speaker ? 'ولهما المتحدث نفسه. ' : '') + 'أقارن الحقائق المنشورة فقط، لا المحتوى السريري.', cards: [a, b], actions: [] }; },
    page() { const st = (JJ.explain && JJ.explain(page)) || JJ.tours[page] || [], ts = st.filter(s => s.sel !== '#crumbs').slice(0, 6); return { en: (here ? fact(here, 'en') + ' ' : hereArea ? fact(hereArea, 'en') + ' ' : '') + `This page has ${ts.length} parts: ${ts.map(s => s.t.en).join('; ')}. I can explain each one in turn.`, ar: (here ? fact(here, 'ar') + ' ' : hereArea ? fact(hereArea, 'ar') + ' ' : '') + `في هذه الصفحة ${ts.length} أجزاء: ${ts.map(s => s.t.ar).join('؛ ')}. يمكنني شرح كل جزء بالترتيب.`, cards: here ? [here] : [], actions: [{ en: 'Explain this page', ar: 'اشرح هذه الصفحة', do: 'tour' }] }; },
    need(kind) { const K = { ses: ['Tell me which session you mean, or open one, and I will answer about it. No session is in view on this page or earlier in this conversation.', 'قل لي أي جلسة تقصد، أو افتح جلسة، وسأجيبك عنها. لا توجد جلسة محدَّدة في هذه الصفحة أو في ما سبق من المحادثة.', D('sessions')], prod: ['Tell me which product you mean, or open one, and I will tell you what the portal lists for it. No product is in view on this page or earlier in this conversation.', 'قل لي أي منتج تقصد، أو افتح منتجًا، وسأخبرك بما تدرجه البوابة عنه. لا يوجد منتج محدَّد في هذه الصفحة أو في ما سبق من المحادثة.', D('products')], news: ['Tell me which article you mean, or open one, and I will tell you what it says. No article is in view on this page or earlier in this conversation.', 'قل لي أي مقال تقصد، أو افتح مقالًا، وسأخبرك بما جاء فيه. لا يوجد مقال محدَّد في هذه الصفحة أو في ما سبق من المحادثة.', D('newsroom')], any: ['Tell me what you mean: name a product, a session or an article, or open one, and I will answer about it.', 'قل لي ماذا تقصد: اذكر منتجًا أو جلسة أو مقالًا، أو افتح أحدها، وسأجيبك عنه.', D('products')] }[kind]; return { en: K[0], ar: K[1], actions: [A.nav.link(K[2])] }; },
  };
  // Returns a reply part, or null to let the older rules try. `named` says the text names a product or an area itself.
  function understand(text, named, area) {
    const an = ' ' + arn(text) + ' ', I = {}; Object.keys(INTENT).forEach(k => { I[k] = INTENT[k].test(an); });
    const last = E.byId[ctx.last], prev = E.byId[ctx.prev], cur = ok => (here && ok(here) ? here : last && ok(last) ? last : null);
    const curSes = cur(isSes), curProd = cur(e => e.type === 'product'), curNews = cur(e => e.type === 'news'), curArea = hereArea || E.byId[ctx.area] || null, curAny = here || hereArea || last || null;
    I.the = / (الجلسه|للجلسه|المنتج|للمنتج|المقال|الخبر|المحتوي|القسم|المجال) /.test(an);        // "the session", with no name: the one in view
    // the difference between this and the one before
    if (I.diff && !named) { const a = curAny, b = prev && (!a || prev.id !== a.id) ? prev : (ctx.list || []).map(i => E.byId[i]).find(e => e && (!a || e.id !== a.id)); return a && b ? U.compare(a, b) : { en: 'I can compare two items once both have come up: open or ask about one, then the other, and ask me for the difference. I compare published facts only (type, area, speaker, date, length).', ar: 'أستطيع المقارنة بين عنصرين بعد أن يظهرا في المحادثة: افتح أحدهما أو اسأل عنه ثم الآخر، ثم اطلب الفرق. أقارن الحقائق المنشورة فقط (النوع، المجال، المتحدث، التاريخ، المدة).', actions: [] }; }
    // who presents it
    if (I.spk && (I.who || I.here || I.the) && !named) { if (curSes) return U.speaker(curSes); const on = lives.find(onAir); if (on && (I.live || I.now)) return U.speaker(on); return U.need('ses'); }
    // when is it, how long is it
    if ((I.when || I.long) && (I.ses || I.here || I.the) && !I.news && !named) { if (curSes) return U.when(curSes); if (I.here || I.the) return U.need('ses'); }
    // recordings
    if (I.rec && !I.spk) { if ((I.here || I.the) && curSes && !area) return U.recordingOf(curSes); const r = U.recorded(area || (I.here && curArea) || null) || (area ? null : U.recorded(null)); if (r && (area || !named)) return r; }
    // live now, upcoming, everything available
    if (I.live && !I.up && (I.now || I.what || !I.ses)) return A.ses.now();
    if (I.up && (I.ses || I.live || I.what)) return U.upcoming(area || (I.here && I.area && curArea) || null);
    if (I.ses && !I.spk && !named && (I.now || /متاح|موجود|available/.test(an)) && !I.explain) return U.available();
    // products of the section in view
    if (I.prod && (I.area || I.page) && (I.here || I.the) && !named) return curArea ? U.area(curArea) : A.prod.total();
    if (I.prod && (I.what || I.count) && I.here && !named && !I.explain && hereArea && !curProd) return U.area(hereArea);
    // "explain this product", "tell me about this session", "what is this article about"
    if ((I.explain || (I.what && (I.here || I.the))) && !I.page && !named) {
      const want = I.prod ? ['prod', curProd] : I.ses ? ['ses', curSes] : I.news ? ['news', curNews] : I.area ? ['area', curArea] : (I.content || I.here) ? ['any', curAny] : null;
      if (want) return want[1] ? U.describe(want[1]) : want[0] === 'area' ? A.prod.total() : U.need(want[0]);
    }
    if (I.news && (I.here || I.the) && curNews && !I.latest) return U.article(curNews);
    // the page itself
    if (I.page && (I.what || I.here) && !I.explain) return U.page();
    return null;
  }
  const MED = /\b(dos(e|age|ing)|indicat|side.?effects?|adverse|contraindic|treat|used? for|safe|pregnan|interact|mechanism|efficac|effective|prescrib|symptom|cure|how (much|often|many times|long)|should i (take|give|use)|patients? (with|who))|جرع|دواعي|أعراض|اعراض|آثار جانبية|اثار جانبية|علاج|يعالج|موانع|حمل|تداخل|آمن|امن|يستخدم ل/i;
  const GO = /^\s*(please\s+)?(open|go to|take me|navigate|visit|bring up)\b|افتح|اذهب|خذني|انتقل/i;

  // ================================================================== orchestrator: decide, delegate, combine, act
  let ctx = Object.assign({ last: here ? here.id : '', area: '', list: [] }, sget('jjCtx', {}));
  const areaNow = () => { const a = E.byId[new URLSearchParams(location.search).get('area')]; return a && a.type === 'topic' ? a : null; };
  let hereArea = areaNow();                                        // Products filtered to one area: a page of its own for JAM
  const subj = () => here || hereArea || null;                     // what this page is about: an item, or a therapeutic area
  if (here && ctx.last && ctx.last !== here.id) ctx.prev = ctx.last;
  if (hereArea) ctx.area = hereArea.id;
  if (here) { ctx.last = here.id; ctx.area = here.type === 'topic' ? here.id : (here.area || E.topicsOf(here.id)[0] || ctx.area); }
  function orchestrate(text) {
    const n = ' ' + JJ.norm(text) + ' ', has = re => re.test(text) || re.test(n), go = GO.test(text), by = [], r = { en: '', ar: '', cards: [], actions: [], sources: [] };
    const add = (id, part) => { if (!part) return; if (!by.includes(id)) by.push(id); r.en += (r.en ? ' ' : '') + part.en; r.ar += (r.ar ? ' ' : '') + part.ar; part.cards && part.cards.forEach(c => { if (!r.cards.includes(c) && r.cards.length < 4) r.cards.push(c); }); r.actions.push(...(part.actions || [])); r.sources.push(...(part.sources || [])); if (part.do) r.do = part.do; };
    const FOCUS = { product: '#pdTop', live: '#evHead', recorded: '#player', topic: '#pHead', news: '#newsSheet' };
    const done = () => { r.by = by; if (here && !r.go && !r.do && (r.cards.includes(here) || by.includes('safe'))) r.focus = by.includes('safe') && here.type === 'product' ? '#pdInfo' : FOCUS[here.type]; r.actions = r.actions.filter((a, i, l) => l.findIndex(b => b.en === a.en) === i).slice(0, 4); r.sources = r.sources.filter((a, i, l) => l.findIndex(b => b.href === a.href) === i).slice(0, 2); if (r.cards[0]) { if (r.cards[0].id !== ctx.last) ctx.prev = ctx.last; ctx.last = r.cards[0].id; ctx.list = r.cards.map(c => c.id); } sset('jjCtx', ctx); return r; };
    const open = (e, label) => { by.push('nav'); r.go = e.href || e; r.en += (r.en ? ' ' : '') + 'I found ' + label[0] + '.'; r.ar += (r.ar ? ' ' : '') + 'وجدت ' + label[1] + '.'; };
    const an = ' ' + arn(text) + ' ';
    let ps = findProducts(n), area = findArea(n);
    const ref = (/\b(it|its|that one|this one|this product|the first( one)?|that product|same range|this range|that range)\b|هذا المنتج|افتحه|نفس المجموعة/i.test(text) || / (المنتج|الجلسه|المقال|الخبر) (ده|دي|دا|هذا|هذه) |افتحها|افتحه/.test(an)) && ((here && /\bthis\b| (ده|دي|دا|هذا|هذه) /.test(' ' + text.toLowerCase() + an) ? here : null) || E.byId[ctx.last]);

    // guided tours and the welcome
    if (has(/portal journey|replay the journey|جولة البوابة/i)) { add('tour', { en: 'Starting the portal journey from the home page.', ar: 'أبدأ جولة البوابة من الصفحة الرئيسية.', do: 'journey' }); return done(); }
    if (has(/welcome|introduc|\bintro\b|ترحيب|مقدمة/i)) { add('tour', { en: 'Replaying my welcome.', ar: 'أعيد ترحيبي.', do: 'welcome' }); return done(); }
    const named = !!(ps.length || area), aboutItem = !/الصفحه|\bpage\b|جوله|\btour\b/.test(an) && /منتج|دوا|جلس|ندو|تسجيل|مقال|خبر|المحتوي|قسم|مجال| (ده|دي|دا|هذا|هذه) |product|session|recording|article|content|\bthis\b/.test(an);
    if (!aboutItem && !named && has(/explain (this|the) page|tour|walk me|guide me|اشرح|جولة/i)) { add('tour', { en: 'Starting the tour of this page. Use Next and Back, or Exit at any time.', ar: 'أبدأ جولة هذه الصفحة. استخدم «التالي» و«السابق» أو «خروج» في أي وقت.', do: 'tour' }); return done(); }
    if (has(/what is this page|where am i|what can i do here|this page|ما هذه الصفحة|أين أنا|هذه الصفحة/i) || /الصفحه (ده|دي|هذه|هاي)|انا فين|وين انا|اين انا/.test(an)) { add('tour', U.page()); return done(); }
    // the medical boundary comes before anything that could look like an answer
    if (MED.test(text.replace(/unit[\s-]?dose/gi, ' ')) || MED.test(n.replace(/ unit dose /g, ' '))) { const p = ps[0] || (ref && ref.type === 'product' ? ref : here && here.type === 'product' ? here : null); add('safe', A.safe.refuse(p)); if (p) by.push('prod'); return done(); }
    // your profile
    if (has(/\b(sign ?in|log ?in|sign ?up|register|my account|my profile|who am i|verif)|حسابي|تسجيل الدخول|توثيق/i)) { add('me', A.me.account()); return done(); }
    if (has(/\b(for me|my areas?|i follow|following)\b/i) || / (لي|ليا|يخصني|يهمني|اتابع|بتابع|اتابعها) /.test(an)) { add('me', A.me.mine()); return done(); }
    if (!JJ.auth.signedIn && (has(/\b(saved|bookmarks?|my list|recent|history)\b|محفوظ|حفظت|مؤخر/i) || / (سجلي|السجل) /.test(an))) { add('me', A.me.account()); return done(); }
    if (has(/\b(saved|bookmarks?|my list)\b|محفوظ|حفظت/i)) { add('me', A.me.saved()); return done(); }
    if (has(/recent|history|did i (open|view|see)|مؤخر/i) || / (سجلي|السجل) /.test(an)) { add('me', A.me.recent()); return done(); }
    // Arabic and English questions about what is in view or was just discussed
    { const u = understand(text, named, ps.length ? null : area); if (u) { add(/جلس|session|live|record|مباشر|تسجيل|متحدث|speaker/i.test(an) ? 'ses' : 'prod', u); return done(); } }
    // something referred to earlier in the conversation, or the page the doctor is on
    if (ref && !ps.length) {
      const a = E.byId[ref.area || E.topicsOf(ref.id)[0]];
      if (/range|else|other|similar|المجموعة|أخرى/i.test(text) && a) { const l = inArea(a, products).filter(p => p.id !== ref.id); add('prod', { en: `${a.title.en} holds ${l.length} other products.`, ar: `تضم ${a.title.ar} ${l.length} منتجًا آخر.`, cards: l.filter(p => p.img).slice(0, 4), actions: [{ en: 'View all in this range', ar: 'عرض كل منتجات المجموعة', href: 'products.html?area=' + a.id }], sources: [SRC] }); return done(); }
      if (go && ref.href) { open(ref, [E.name(ref.id, 'en'), E.name(ref.id, 'ar')]); return done(); }
      if (ref.type === 'product') ps = [ref];
    }
    // products
    if (ps.length === 1) { add('prod', A.prod.one(ps[0])); ctx.area = ps[0].area; if (go) { r.en = ''; r.ar = ''; open(ps[0], [ps[0].title.en, ps[0].title.en]); } return done(); }
    if (ps.length > 1) { const w = JJ.norm(ps[0].title.en).split(' ')[0]; add('prod', A.prod.many(ps, w)); return done(); }
    // a session, found by its subject or its speaker
    if (has(/\b(sessions?|webinars?|recordings?|talks?|lectures?|speakers?|dr|prof)\b|جلس|ندو|تسجيل|محاضر|متحدث/i) && !/live now|on air|right now|مباشر الآن/i.test(text)) { const l = JJ.search(text.replace(/\b(sessions?|webinars?|recordings?|recorded|live|upcoming|talks?|lectures?|about|on|by|with|speakers?|any|is|are|there|now)\b|جلسات|جلسة|ندوة|ندوات|تسجيل|تسجيلات|الجلسات|الجلسة|مسجلة|مسجّلة|فيه|في|عن|هل|إيه|ايه|ما هي|ما|أي|اي|عندكم|عايز|أريد|اريد|الـ|[؟?]/gi, ' '), ['live', 'recorded']); if (l.length) { add('ses', A.ses.found(l)); return done(); } }
    // a therapeutic area: several agents each report what they hold for it, and the reply joins them
    if (area) {
      ctx.area = area.id;
      if (go) { open(area, [area.title.en, area.title.ar]); return done(); }
      add('prod', A.prod.about(area)); add('ses', A.ses.about(area)); add('res', A.res.about(area));
      r.actions.unshift({ en: 'Open ' + area.title.en, ar: 'افتح ' + area.title.ar, href: area.href }); r.sources.unshift(SRC);
      return done();
    }
    if (has(/how many|number of|count|كم عدد|كم منتج/i)) { add('prod', A.prod.total()); return done(); }
    // a section of the portal
    const d = A.nav.dest(n);
    if (d) {
      if (go || d[0] === 'home.html' || d[0] === 'desk.html') { open(d[0], [d[1], d[2]]); return done(); }
      if (d[0] === 'sessions.html') add('ses', /live now|on air|right now|مباشر|الآن|الان|دلوقت|حاليا/i.test(text + an) ? A.ses.now() : A.ses.about(null));
      else if (d[0] === 'newsroom.html') add('res', A.res.news(n));
      else if (d[0] === 'products.html') add('prod', A.prod.total());
      by.push('nav'); r.actions.push(A.nav.link(d)); return done();
    }
    if (has(/^\s*(hi|hello|hey|salam|good (morning|evening))\b|مرحبا|السلام|أهلا|اهلا|help|what can you do|ماذا تستطيع|مساعدة/i)) {
      r.en = 'I am JAM, your guide to this portal. I stay beside every page. Use Ask to find a product, a therapeutic area, a session, a speaker or an announcement, or to open a page. Use Explain this page for a guided walkthrough. In this demo I match requests by rules against the portal’s own content; no AI model is connected yet.';
      r.ar = 'أنا جام، مرشدك في هذه البوابة. أبقى إلى جانب كل صفحة. استخدم «اسأل» للعثور على منتج أو مجال علاجي أو جلسة أو متحدث أو إعلان، أو لفتح صفحة. واستخدم «اشرح هذه الصفحة» لجولة إرشادية. في هذا العرض أطابق الطلبات بقواعد مع محتوى البوابة نفسه، ولا يوجد نموذج ذكاء اصطناعي موصول بعد.';
      r.actions = [{ en: 'Explain this page', ar: 'اشرح هذه الصفحة', do: 'tour' }]; return done();
    }
    // last resort: a plain search across everything
    const any = A.res.any(text);
    if (any) { add('res', any); return done(); }
    r.en = 'I could not find that in the portal. I can look up products, therapeutic areas, sessions, speakers and news, open any section, or explain this page.';
    r.ar = 'لم أجد ذلك في البوابة. يمكنني البحث في المنتجات والمجالات العلاجية والجلسات والمتحدثين والأخبار، وفتح أي قسم، أو شرح هذه الصفحة.';
    r.actions = [A.nav.link(DEST[1]), A.nav.link(DEST[2]), { en: 'Explain this page', ar: 'اشرح هذه الصفحة', do: 'tour' }]; return done();
  }

  // ================================================================== conversation: the panel
  const X = '<path d="M6 6l12 12M18 6L6 18"/>', MIC = '<rect x="9" y="3.5" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/>', VOL = '<path d="M4 9.5v5h3.5L12 18V6L7.5 9.5z"/><path class="wave" d="M15.5 9a4.5 4.5 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>', SEND = '<path d="M5 12h13M12 6l6 6-6 6"/>';
  const svg = (d, cls) => `<svg class="ic${cls ? ' ' + cls : ''}" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  const CHAT = '<path d="M5 5h14a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-7l-4.5 3.5V16H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z"/>', TOUR = '<circle cx="12" cy="12" r="8.5"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>', PLAY = '<path d="M8 5.5v13l10.5-6.5z"/>', LEFT = '<path d="M15 6l-6 6 6 6"/>', RIGHT = '<path d="M9 6l6 6-6 6"/>';
  // JAM is docked beside the page on a desktop (the page narrows to make room) and is a sheet opened from the launcher on smaller screens.
  const DOCK = matchMedia('(min-width: 1280px)'), NODOCK = ['signin', 'signup', 'verify', 'reset'];
  const docked = () => DOCK.matches && !NODOCK.includes(page);
  panel.innerHTML = `<header class="jp-h">
      <span class="jp-figslot" id="jpFigSlot"></span>
      <div class="jp-id"><b>JAM</b>${T('span', 'Your portal guide', 'مرشدك في البوابة')}<span class="jp-state" id="jpState" role="status" data-ar="جاهز">Ready</span></div>
      <button type="button" class="jp-ib" id="jpVoice" aria-pressed="${prefs.voice}" aria-label="Spoken replies" data-ar-label="الردود الصوتية" title="Spoken replies">${svg(VOL)}</button>
      <button type="button" class="jp-ib" id="jpClose" aria-label="Close JAM" data-ar-label="إغلاق جام">${svg(X)}</button>
    </header>
    <div class="jp-tabs" id="jpTabs" role="tablist" aria-label="JAM" data-ar-label="جام">
      <button type="button" role="tab" id="jpTabAsk" data-tab="ask" aria-selected="true" aria-controls="jpAsk">${svg(CHAT)}${T('span', 'Ask', 'اسأل')}</button>
      <button type="button" role="tab" id="jpTabEx" data-tab="explain" aria-selected="false" aria-controls="jpEx" tabindex="-1">${svg(TOUR)}${T('span', 'Explain this page', 'اشرح هذه الصفحة')}</button>
    </div>
    <div class="jp-view" id="jpAsk" role="tabpanel" aria-labelledby="jpTabAsk">
      <div class="jp-con" id="jpCon" hidden></div>
      <div class="jp-log" id="jpLog" role="log" aria-live="polite" tabindex="0" aria-label="Conversation" data-ar-label="المحادثة"></div>
      <div class="jp-play" id="jpPlay" hidden>
        <button type="button" data-jp="pause">${T('span', 'Pause', 'إيقاف مؤقت', 'when-on')}${T('span', 'Continue', 'متابعة', 'when-off')}</button>
        <button type="button" data-jp="replay">${T('span', 'Replay', 'إعادة')}</button><button type="button" data-jp="stop">${T('span', 'Stop', 'إيقاف')}</button></div>
      <div class="jp-sugw" id="jpSugW"><button type="button" class="jp-sa is-prev" tabindex="-1" hidden aria-label="Earlier suggestions" data-ar-label="اقتراحات سابقة">${svg(LEFT, 'flip')}</button>
        <div class="jp-sug" id="jpSug" role="group" aria-label="Suggested questions" data-ar-label="أسئلة مقترحة"></div>
        <button type="button" class="jp-sa is-next" tabindex="-1" hidden aria-label="More suggestions" data-ar-label="اقتراحات أخرى">${svg(RIGHT, 'flip')}</button></div>
    </div>
    <div class="jp-view jp-ex" id="jpEx" role="tabpanel" aria-labelledby="jpTabEx" hidden><div class="jp-ex-intro" id="jpExIntro"></div><div class="jp-ex-slot" id="jpExSlot"></div><div class="jp-exqa" id="jpExQa" role="log" aria-live="polite" aria-label="Questions during this explanation" data-ar-label="أسئلة أثناء هذا الشرح"></div></div>
    <div class="jp-cont" id="jpCont" hidden><span class="jp-cont-t" id="jpContT"></span><button type="button" class="act primary" id="jpContGo">${svg(PLAY)}${T('span', 'Continue', 'متابعة الشرح')}</button><button type="button" class="act" id="jpContX">${T('span', 'Exit', 'خروج')}</button></div>
    <form class="jp-form" id="jpForm"><button type="button" class="jp-mic" id="jpMic" aria-pressed="false" aria-label="Speak to JAM" data-ar-label="تحدّث إلى جام">${svg(MIC)}</button>
      <label class="vh" for="jpIn" data-ar="اكتب إلى جام">Type to JAM</label><input class="field" id="jpIn" type="text" placeholder="Ask, or say where you want to go" data-ar-placeholder="اسأل، أو قل إلى أين تريد الذهاب" autocomplete="off" enterkeyhint="send">
      <button type="submit" class="jp-send" aria-label="Send" data-ar-label="إرسال">${svg(SEND, 'flip')}</button></form>`;
  const log = $('#jpLog'), input = $('#jpIn'), play = $('#jpPlay'), sug = $('#jpSug'), mic = $('#jpMic'), exQa = $('#jpExQa');
  UI.loc(panel);
  let chat = sget('jjChat', { msgs: [], open: false });
  const persist = () => sset('jjChat', { msgs: chat.msgs.slice(-40), open: chat.open, id: chat.id });
  document.addEventListener('jj:tab', () => { if (chat.id) { delete chat.id; persist(); } });
  { let ch = false;                                           // the page was left while a question was still with JAM: say so under it, so no question stays open for ever
    for (let k = chat.msgs.length - 1; k >= 0; k--) { const m = chat.msgs[k], nx = chat.msgs[k + 1]; if (m.who === 'me' && (!nx || nx.who === 'me')) { chat.msgs.splice(k + 1, 0, Object.assign({ who: 'jam', sys: 1, en: 'I did not get to answer this before the page was left. Ask it again and I will.', ar: 'لم أتمكن من الإجابة عن هذا قبل مغادرة الصفحة. اسأله مرة أخرى وسأجيب.' }, m.ex ? { ex: m.ex } : {})); ch = true; } }
    if (ch) persist(); }      // this tab turned out to be a copy of another (account.js): its conversation is saved as its own
  function ctrl() { play.hidden = !talk; const b = $('[data-jp="pause"]', play); b.classList.toggle('is-paused', !!(talk && talk.paused)); }
  const thumb = e => e.type === 'product' ? (e.img ? 'img/products/' + e.img : e.art || '') : e.type === 'news' ? (e.img ? 'img/news/' + e.img : '') : e.img || '';
  const cardHtml = e => { const s = spkOf(e); return `<a class="jp-card" href="${e.href}"><span class="jp-th${e.type === 'product' ? '' : ' is-photo'}">${thumb(e) ? `<img src="${thumb(e)}" alt="" loading="lazy">` : ic(e.type)}</span><span class="jp-ct"><b dir="auto" data-ar="${esc(e.title.ar)}">${esc(e.title.en)}</b>${T('i', JJ.kind[e.type][0] + (s ? ' · ' + s.title.en : '') + (JJ.auth.can(e.access) ? '' : e.access === 'verified' ? ' · verified HCPs only' : ' · sign in to open'), JJ.kind[e.type][1] + (s ? ' · ' + s.title.ar : '') + (JJ.auth.can(e.access) ? '' : e.access === 'verified' ? ' · للممارسين الموثَّقين فقط' : ' · سجّل الدخول للفتح'))}</span></a>`; };
  // ---- JAM Connect: what the catalogue links to this page, with the reason for each. One list (engine.js), drawn the same way
  // in the strip above the conversation and in a reply, so the two can never disagree.
  const CON_NOTE = { en: 'For finding content only. A shared therapeutic area does not mean one item discusses another.', ar: 'لاكتشاف المحتوى فقط. اشتراك عنصرين في مجال علاجي لا يعني أن أحدهما يتناول الآخر.' };
  const conItem = c => { const x = c.entity, k = x.type === 'topic' ? ['Therapeutic area', 'مجال علاجي'] : JJ.kind[x.type], tags = E.connectTags(c);
    return `<a class="jp-con-i${c.unconfirmed ? ' is-unc' : ''}" href="${x.href}" data-con-id="${x.id}"><span class="jp-con-k">${T('span', k[0], k[1])}${tags.map(t => T('i', t.en, t.ar)).join('')}</span><b dir="auto" data-ar="${esc(x.title.ar)}">${esc(x.title.en)}</b>${T('span', E.connectReason(c, 'en'), E.connectReason(c, 'ar'), 'jp-con-r')}</a>`; };
  // Confirmed links first. Area tags that were only read from a headline sit under their own heading, never mixed in.
  const conMore = c => { const rest = c.items.length - c.top.length, unc = c.items.filter(i => i.unconfirmed && !c.top.includes(i)).length, ok = rest - unc;
    const en = ok && unc ? `Show ${ok} more, and ${unc} unconfirmed` : unc ? `Show ${unc} unconfirmed` : `Show ${ok} more`, ar = ok && unc ? `عرض ${ok} أخرى، و${unc} غير مؤكَّدة` : unc ? `عرض ${unc} غير مؤكَّدة` : `عرض ${ok} أخرى`;
    return `<button type="button" class="jp-con-more" data-con-all="${c.id}">${T('span', en, ar)}</button>`; };
  // a therapeutic area: its real counts first. Products are counted here and listed on the page.
  const conOv = c => { const o = c.overview; return `<p class="jp-con-ov"><a href="products.html?area=${c.id}#pgrid"><b>${o.products}</b>${T('span', 'Products', 'منتجات')}</a><span><b>${o.live}</b>${T('span', 'Live and upcoming', 'مباشرة وقادمة')}</span><span><b>${o.recorded}</b>${T('span', 'Recordings', 'تسجيلات')}</span><span><b>${o.news}</b>${T('span', o.newsUnconfirmed ? 'News, tag not confirmed' : 'News', o.newsUnconfirmed ? 'أخبار، وسمها غير مؤكَّد' : 'أخبار')}</span></p>`; };
  const conList = (c, all) => { const l = all ? c.items : c.top, ok = l.filter(i => !i.unconfirmed), unc = l.filter(i => i.unconfirmed), sb = subj(), other = !sb || sb.id !== c.id;
    return `<div class="jp-con-l">${other ? `<p class="jp-con-of">${T('span', 'Connections of another page:', 'ارتباطات صفحة أخرى:')} <a href="${c.entity.href}" dir="auto" data-ar="${esc(c.entity.title.ar)}">${esc(c.entity.title.en)}</a></p>` : ''}${c.area ? conOv(c) : ''}${c.area && !c.items.length ? T('p', 'The catalogue files no session or news item under this area.', 'لا يدرج الفهرس جلسة أو خبرًا ضمن هذا المجال.', 'jp-con-n') : ''}${ok.map(conItem).join('')}${unc.length ? T('p', 'Not confirmed: area tags read from headlines', 'غير مؤكَّدة: وسوم مجال مأخوذة من العناوين', 'jp-con-h') + unc.map(conItem).join('') : ''}${!all && c.items.length > c.top.length ? conMore(c) : ''}${c.items.some(i => i.kind === 'area' || i.kind === 'topic') ? T('p', CON_NOTE.en, CON_NOTE.ar, 'jp-con-n') : ''}</div>`; };
  const CONNECT_Q = /\b(connected|related|linked|connections?)\s+(to|with|for|on)\s+(this|the)\s+(page|product|session|recording|webinar|article|news|item)\b|^\s*(show( me)?|what are|list)?\s*(the|my)?\s*connections\s*[?.!]*\s*$|\bwhat('?s| is| are)? (connected|related|linked)( to| with)? (this|here|it)\b|\bconnections? (here|for this|of this|on this)\b|\bwhat else is (connected|related)\b|(مرتبط|المرتبط|متصل|المتصل|ذات صلة|ذو صلة|ذي صلة)[^؟?]*(الصفحة|هذا المنتج|هذه الجلسة|هذا التسجيل|هذا الخبر|هنا)|ما (هي )?(ال)?(روابط|ارتباطات)/i;
  function connectReply() {
    const sb = subj(), c = sb ? E.connections(sb.id) : null, m = { who: 'jam', via: 'connect' };
    if (!c || !c.supported) return Object.assign(m, { en: 'I show connections on a product, session, recording, news or therapeutic-area page. Open one and ask me again.', ar: 'أعرض الارتباطات في صفحة منتج أو جلسة أو تسجيل أو خبر أو مجال علاجي. افتح إحداها واسألني مرة أخرى.' });
    if (c.area) return areaReply(c, m);
    if (!c.items.length) return Object.assign(m, { en: 'I have no reliable connection for this page. The catalogue does not link it to a therapeutic area, a speaker or another item, and I will not guess.', ar: 'ليس لدي ارتباط موثوق لهذه الصفحة. الفهرس لا يربطها بمجال علاجي أو متحدث أو عنصر آخر، ولن أخمّن.' });
    // the reply names the first items, so it means something when it is only heard; the list under it carries the links and the reasons
    const n = c.items.length, more = n > c.top.length, names = l => { const a = c.top.map(i => '“' + i.entity.title[l] + '”'); return a.length < 2 ? a.join('') : l === 'ar' ? a.slice(0, -1).join('، ') + ' و' + a[a.length - 1] : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; };
    const area = c.top.some(i => i.kind === 'area' || i.kind === 'topic'), unc = c.top.some(i => i.unconfirmed);
    return Object.assign(m, { con: c.id,
      en: (n === 1 ? 'This page has 1 connection in the portal: ' : `This page has ${n} connections in the portal. ${more ? 'The first ' + c.top.length + ' are ' : 'They are '}`) + names('en') + '.' + (unc ? ' Their area tags are not confirmed.' : '') + (area ? ' A shared therapeutic area is for finding content only.' : '') + ' Each is listed below with its reason.',
      ar: (n === 1 ? 'لهذه الصفحة ارتباط واحد في البوابة: ' : n === 2 ? 'لهذه الصفحة ارتباطان في البوابة، هما ' : `لهذه الصفحة ${n} ارتباطات في البوابة. ${more ? 'أولها ' : 'هي '}`) + names('ar') + '.' + (unc ? ' وسوم مجالها غير مؤكَّدة.' : '') + (area ? ' الاشتراك في مجال علاجي لاكتشاف المحتوى فقط.' : '') + ' كل منها مذكور أدناه مع سببه.' });
  }
  // ================================================================== Therapeutic Area Intelligence
  // On a therapeutic-area page JAM answers from the area's own catalogue data: the same list and counts the strip and the page show
  // (engine.js). Items share the area and nothing more: a session or a news item is never said to be about a product.
  const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);
  function areaReply(c, m) {
    const a = c.entity, o = c.overview;
    return Object.assign(m, { con: c.id,
      en: `In ${a.title.en} the catalogue lists ${plural(o.products, 'product', 'products')}, ${plural(o.live, 'live or upcoming session', 'live or upcoming sessions')}, ${plural(o.recorded, 'recording', 'recordings')} and ${plural(o.news, 'news item', 'news items')}.` + (o.newsUnconfirmed ? ' The area tag on the news was read from the headline and is not confirmed.' : '') + (o.demo ? ' The sessions are demo content.' : '') + ' These items share the area only: no session or news item is linked to a particular product.' + (c.items.length ? ' They are listed below.' : ''),
      ar: `في مجال ${a.title.ar} يدرج الفهرس: المنتجات ${o.products}، الجلسات المباشرة أو القادمة ${o.live}، التسجيلات ${o.recorded}، الأخبار ${o.news}.` + (o.newsUnconfirmed ? ' وسم المجال في الأخبار مأخوذ من العنوان وغير مؤكَّد.' : '') + (o.demo ? ' الجلسات محتوى تجريبي.' : '') + ' هذه العناصر يجمعها المجال فقط: لا ترتبط جلسة أو خبر بمنتج بعينه.' + (c.items.length ? ' وهي مذكورة أدناه.' : ''),
      actions: [{ en: 'View the ' + o.products + ' products', ar: 'عرض المنتجات (' + o.products + ')', href: 'products.html?area=' + a.id + '#pgrid' }] });
  }
  const AREA_Q = /\bwhat\b.*\b(content|available)\b|\bwhat('?s| is| do you have)\b.*\b(in|for|under) this (area|section|range)\b|\b(content|everything) (in|for|of) this (area|section|range)\b|المحتوى المتاح|محتوى هذا (المجال|القسم)|ماذا يوجد في هذا (المجال|القسم)|ما المتاح/i;
  const AREA_SES = /\b(latest|newest|recent|upcoming|next)\b.*\b(sessions?|webinars?|recordings?)\b|\b(sessions?|webinars?|recordings?)\b.*\bthis (area|section|range)\b|(أحدث|احدث|آخر|اخر)\s+(ال)?(جلسات|تسجيلات|ندوات)|(جلسات|تسجيلات|ندوات) هذا (المجال|القسم)/i;
  const AREA_PROD = /\b(what|which|list|show)\b.*\bproducts?\b|\bproducts? (in|of|for|under) this (area|section|range)\b|ما (هي )?المنتجات|منتجات هذا (المجال|القسم)/i;
  function areaAnswer(text) {
    const a = hereArea, n = ' ' + JJ.norm(text) + ' ', m = { who: 'jam', via: 'area' };
    if (!a || findProducts(n).length || /\b(all|every|total|portal|jamjoom)\b/i.test(text)) return null;
    const other = findArea(n); if (other && other.id !== a.id) return null;                    // a question about another area is not this page's to answer
    const c = E.connections(a.id);
    if (AREA_SES.test(text)) {
      const of = t => c.items.filter(i => i.entity.type === t && !i.unconfirmed).map(i => i.entity), ls = of('live'), rs = of('recorded'), all = ls.concat(rs);
      if (!all.length) return Object.assign(m, { en: `The catalogue files no session under ${a.title.en}. The Sessions page lists every session in the portal.`, ar: `لا يدرج الفهرس جلسة ضمن ${a.title.ar}. تعرض صفحة الجلسات كل جلسات البوابة.`, actions: [A.nav.link(D('sessions'))] });
      const demo = all.some(e => e.demo);
      return Object.assign(m, { cards: all.slice(0, 4).map(e => e.id),
        en: `Under ${a.title.en}: ` + (ls[0] ? (onAir(ls[0]) ? `“${ls[0].title.en}” is live now` : `the next live session is “${ls[0].title.en}” on ${dayOf(ls[0].starts, 'en')} at ${timeOf(ls[0], 'en')}`) : 'no live or upcoming session') + (rs[0] ? `; the newest recording is “${rs[0].title.en}”, published ${dayOf(rs[0].published, 'en')}` : '; no recording') + '.' + (demo ? ' These sessions are demo content.' : '') + ' They are filed under the area; none is linked to a particular product.',
        ar: `ضمن ${a.title.ar}: ` + (ls[0] ? (onAir(ls[0]) ? `«${ls[0].title.ar}» مباشرة الآن` : `الجلسة المباشرة القادمة «${ls[0].title.ar}» في ${dayOf(ls[0].starts, 'ar')} الساعة ${timeOf(ls[0], 'ar')}`) : 'لا توجد جلسة مباشرة أو قادمة') + (rs[0] ? `؛ وأحدث تسجيل «${rs[0].title.ar}»، نُشر في ${dayOf(rs[0].published, 'ar')}` : '؛ ولا يوجد تسجيل') + '.' + (demo ? ' هذه الجلسات محتوى تجريبي.' : '') + ' وهي مدرجة ضمن المجال؛ لا يرتبط أي منها بمنتج بعينه.' });
    }
    if (AREA_PROD.test(text)) { const r = U.area(a); return Object.assign(m, { en: r.en, ar: r.ar, cards: r.cards.map(x => x.id), actions: r.actions, sources: r.sources }); }
    if (AREA_Q.test(text)) return areaReply(c, Object.assign(m, { via: 'connect' }));
    return null;
  }

  // ================================================================== smart navigation: a destination opens in a new tab
  // "Open the next webinar", "take me to the products page". The target is always a real route or a catalogue item; when the request
  // fits more than one, JAM asks once. The tab the doctor is in never moves, so an explanation keeps its step and the conversation stays.
  // A tab is opened only while the press that asked for it still counts with the browser; otherwise JAM offers a button. JAM says
  // "opened" only when the browser returned the new tab.
  const NAV_GO = /^\s*((please|jam|hey jam|ok|okay|now|can you|could you|would you)[\s,]+)*(open|go to|take me( to)?|navigate( to)?|visit|bring up|bring me to|jump to)\b/i;
  const NAV_SHOW = /^\s*(please\s+)?show( me)?\s+(the\s+)?(products?( page| list)?|sessions?( page)?|webinars?( page)?|live sessions?|recordings?|recorded sessions?|news( page)?|newsroom|home( page)?|my account|account)\s*[.!?]*\s*$/i;
  const NAV_AR = / (افتح|افتحي|افتحلي|اذهب|روح|خذني|خدني|ودني|وديني|انتقل|انقلني) /;
  const NAV_CUT = /\b(open|go|to|take|me|navigate|visit|bring|up|jump|show|the|for|please|page|sessions?|webinars?|recordings?|recorded|live|upcoming|talks?|lectures?|about|on|by|with|speakers?|any|is|are|there|now|jam|can|could|would|you|ok|okay|hey)\b|افتحلي|افتحي|افتح|اذهب إلى|اذهب الى|اذهب|خذني إلى|خذني الى|خذني|انتقل إلى|انتقل الى|انتقل|الجلسات|الجلسة|جلسات|جلسة|ندوات|ندوة|تسجيلات|تسجيل|مسجّلة|مسجلة|صفحة|[؟?.!,،]/gi;
  // the review parameters of this page (?as=, ?nostore, ?lang=) go with the new tab, as they do on the portal journey; a real session is in localStorage and needs nothing
  const tabHref = href => { const add = ['as', 'nostore', 'lang'].filter(k => q.has(k) && !new RegExp('[?&]' + k + '(=|&|#|$)').test(href)).map(k => k + '=' + encodeURIComponent(q.get(k) || '1')); if (!add.length) return href; const p = href.split('#'); return p[0] + (p[0].includes('?') ? '&' : '?') + add.join('&') + (p[1] ? '#' + p[1] : ''); };
  const tabOpen = (href, what) => { if (navigator.userActivation && !navigator.userActivation.isActive) return false; try { const ok = !!window.open(tabHref(href), '_blank'); if (ok) tour.opened(what); return ok; } catch (e) { return false; } };
  const STAY = () => mode === 'tour' ? [' Your explanation is paused where it was; press Continue when you want to go on.', ' شرحك متوقف حيث كان؛ اضغط «متابعة الشرح» عندما تريد أن تكمل.'] : [' This tab stays exactly as it is.', ' وتبقى هذه الصفحة كما هي.'];
  function navTarget(text) {
    const an = ' ' + arn(text) + ' ';
    if (!NAV_GO.test(text) && !NAV_SHOW.test(text) && !NAV_AR.test(an)) return null;
    const n = ' ' + JJ.norm(text) + ' ', I = k => INTENT[k].test(an), t = Date.now(), up = lives.filter(e => e.starts > t), on = lives.filter(onAir);
    const ent = e => ({ id: e.id, href: e.href, en: e.type === 'topic' ? 'the ' + e.title.en + ' area' : '“' + e.title.en + '”', ar: e.type === 'topic' ? 'مجال ' + e.title.ar : '«' + (e.type === 'product' ? e.title.en : e.title.ar) + '»', label: [e.title.en, e.type === 'product' ? e.title.en : e.title.ar] });
    const sec = (href, en, ar) => ({ href, en: 'the ' + en + ' page', ar: 'صفحة ' + ar });
    const pick = (list, en, ar) => ({ choose: list.slice(0, 4).map(ent), q: { en, ar } });
    const none = (en, ar) => ({ none: { en, ar } });
    const section = () => { if (I('rec')) return { href: 'sessions.html#recorded', en: 'the recordings', ar: 'التسجيلات' }; if (I('live')) return { href: 'sessions.html#live', en: 'the live sessions', ar: 'الجلسات المباشرة' };
      if (/\b(account|profile)\b|حساب|ملفي/.test(text.toLowerCase() + an)) return sec('account.html', 'Account', 'الحساب'); const d = A.nav.dest(n); return d ? sec(d[0], d[1], d[2]) : null; };
    // "this session", "open it": the item on this page or the one last shown in the conversation, never a guess
    if (/\b(this|that|it)\b/i.test(text) || / (ده|دي|دا|هذا|هذه|هاي) |افتحه|افتحها/.test(an)) {
      const kind = I('ses') || I('rec') ? 'ses' : I('prod') ? 'prod' : I('news') ? 'news' : I('area') ? 'area' : 'any';
      const want = { ses: isSes, prod: e => e.type === 'product', news: e => e.type === 'news', area: e => e.type === 'topic', any: () => true }[kind];
      const c = (ctx.list || []).concat(ctx.last || []).map(i => E.byId[i]).filter(e => e && e.href && want(e) && (!here || e.id !== here.id) && (!hereArea || e.id !== hereArea.id));
      if (c[0]) return ent(c[0]);
      const cur = here && want(here) ? here : hereArea && want(hereArea) ? hereArea : null;
      if (cur) return none(`You are already on ${ent(cur).en}.`, `أنت بالفعل في صفحة ${ent(cur).ar}.`);
      return { ask: U.need(kind === 'area' ? 'any' : kind) };
    }
    if (I('live') && I('now')) return on[0] ? ent(on[0]) : none('No session is live right now.', 'لا توجد جلسة مباشرة الآن.');
    if (I('up') && (I('ses') || I('live'))) return up[0] ? ent(up[0]) : none('No upcoming session is scheduled.', 'لا توجد جلسة قادمة مجدولة.');
    if (I('latest')) {
      if (I('rec')) return recs[0] ? ent(recs[0]) : none('The portal has no recording.', 'لا يوجد تسجيل في البوابة.');
      if (I('ses')) { const l = [up[0], recs[0]].filter(Boolean); return l.length > 1 ? pick(l, 'Do you mean the next live session or the newest recording?', 'هل تقصد الجلسة المباشرة القادمة أم أحدث تسجيل؟') : l[0] ? ent(l[0]) : none('The portal has no session.', 'لا توجد جلسة في البوابة.'); }
      if (/\b(article|announcement)\b|مقال|اعلان/.test(text.toLowerCase() + an)) return news[0] ? ent(news[0]) : none('The portal has no news item.', 'لا يوجد خبر في البوابة.');
      if (I('news')) return sec('newsroom.html', 'News', 'الأخبار');
    }
    const ps = findProducts(n);
    if (ps.length === 1) return ent(ps[0]);
    if (ps.length > 1) return pick(ps, `${ps.length} products carry that name. Which one?`, `${ps.length} منتجات تحمل هذا الاسم. أيها تقصد؟`);
    if (I('ses') || I('rec') || I('spk') || /\b(dr|prof)\b/i.test(text)) {
      const rest = text.replace(NAV_CUT, ' ').replace(/\s+/g, ' ').trim();
      if (rest.length < 3) return section();
      const l = JJ.search(rest, ['live', 'recorded']);
      if (l.length === 1) return ent(l[0]);
      if (l.length > 1) return pick(l, `${l.length} sessions match “${rest}”. Which one?`, `${l.length} جلسات تطابق «${rest}». أيها تقصد؟`);
      return none(`I could not find a session matching “${rest}” in the portal.`, `لم أجد في البوابة جلسة تطابق «${rest}».`);
    }
    const area = findArea(n); if (area) return ent(area);
    return section();                                        // null: not a destination JAM can name here; the AI or the rules may still find one
  }
  function navMessage(nv) {
    const m = { who: 'jam', via: 'nav' }, st = STAY();
    if (nv.ask) return Object.assign(m, { en: nv.ask.en, ar: nv.ask.ar });
    if (nv.none) return Object.assign(m, { en: nv.none.en + ' Nothing was opened.', ar: nv.none.ar + ' لم يُفتح شيء.' });
    if (nv.choose) return Object.assign(m, { en: nv.q.en + ' Each opens in a new tab.', ar: nv.q.ar + ' كل منها يُفتح في تبويب جديد.', actions: nv.choose.map(x => ({ tab: 1, href: x.href, en: x.label[0], ar: x.label[1] })) });
    const what = { en: nv.en, ar: nv.ar }, ok = tabOpen(nv.href, what);
    return Object.assign(m, { cards: nv.id ? [nv.id] : [] }, ok ? { en: `I opened ${nv.en} in a new tab.` + st[0], ar: `فتحت ${nv.ar} في تبويب جديد.` + st[1] }
      : { en: `I found ${nv.en}. Press the button to open it in a new tab.` + st[0], ar: `وجدت ${nv.ar}. اضغط الزر لفتحها في تبويب جديد.` + st[1], actions: [{ tab: 1, href: nv.href, en: 'Open in a new tab', ar: 'افتح في تبويب جديد', what }] });
  }
  // a destination chosen by the AI or by the rule engine goes the same way
  function handoff(href, job) {
    const ok = tabOpen(href), st = STAY(), m = { who: 'jam', via: 'nav', sys: 1, en: (ok ? 'I opened it in a new tab.' : 'Press the button to open it in a new tab.') + st[0], ar: (ok ? 'فتحتها في تبويب جديد.' : 'اضغط الزر لفتحها في تبويب جديد.') + st[1], actions: ok ? [] : [{ tab: 1, href, en: 'Open in a new tab', ar: 'افتح في تبويب جديد' }] };
    note(m, job);
  }
  const WELCOME_Q = /\b(replay|repeat|show|play)\b.*\b(welcome|introduction|intro)\b|\bintroduce yourself\b|أعد (ال)?ترحيب|اعد (ال)?ترحيب|عرّف(ني)? بنفسك|عرف(ني)? بنفسك/i;
  // m.text: a reply written by the model, in one language (m.lang). m.en / m.ar: a reply from the rule engine, in both.
  function bubble(m, speak, where, done) {
    where = where || log;
    const el = document.createElement('div'); el.className = 'jp-msg is-' + m.who; if (m.via) el.dataset.via = m.via;
    if (m.who === 'me') el.innerHTML = `${m.ex && where === log ? T('span', `Asked during the explanation · part ${m.ex.i + 1} of ${m.ex.of}`, `سُئل أثناء الشرح · الجزء ${m.ex.i + 1} من ${m.ex.of}`, 'jp-at') : ''}<p dir="auto">${esc(m.en)}</p>`;   // in the conversation, a question asked during an explanation says at which part
    else {
      const cards = (m.cards || []).map(i => E.byId[i]).filter(Boolean);
      el.innerHTML = `${m.text ? `<p class="jp-text" dir="auto" lang="${m.lang === 'ar' ? 'ar' : 'en'}">${esc(m.text)}</p>` : T('p', m.en, m.ar, 'jp-text')}${cards.length ? `<div class="jp-cards">${cards.map(cardHtml).join('')}</div>` : ''}${m.con && E.byId[m.con] ? conList(E.connections(m.con), false) : ''}
        ${(m.actions || []).length ? `<div class="jp-acts">${m.actions.map(a => a.href ? `<a class="act${a.tab ? ' primary' : ''}" href="${esc(a.href)}"${a.tab ? ' target="_blank" data-nav' : ''}${a.what ? ` data-what="${esc(a.what.en)}" data-what-ar="${esc(a.what.ar)}"` : ''}>${T('span', a.en, a.ar)}</a>` : `<button type="button" class="act" data-do="${a.do}">${T('span', a.en, a.ar)}</button>`).join('')}</div>` : ''}
        ${(m.sources || []).length ? `<p class="jp-src">${T('span', 'Source:', 'المصدر:')} ${m.sources.map(s => `<a href="${esc(s.href)}" target="_blank" rel="noopener">${esc(s.en)}</a>`).join(' · ')}</p>` : ''}
        ${(m.by || []).length ? `<p class="jp-by">${T('span', 'Handled by: ' + m.by.map(b => NAME[b][0]).join(' + '), 'تولّاه: ' + m.by.map(b => NAME[b][1]).join(' + '))}</p>` : ''}`;
    }
    where.append(el); UI.loc(el); const sc = where === log ? log : where.parentNode; sc.scrollTop = sc.scrollHeight;
    if (speak && m.who === 'jam') { const t = $('.jp-text', el); sayText(t, t.textContent, done || null, { lang: m.text ? m.lang : L() }); }
    return el;
  }
  const hi = JJ.auth.user ? [`Hello ${JJ.auth.user.first}. `, `مرحبًا ${JJ.auth.user.first}. `] : ['', ''];
  const hello = () => hereArea && !here ? { who: 'jam', en: hi[0] + `You are in the ${hereArea.title.en} area. Ask me what content it holds, about its sessions or its products, or about anything else in the portal.`, ar: hi[1] + `أنت في مجال ${hereArea.title.ar}. اسألني عمّا يضمه من محتوى، أو عن جلساته أو منتجاته، أو عن أي شيء آخر في البوابة.` } : ({ who: 'jam', en: hi[0] + (here ? `You are on ${E.name(here.id, 'en')}. Ask me about it or about anything else in the portal, or switch to Explain this page for a walkthrough.` : 'I am JAM. Ask me to find a product, a therapeutic area, a session or an announcement, or say where you want to go. Type or use the microphone.'), ar: hi[1] + (here ? `أنت في صفحة ${E.name(here.id, 'ar')}. اسألني عنها أو عن أي شيء آخر في البوابة، أو انتقل إلى «اشرح هذه الصفحة» لجولة فيها.` : 'أنا جام. اطلب مني العثور على منتج أو مجال علاجي أو جلسة أو إعلان، أو قل إلى أين تريد الذهاب. اكتب أو استخدم الميكروفون.') });
  function suggestions() {
    const s = here && here.type === 'product' ? [['What else is in this area?', 'ماذا يوجد أيضًا في هذا المجال؟'], ['Sessions in this area', 'جلسات هذا المجال'], ['What is the dosage?', 'ما الجرعة؟'], ['What is live now?', 'ما المباشر الآن؟'], ['Latest news', 'أحدث الأخبار']]
      : [['What is live now?', 'ما المباشر الآن؟'], ['Find Hyfresh', 'ابحث عن Hyfresh'], ['Ophthalmic products', 'منتجات العيون'], ['Dry eye session', 'جلسة جفاف العين'], ['Sessions by Dr. Layla', 'جلسات د. ليلى'], ['Latest news', 'أحدث الأخبار'], JJ.auth.signedIn ? ['What is here for me?', 'ماذا يوجد لي؟'] : ['My account', 'حسابي'], ['My saved items', 'محفوظاتي'], ['How many products?', 'كم عدد المنتجات؟'], ['Replay the portal journey', 'أعد جولة البوابة']];
    { const sb = subj(), c = sb && E.connections(sb.id);
      if (c && c.area) s.unshift(['What content is in this area?', 'ما المحتوى المتاح في هذا المجال؟'], ['Latest sessions in this area', 'أحدث جلسات هذا المجال'], ['What products are listed in this area?', 'ما المنتجات المدرجة في هذا المجال؟']);
      else if (c && c.supported && c.items.length) s.unshift(['What is connected to this page?', 'ما المرتبط بهذه الصفحة؟']); }   // only where the list is not empty
    sug.innerHTML = s.map(x => `<button type="button" class="jp-chip" data-ar="${esc(x[1])}">${esc(x[0])}</button>`).join(''); UI.loc(sug); sug.scrollLeft = 0; sugSync();
  }
  function draw() { log.textContent = ''; if (!chat.msgs.length) bubble(hello(), false); chat.msgs.forEach(m => bubble(m, false)); suggestions(); }
  function act(what) {
    if (what === 'tour') { if (!tour.start(page)) UI.tell('There is no walkthrough for this page yet.', 'لا يوجد شرح لهذه الصفحة بعد.'); }
    else if (what === 'welcome') { if (page === 'home') welcome.start(); else location.href = 'home.html?welcome=1'; }
    else if (what === 'journey') location.href = 'home.html?journey=restart';
    else if (what === 'prefs') location.href = JJ.auth.signedIn ? 'account.html?tab=preferences' : 'signin.html?next=' + encodeURIComponent('account.html?tab=preferences');
    else if (what === 'signin') location.href = 'signin.html?next=' + encodeURIComponent(location.pathname.split('/').pop() + location.search);
    else UI.tell('This action is not connected in the demo.', 'هذا الإجراء غير موصول في العرض التوضيحي.');
  }
  // ---- the AI service. Whether it is there is asked once per page (GET /api/chat/status: key present and model verified); nothing is assumed.
  const ai = { on: false, known: false, reached: true };
  const aiTake = o => { ai.reached = o.reached; ai.on = !!(o.j && o.j.configured && o.j.model_verified && usable(o.j)); access(o.j); document.documentElement.dataset.jamAi = ai.on ? 'on' : 'off'; };
  ai.when = svc.get('/api/chat/status').then(aiTake).then(() => { ai.known = true; });
  ai.again = () => { if (ai.on || ai.reached) return null; const p = svc.again('/api/chat/status'); return p && p.then(aiTake); };   // the service was asleep when this page asked: ask once more
  const AI_TIMEOUT = 40000;
  let asking = null;
  const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return 'jamjoompharma.com'; } };
  const asText = m => (m.text || (L() === 'ar' ? m.ar : m.en) || m.en || '').slice(0, 700);
  function askAI(job) {
    const text = job.text, explain = job.explain, upTo = chat.msgs.indexOf(job.mine);
    const past = chat.msgs.slice(0, upTo < 0 ? chat.msgs.length : upTo).filter(m => !m.sys).slice(-12).map(m => ({ role: m.who === 'me' ? 'user' : 'assistant', text: asText(m) })).filter(h => h.text);
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), AI_TIMEOUT), context = { page: page || '', entity: here ? here.id : '', area: hereArea ? hereArea.id : '', step: '' };
    { const sb = subj(), c = sb ? E.connections(sb.id) : {}; if (c.supported) context.connections = c.top.concat(c.items.filter(i => !c.top.includes(i))).slice(0, 10).map(i => ({ id: i.id, kind: i.kind, via: i.via || '', unconfirmed: !!i.unconfirmed })); }   // catalogue links only: nothing about what this doctor saved or follows
    if (explain) context.explain = explain;
    const post = () => fetch(B.url('/api/chat'), { method: 'POST', headers: B.headers({ 'Content-Type': 'application/json' }), signal: ctl.signal, body: JSON.stringify({ message: text, lang: L(), history: past, context }) });
    const p = post().catch(e => { if (ctl.signal.aborted) throw e; return post(); })          // a dropped connection (not a timeout, not an answer) is tried once more
      .then(r => r.json().catch(() => null).then(j => { if (!r.ok || !j || typeof j.reply !== 'string' || !j.reply.trim()) throw new Error((j && j.error) || 'http_' + r.status); return j; }));
    p.then(() => clearTimeout(t), () => clearTimeout(t));
    return { ctl, p };
  }
  function waiting(where) { const w = document.createElement('div'); w.className = 'jp-msg is-jam jp-wait'; w.innerHTML = `<p class="jp-text"><span class="vh" data-ar="جام يعمل على الإجابة">JAM is working on the answer</span><i></i><i></i><i></i></p>`; where.append(w); UI.loc(w); const sc = where === log ? log : where.parentNode; sc.scrollTop = sc.scrollHeight; return w; }
  // ---- one answer at a time, in the order the questions were asked.
  // A question is shown at once and joins a line. Each one is answered in turn: the AI, then the rule engine, then a plain line
  // that it failed, so none stays open. An answer takes its place under its own question, in the conversation and in what is
  // stored. It is spoken only when nothing else is speaking; the one before it finishes first. If the doctor pressed Continue
  // meanwhile, the answer still arrives, as text, without interrupting the explanation.
  const jobs = []; let running = null;
  const exTag = () => tour.tag();                             // during an explanation: which run and which part the question belongs to
  const inEx = m => docked() && tour.shows(m.ex);              // docked: it also shows beside the part being explained
  const whenQuiet = () => new Promise(r => { if (!talk || (mode === 'tour' && !tour.held)) return r(); const t0 = Date.now(), t = setInterval(() => { if (!talk || Date.now() - t0 > 45000) { clearInterval(t); r(); } }, 150); });
  // a line JAM adds by itself (what the browser did with a tab, the end of a walkthrough): after the reply it belongs to, or last
  function note(m, job) {
    const t = job ? job.tag : exTag(); if (t) m.ex = t;
    const at = job && job.last ? chat.msgs.indexOf(job.last) : -1; if (at < 0) chat.msgs.push(m); else chat.msgs.splice(at + 1, 0, m); persist();
    const e1 = bubble(m, false, log); if (job && job.el && job.el.isConnected) job.el.after(e1);
    let e2 = null; if (inEx(m)) { e2 = bubble(m, false, exQa); if (job && job.elEx && job.elEx.isConnected) job.elEx.after(e2); }
    if (job) { job.last = m; job.el = e1; job.elEx = e2 || job.elEx; }
  }
  function deliver(job, m, after) {
    if (job.tag) m.ex = job.tag;
    const at = chat.msgs.indexOf(job.mine); if (at < 0) chat.msgs.push(m); else chat.msgs.splice(at + 1, 0, m); job.last = m; persist();
    if (job.spoken && !prefs.voice) setVoice(true);
    const hush = mode === 'tour' && !tour.held, ex = inEx(m);                   // the explanation is going again: text only
    setState(jobs.length ? 'thinking' : base());
    const done = () => { if (mode === 'tour' && !jobs.length && (!running || running === job)) tour.answered(); };
    const put = (where, wait, speak) => { const el = bubble(m, speak, where, speak ? done : null); if (wait && wait.isConnected && wait.parentNode === where) { wait.replaceWith(el); el.scrollIntoView({ block: 'nearest' }); } else if (wait) wait.remove(); return el; };
    job.el = put(log, job.wait, !hush && !ex);
    if (ex) job.elEx = put(exQa, job.waitEx, !hush); else if (job.waitEx) job.waitEx.remove();
    if (hush) done();
    if (after) after(mode === 'tour');                        // this tab never leaves: a destination opens in a new tab, also in the middle of an explanation
  }
  async function answer(job) {
    const pause = ms => new Promise(r => setTimeout(r, UI.still ? 0 : ms));
    let m = job.ready, after = job.after || null;
    if (m) { if (job.ql !== L() && m.en && m.ar) { m.text = m[job.ql]; m.lang = job.ql; } await pause(380); }   // a reply from the catalogue follows the language of the question, like the AI's
    else {
      if (!ai.known) svc.want();                              // the question stays in line, with its waiting dots, until the service has answered or the wait is over
      await ai.when;
      if (!ai.on) { const p = ai.again(); if (p) { svc.want(); await p; } }
      if (ai.on) {
        try { asking = askAI(job); const j = await asking.p, lang = j.language === 'ar' ? 'ar' : 'en';
          m = { who: 'jam', text: j.reply.trim(), lang, cards: (j.cards || []).map(c => c.id).filter(i => E.byId[i]), sources: (j.sources || []).filter(u => /^https:\/\//.test(u)).map(u => ({ href: u, en: host(u) })), via: 'ai', status: j.status };
          after = () => { if (j.open_href && /^[a-z-]+\.html(\?[\w=&.%-]*)?$/.test(j.open_href)) handoff(j.open_href, job); };
        } catch (e) { m = null; } finally { asking = null; }
      } else await pause(420);
      if (!m) {                                               // the fallback: only reached when the AI service is off or did not answer
        let r; try { r = orchestrate(job.text); } catch (e) { r = null; }
        if (!r) { flashError(); m = { who: 'jam', sys: 1, en: 'Something went wrong while I was looking that up. Please try again.', ar: 'حدث خطأ أثناء البحث. حاول مرة أخرى.' }; }
        else { if (mode !== 'tour') point(r.focus || null);
          m = { who: 'jam', en: r.en, ar: r.ar, cards: r.cards.map(c => c.id), actions: mode === 'tour' ? [] : r.actions, sources: r.sources, by: r.by, via: 'rules' };
          after = st => { if (r.go) handoff(r.go, job); else if (r.do && !st) setTimeout(() => act(r.do), UI.still ? 0 : 900); }; }
      }
    }
    await whenQuiet();
    deliver(job, m, after);
  }
  function pump() {
    if (running || !jobs.length) return;
    const job = running = jobs.shift(), next = () => { if (running === job) running = null; pump(); };
    answer(job).then(next, () => {                            // nothing above should throw; if it does, the question still gets its line
      try { if (!job.last) deliver(job, { who: 'jam', sys: 1, en: 'Something went wrong while I was looking that up. Please try again.', ar: 'حدث خطأ أثناء البحث. حاول مرة أخرى.' }); } catch (e) { if (job.wait) job.wait.remove(); if (job.waitEx) job.waitEx.remove(); }
      next(); });
  }
  function send(text, spoken) {
    text = text.trim(); if (!text) return;
    const touring = mode === 'tour';
    if (touring && tour.wantsContinue(text)) { input.value = ''; return tour.resume(); }            // "continue", said or typed, is the same as the button
    if (touring) tour.interrupt();
    stopTalk(); input.value = '';
    { const cb = $('#jpConB'); if (cb && cb.getAttribute('aria-expanded') === 'true' && !docked()) cb.click(); }   // on a phone the open strip would hide the reply
    const tag = exTag(), mine = Object.assign({ who: 'me', en: text, ar: text }, tag ? { ex: tag } : {});
    const job = { text, spoken, tag, mine, explain: touring ? tour.context() : null, ql: /[؀-ۿ]/.test(text) ? 'ar' : 'en', ready: null, after: null, last: null };
    chat.msgs.push(mine); persist(); bubble(mine, false); if (inEx(mine)) bubble(mine, false, exQa);
    setState('thinking'); if (touring) tour.answering();
    // what the catalogue answers by itself is worked out now: a destination opens now, while the press still counts
    if (!MED.test(text)) {
      const nv = navTarget(text);
      if (nv) job.ready = navMessage(nv);
      else if (WELCOME_Q.test(text)) { job.ready = touring ? { who: 'jam', en: 'I can replay my welcome once this explanation is finished or closed.', ar: 'أستطيع إعادة ترحيبي بعد انتهاء هذا الشرح أو إغلاقه.' } : { who: 'jam', en: 'Replaying my welcome.', ar: 'أعيد ترحيبي.' }; if (!touring) job.after = () => setTimeout(() => act('welcome'), UI.still ? 60 : 1000); }
      else if (hereArea && !CONNECT_Q.test(text)) job.ready = areaAnswer(text);
    }
    if (!job.ready && CONNECT_Q.test(text)) job.ready = connectReply();   // the catalogue's own list: the same one the strip shows
    job.wait = waiting(log); if (inEx(mine)) job.waitEx = waiting(exQa);
    jobs.push(job); pump();
  }
  // the strip above the conversation: one quiet line when this page has connections, opened by the doctor
  function conStrip() {
    const box = $('#jpCon'), sb = subj(), c = sb ? E.connections(sb.id) : null;
    if (!box) return;
    if (!c || !c.supported || !(c.items.length || c.area)) { box.hidden = true; box.textContent = ''; return; }
    box.hidden = false;
    box.innerHTML = `<button type="button" class="jp-con-b" id="jpConB" aria-expanded="false" aria-controls="jpConP"><span class="jp-con-dot" aria-hidden="true"></span>${c.area ? T('span', 'In this therapeutic area', 'في هذا المجال العلاجي') : T('span', 'Connected to this page', 'مرتبط بهذه الصفحة')}<b>${c.items.length}</b>${svg(RIGHT, 'flip jp-con-ch')}</button><div class="jp-con-p" id="jpConP" hidden>${conList(c, false)}</div>`;
    UI.loc(box);
    $('#jpConB').addEventListener('click', () => { const b = $('#jpConB'), on = b.getAttribute('aria-expanded') !== 'true'; b.setAttribute('aria-expanded', on ? 'true' : 'false'); $('#jpConP').hidden = !on; });
  }
  conStrip();
  document.addEventListener('jj:area', () => { hereArea = areaNow(); if (hereArea) ctx.area = hereArea.id; conStrip(); if (!chat.msgs.length && log.childElementCount) draw(); else suggestions(); });
  panel.addEventListener('click', e => {                     // a reply's "open in a new tab": the press is the doctor's own, and JAM reports what the browser did
    const a = e.target.closest('a[data-nav]'); if (!a) return; e.preventDefault();
    let w = null; try { w = window.open(tabHref(a.getAttribute('href')), '_blank'); } catch (err) {}
    if (w) tour.opened(a.dataset.what ? { en: a.dataset.what, ar: a.dataset.whatAr } : null);
    const st = STAY(); if (w) say('Opened in a new tab.' + st[0], 'فُتحت في تبويب جديد.' + st[1]); else say('The browser did not open the tab. Allow pop-ups for this site, then press the button again.', 'لم يفتح المتصفح التبويب. اسمح بالنوافذ المنبثقة لهذا الموقع ثم اضغط الزر مرة أخرى.');
  });
  panel.addEventListener('click', e => {                     // "Show all": the whole list, in the strip or in a reply
    const b = e.target.closest('[data-con-all]'); if (!b) return;
    const t = document.createElement('template'); t.innerHTML = conList(E.connections(b.dataset.conAll), true);
    const l = t.content.firstElementChild; b.closest('.jp-con-l').replaceWith(l); UI.loc(l);
  });
  function setVoice(on) { prefs.voice = on; UI.set('jjVoice', on ? '1' : '0'); $('#jpVoice').setAttribute('aria-pressed', on ? 'true' : 'false'); if (!on) stopTalk(); }
  function openPanel(focus) { panel.hidden = false; launch.setAttribute('aria-expanded', 'true'); body.classList.toggle('jam-open', !docked()); chat.open = true; persist(); if (!log.childElementCount) draw(); log.scrollTop = log.scrollHeight; sugSync(); if (focus && tab === 'ask') input.focus({ preventScroll: true }); }
  function closePanel() { if (panel.hidden) return; point(null); stopTalk(); voice.stopListening(); if (docked()) return; if (mode === 'tour' && tour.held) return tour.resume(); panel.hidden = true; launch.setAttribute('aria-expanded', 'false'); body.classList.remove('jam-open'); chat.open = false; persist(); }
  launch.addEventListener('click', () => { if (mode === 'tour') return; if (!panel.hidden) return closePanel(); showTab('ask'); openPanel(true); });
  $('#jpClose').addEventListener('click', () => { closePanel(); launch.focus(); });
  $('#jpVoice').addEventListener('click', () => { const on = !prefs.voice; setVoice(on); if (on && B.remote && !voice.cloud) return UI.tell(NOVOICE()[0], NOVOICE()[1]); UI.tell(on ? (voice.cloud ? 'Spoken replies are on.' : 'Spoken replies are on. They use a voice installed in your browser.') : 'Spoken replies are off.', on ? 'الردود الصوتية مفعّلة. تستخدم صوتًا مثبّتًا في متصفحك.' : 'الردود الصوتية متوقفة.'); });
  $('#jpForm').addEventListener('submit', e => { e.preventDefault(); if (tab === 'explain' && mode !== 'tour') showTab('ask'); send(input.value, false); });
  input.addEventListener('focus', () => { if (!talk && mode !== 'tour') setState('listening'); });
  input.addEventListener('blur', () => { if (!talk && !voice.listening && mode !== 'tour' && body.dataset.jamState === 'listening') setState(''); });
  input.addEventListener('input', () => { if (mode === 'tour') { tour.interrupt(); if (talk) { stopTalk(); tour.answered(); } } else if (talk) stopTalk(); UI.ripple(); });    // typing while JAM explains is an interruption: he stops at once
  $('#jpContGo').addEventListener('click', () => tour.resume());
  $('#jpContX').addEventListener('click', () => { tour.end('left', true); showTab('ask'); if (!docked()) openPanel(false); input.focus({ preventScroll: true }); });   // leaving the explanation keeps the conversation
  play.addEventListener('click', e => { const b = e.target.closest('[data-jp]'); if (!b) return; if (b.dataset.jp === 'pause') pauseTalk(); else if (b.dataset.jp === 'replay') replay(); else stopTalk(); });
  sug.addEventListener('click', e => { const b = e.target.closest('.jp-chip'); if (b) send(b.textContent, false); });
  // quick replies: one row that scrolls sideways on its own. The wheel, the arrows and the arrow keys move the row, never the conversation.
  const sugW = $('#jpSugW'), sArr = $$('.jp-sa', sugW), sdir = () => L() === 'ar' ? -1 : 1;
  function sugSync() { const max = sug.scrollWidth - sug.clientWidth, x = Math.abs(sug.scrollLeft); sArr[0].hidden = max < 4 || x < 4; sArr[1].hidden = max < 4 || x > max - 4; }
  sug.addEventListener('scroll', sugSync, { passive: true });
  sug.addEventListener('wheel', e => { if (sug.scrollWidth - sug.clientWidth < 4) return; e.preventDefault(); const side = Math.abs(e.deltaX) > Math.abs(e.deltaY); sug.scrollBy({ left: side ? e.deltaX : e.deltaY * sdir() }); }, { passive: false });
  sArr.forEach((b, k) => b.addEventListener('click', () => sug.scrollBy({ left: (k ? 1 : -1) * sdir() * Math.max(140, sug.clientWidth * .7), behavior: UI.still ? 'auto' : 'smooth' })));
  sug.addEventListener('keydown', e => { if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return; const c = $$('.jp-chip', sug), n = c.indexOf(document.activeElement) + (e.key === 'ArrowRight' ? 1 : -1) * sdir(); if (c[n]) { e.preventDefault(); c[n].focus(); } });
  if (window.ResizeObserver) new ResizeObserver(sugSync).observe(sug);
  // the two modes share one panel: Ask is the conversation, Explain this page is the guided walkthrough
  let tab = 'ask';
  function exIntro() {
    const st = tour.list(page), box = $('#jpExIntro');
    box.innerHTML = st.length ? `${T('h2', 'Explain this page', 'اشرح هذه الصفحة')}${T('p', 'I explain what this page is showing right now: what it is, what the items on it mean and how they connect. I move through it part by part and you can pause, go back, skip or exit. When I finish, I hand you back to Ask.', 'أشرح ما تعرضه هذه الصفحة الآن: ما هي، وما تعنيه عناصرها، وكيف ترتبط ببعضها. أنتقل فيها جزءًا جزءًا، ويمكنك الإيقاف المؤقت أو الرجوع أو التخطّي أو الخروج. وعند الانتهاء أعيدك إلى «اسأل».')}<ol class="jp-steps">${st.map((s, k) => `<li><button type="button" data-ex="${k}"><i>${k + 1}</i>${T('span', s.t.en, s.t.ar)}</button></li>`).join('')}</ol><div class="jp-ex-acts"><button type="button" class="act primary" data-ex="0">${svg(PLAY)}${T('span', 'Start the walkthrough', 'ابدأ الشرح')}</button><button type="button" class="act" data-do="journey">${T('span', 'Replay the portal journey', 'أعد جولة البوابة')}</button><button type="button" class="act" data-do="welcome">${T('span', 'Replay JAM’s welcome', 'أعد ترحيب جام')}</button></div>`
      : `${T('h2', 'Explain this page', 'اشرح هذه الصفحة')}${T('p', 'This page has no walkthrough yet. Ask me about it instead.', 'لا يوجد شرح لهذه الصفحة بعد. اسألني عنها بدلًا من ذلك.')}<div class="jp-ex-acts"><button type="button" class="act primary" data-tab="ask">${T('span', 'Ask JAM', 'اسأل جام')}</button><button type="button" class="act" data-do="journey">${T('span', 'Replay the portal journey', 'أعد جولة البوابة')}</button><button type="button" class="act" data-do="welcome">${T('span', 'Replay JAM’s welcome', 'أعد ترحيب جام')}</button></div>`;
    UI.loc(box);
  }
  function showTab(t) {
    tab = t; $$('[role="tab"]', panel).forEach(b => { const on = b.dataset.tab === t; b.setAttribute('aria-selected', on ? 'true' : 'false'); b.tabIndex = on ? 0 : -1; });
    $('#jpAsk').hidden = t !== 'ask'; $('#jpEx').hidden = t !== 'explain'; panel.dataset.tab = t;
    if (t === 'explain' && mode !== 'tour') { $('#jpExIntro').hidden = false; exIntro(); }
    if (t === 'ask') { log.scrollTop = log.scrollHeight; sugSync(); }
  }
  function pickTab(t, focus) {
    if (t === 'ask') { if (mode === 'tour') tour.end('left', true); showTab('ask'); if (focus) input.focus({ preventScroll: true }); }
    else { stopTalk(); showTab('explain'); if (docked() && mode !== 'tour') tour.start(page); }
  }
  panel.addEventListener('click', e => { const b = e.target.closest('[role="tab"][data-tab]'); /* the panel itself carries data-tab, so match the tab buttons only */ if (b) pickTab(b.dataset.tab, true); });
  $('#jpTabs').addEventListener('keydown', e => { if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return; e.preventDefault(); const t = tab === 'ask' ? 'explain' : 'ask'; pickTab(t, false); $('[data-tab="' + t + '"]', panel).focus(); });
  $('#jpEx').addEventListener('click', e => { const s = e.target.closest('[data-ex]'), d = e.target.closest('[data-do]'); if (s) tour.start(page, +s.dataset.ex); else if (d) act(d.dataset.do); });
  const homeFig = () => (docked() ? $('#jpFigSlot') : launch).prepend($('#jamFig'));
  log.addEventListener('click', e => { const b = e.target.closest('[data-do]'); if (b) act(b.dataset.do); });
  panel.addEventListener('keydown', e => { if (e.key === 'Escape' && !docked() && mode !== 'tour') { closePanel(); launch.focus(); } });
  // microphone: asks first, says plainly when the browser cannot do it, and never records without the doctor pressing the button
  function listenNow() {
    stopTalk();
    const ok = voice.listen(L(), {
      partial: t => { input.value = t; UI.ripple(); },
      end: t => { mic.setAttribute('aria-pressed', 'false'); setState(base()); if (t) send(t, true); else say('I did not hear anything. Press the microphone and try again, or type.', 'لم أسمع شيئًا. اضغط الميكروفون وحاول مرة أخرى، أو اكتب.'); },
      fail: err => { mic.setAttribute('aria-pressed', 'false'); flashError(); say(err === 'not-allowed' || err === 'service-not-allowed' ? 'Microphone access was not allowed. You can allow it in the browser’s site settings, or type your question.' : err === 'network' ? 'The browser’s speech service could not be reached. Please type your question.' : 'Voice input stopped unexpectedly. Please type your question.', err === 'not-allowed' || err === 'service-not-allowed' ? 'لم يُسمح بالوصول إلى الميكروفون. يمكنك السماح به من إعدادات الموقع في المتصفح، أو اكتب سؤالك.' : err === 'network' ? 'تعذّر الوصول إلى خدمة النطق في المتصفح. اكتب سؤالك.' : 'توقف الإدخال الصوتي على نحو غير متوقع. اكتب سؤالك.'); },
    });
    if (!ok) { flashError(); return say('Voice input is not available in this browser. Type your question instead.', 'الإدخال الصوتي غير متاح في هذا المتصفح. اكتب سؤالك بدلًا من ذلك.'); }
    mic.setAttribute('aria-pressed', 'true'); setState('listening');
  }
  function say(en, ar) { note({ who: 'jam', sys: 1, en, ar }); }
  mic.addEventListener('click', () => {
    if (voice.listening) return voice.stopListening();
    if (mode === 'tour') { tour.interrupt(); if (talk) { stopTalk(); tour.answered(); } } else if (tab === 'explain') showTab('ask');
    if (!voice.canListen) { flashError(); return say('Voice input is not available in this browser. Type your question instead.', 'الإدخال الصوتي غير متاح في هذا المتصفح. اكتب سؤالك بدلًا من ذلك.'); }
    if (prefs.micOk) return listenNow();
    const el = bubble({ who: 'jam', en: 'Voice input uses your browser’s speech recognition. Your browser may send the audio to its own provider to turn it into text. Nothing is recorded until you press the microphone.', ar: 'يستخدم الإدخال الصوتي خاصية التعرّف على الكلام في متصفحك. قد يرسل المتصفح الصوت إلى مزوّده لتحويله إلى نص. لا يُسجَّل شيء قبل أن تضغط الميكروفون.' }, false, mode === 'tour' && docked() ? exQa : log);
    el.insertAdjacentHTML('beforeend', `<div class="jp-acts"><button type="button" class="act primary" data-mic="yes">${T('span', 'Allow voice input', 'السماح بالإدخال الصوتي')}</button><button type="button" class="act" data-mic="no">${T('span', 'Not now', 'ليس الآن')}</button></div>`); UI.loc(el); log.scrollTop = log.scrollHeight;
    el.addEventListener('click', e => { const b = e.target.closest('[data-mic]'); if (!b) return; $('.jp-acts', el).remove(); if (b.dataset.mic === 'yes') { prefs.micOk = true; UI.set('jjMicOk', '1'); listenNow(); } });
  });
  UI.onLang(() => { stopTalk(); label(body.dataset.jamState === 'idle' ? '' : body.dataset.jamState); });

  // ================================================================== the connecting stroke: one line from JAM's mark to what he is talking about
  const NS = 'http://www.w3.org/2000/svg';
  const stroke = (() => {
    const svgEl = document.createElementNS(NS, 'svg'); svgEl.setAttribute('class', 'jam-stroke'); svgEl.setAttribute('aria-hidden', 'true');
    svgEl.innerHTML = '<path class="js-glow" pathLength="1"/><path class="js-line" pathLength="1"/><circle class="js-end" r="5"/>';
    body.append(svgEl);
    const paths = $$('path', svgEl), end = $('circle', svgEl); let shown = false;
    const hide = () => { shown = false; svgEl.classList.remove('is-on'); };
    // from: a rect (the mark). to: a rect (the element). Ends on the nearest edge of the element, so the line always reads as "this".
    function draw(from, to, fresh) {
      const sx = from.left + from.width / 2, sy = from.top + from.height / 2;
      let ex = Math.max(to.left, Math.min(sx, to.right)), ey = Math.max(to.top, Math.min(sy, to.bottom));
      if (ex === sx && ey === sy) return hide();           // the mark sits on the element itself: no line needed
      const dx = ex - sx, dy = ey - sy, d = Math.hypot(dx, dy);
      if (d < 34) return hide();
      const r = from.width / 2 + 3, ax = sx + dx / d * r, ay = sy + dy / d * r, bow = Math.min(70, d * .22) * (dx * dy > 0 ? -1 : 1);
      const mx = (ax + ex) / 2 - dy / d * bow, my = (ay + ey) / 2 + dx / d * bow, path = `M${ax.toFixed(1)} ${ay.toFixed(1)}Q${mx.toFixed(1)} ${my.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}`;
      paths.forEach(p => p.setAttribute('d', path)); end.setAttribute('cx', ex); end.setAttribute('cy', ey);
      if (fresh || !shown) { svgEl.classList.remove('is-on'); void svgEl.getBoundingClientRect(); svgEl.classList.add('is-on'); }
      shown = true;
    }
    return { draw, hide };
  })();

  // ================================================================== guided experiences: the page walkthrough (Ask JAM) and the portal journey (first visit)
  // Both run on one engine and read their steps from tours.js. A walkthrough explains the page you are on; the journey crosses pages.
  const jkey = JJ.auth.key('jjJourney');
  const jget = () => { try { return JSON.parse(UI.get(jkey)) || null; } catch (e) { return null; } };
  const jset = v => UI.set(jkey, JSON.stringify(v));
  const tour = (() => {
    let steps = [], i = 0, name = '', y0 = 0, opener = null, raf = 0, auto = 0, settle = 0, playing = false, fresh = false, lit = null;
    // ---- interrupting an explanation. One state at a time, written to body[data-explain]:
    //   idle         no explanation is running
    //   explaining   JAM is going through the steps (playing, or paused with the pause button)
    //   interrupted  the doctor typed or spoke: narration is stopped, the step and the place in it are kept, JAM waits
    //   answering    a question is with the AI, or its answer is being shown and spoken
    //   resuming     Continue was chosen: narration is starting again from the kept place
    let xs = 'idle', keptAt = 0, stepSaid = false;
    const setX = s => { xs = s; body.dataset.explain = s; contSync(); keep(); };
    // ---- kept through a reload (this tab only). The page, the step and the place in it are written down as they change and when
    // the page is left. On arrival the explanation comes back only if this is the same page and its steps are the same ones;
    // it comes back paused, silent, at the same step, and the doctor presses Continue. Anything else is dropped.
    let away = false, run = '';                            // away: what was opened in another tab while this explanation waits. run: this explanation, so its questions are not mixed with an earlier one's
    const ANY = { en: 'the page you asked for', ar: 'الصفحة التي طلبتها' };
    const tag = () => mode === 'tour' ? { run, i, of: steps.length } : null;
    const shows = t => !!t && mode === 'tour' && t.run === run && t.i === i;
    // beside the part being explained (docked): the questions asked at this part, with their answers, read from the conversation.
    // One list, two views: nothing is stored twice, and they come back with the part after a reload or when the doctor steps back to it.
    function exDraw() {
      exQa.textContent = ''; if (mode !== 'tour' || !docked()) return;
      const open = (running ? [running] : []).concat(jobs);
      chat.msgs.forEach(m => { if (!shows(m.ex)) return; bubble(m, false, exQa); const j = open.find(j => j.mine === m && !j.last); if (j) j.waitEx = waiting(exQa); });
    }
    const pageKey = () => { const u = new URLSearchParams(location.search); return location.pathname.split('/').pop() + '?' + (u.get('id') || '') + '&' + (u.get('area') || ''); };
    const sig = l => { const t = l.map(x => x.t.en + '|' + (x.sel || '') + '|' + x.x.en.length + '|' + x.x.ar.length).join('\n'); let h = 0; for (let k = 0; k < t.length; k++) h = (h * 31 + t.charCodeAt(k)) | 0; return l.length + ':' + h; };
    function keep() {
      if (mode !== 'tour' || name === 'journey' || !steps.length) return;
      const text = steps[i].x[L()], at = held() ? keptAt : talk && talk.el === $('#tcX2') ? sentenceStart(text, talk.pos) : stepSaid ? text.length : 0;
      sset('jjEx', { page: pageKey(), which: name, run, i, of: steps.length, sig: sig(steps), keptAt: at, lang: L(), playing, state: xs, away, at: Date.now() });
    }
    addEventListener('pagehide', () => { if (sget('jjEx', null)) keep(); });      // the place reached in the step, as the page is left. Not when the stored state was cleared meanwhile (reset, sign-out)
    function restore() {
      const k = sget('jjEx', null); if (!k || mode === 'tour') return false;
      const list = k.which === page && k.page === pageKey() && Date.now() - k.at < 6 * 36e5 ? pageSteps(k.which) : [];
      if (!list.length || list.length !== k.of || sig(list) !== k.sig || !(k.i >= 0 && k.i < list.length)) { sset('jjEx', 0); return false; }
      const dk = docked(); stopTalk(); point(null);
      if (dk) { panel.hidden = false; showTab('explain'); $('#jpExIntro').hidden = true; $('#jpExSlot').append(card); } else body.append(card);
      card.classList.toggle('is-docked', dk);
      steps = list; name = k.which; y0 = scrollY; opener = null; mode = 'tour'; exQa.textContent = ''; away = k.away && k.away.en ? k.away : false; run = k.run || Date.now().toString(36);
      hole.hidden = card.hidden = false; body.classList.add('touring'); body.dataset.tour = name; setState('tour');
      playing = false;
      show(k.i, { quiet: true, keptAt: k.lang === L() ? k.keptAt : 0 });
      if (!dk) { card.hidden = hole.hidden = true; stroke.hide(); showTab('ask'); openPanel(false); }     // on a phone a waiting explanation is the conversation sheet with its Continue bar
      return true;
    }
    const held = () => xs === 'interrupted' || xs === 'answering';
    function contSync() {
      const bar = $('#jpCont'); if (!bar) return; bar.hidden = !(mode === 'tour' && held());
      if (!bar.hidden) { $('#jpContT').innerHTML = (away ? T('span', `Opened in another tab: ${away.en}.`, `فُتح في تبويب آخر: ${away.ar}.`, 'jp-cont-away') : '') + T('span', `Explanation paused at part ${i + 1} of ${steps.length}`, `الشرح متوقف عند الجزء ${i + 1} من ${steps.length}`); UI.loc(bar); }   // what JAM opened elsewhere while this explanation waits; gone once it continues or ends
    }
    // the place to continue from: the start of the sentence that was being said, so no finished sentence is repeated and none is skipped
    const ABBR = /(^|[\s(«“"])(د|أ\.\s?د|Dr|Prof|Mr|Mrs|Ms|vs|No)\.$/;      // a title's full stop does not end a sentence
    const sentenceStart = (text, at) => { let st = 0; const re = /[.!?؟。]+["»”’)]*\s+/g; let m; while ((m = re.exec(text)) && m.index + m[0].length <= at) { if (!ABBR.test(text.slice(0, m.index + 1))) st = m.index + m[0].length; } return st; };
    const fig = $('#jamFig');
    const hole = document.createElement('div'); hole.className = 'tour-hole'; hole.hidden = true;
    const card = document.createElement('section'); card.className = 'tour-card'; card.hidden = true; card.setAttribute('role', 'dialog'); card.setAttribute('aria-labelledby', 'tcT');
    const PL = '<path d="M8 5.5v13l10.5-6.5z"/>', PA = '<path d="M9 5v14M15 5v14"/>';
    card.innerHTML = `<header class="tc-h"><span class="tc-who"><b>JAM</b><span id="tcKind"></span><span id="tcN"></span></span>
        <button type="button" class="jp-ib" id="tcVoice" aria-pressed="${prefs.voice}" aria-label="Voice narration" data-ar-label="التعليق الصوتي" title="Voice narration">${svg(VOL)}</button>
        <button type="button" class="jp-ib" id="tcX" aria-label="Exit" data-ar-label="خروج">${svg(X)}</button></header>
      <h2 id="tcT"></h2><p class="tc-x" id="tcX2" aria-live="polite"></p>
      <ol class="tc-dots" id="tcDots" aria-hidden="true"></ol>
      <footer class="tc-f"><button type="button" class="act" id="tcAsk">${T('span', 'Ask', 'اسأل')}</button><button type="button" class="act" id="tcSkip">${T('span', 'Skip', 'تخطٍّ')}</button><span class="tc-sp"></span>
        <button type="button" class="act tc-ic" id="tcBack" aria-label="Back" data-ar-label="السابق">${svg('<path d="M15 6l-6 6 6 6"/>', 'flip')}</button>
        <button type="button" class="act tc-ic" id="tcPlay" aria-label="Pause" data-ar-label="إيقاف مؤقت">${svg(PA, 'when-on')}${svg(PL, 'when-off')}</button>
        <button type="button" class="act primary" id="tcNext"></button></footer>
      <button type="button" class="act tc-exit" id="tcExit">${svg(X)}${T('span', 'Exit', 'خروج')}</button>`;
    body.append(hole, card);
    const vis = el => !!(el && el.getClientRects().length);
    const target = s => [s.sel, s.alt].filter(Boolean).map(x => $(x)).find(vis) || null;
    const dwell = t => Math.max(3800, Math.min(9500, t.split(/\s+/).length * 330));
    function place() {
      const s = steps[i], dk = docked(), el = dk && s.self ? null : target(s), phone = innerWidth <= 760, pad = 8, pr = dk ? panel.getBoundingClientRect() : null, rt = L() === 'ar';
      const minX = dk && rt ? pr.right + 6 : 4, maxX = dk && !rt ? pr.left - 6 : innerWidth - 4;
      hole.classList.toggle('is-none', !el);
      if (!el) { hole.style.cssText = dk ? `left:${(minX + maxX) / 2}px;top:42%;width:0;height:0` : 'left:50%;top:42%;width:0;height:0'; card.classList.toggle('is-center', !dk); card.style.cssText = ''; stroke.hide(); return; }
      card.classList.remove('is-center');
      const r = el.getBoundingClientRect(), x = Math.max(minX, r.left - pad), y = Math.max(4, r.top - pad), w = Math.max(0, Math.min(maxX, r.right + pad) - x), h = Math.max(0, Math.min(innerHeight - 4, r.bottom + pad) - y);
      hole.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${h}px`;
      if (dk) card.style.cssText = '';
      else if (phone) { card.style.cssText = ''; card.classList.toggle('at-top', r.top + r.height / 2 > innerHeight * .5); }
      else {
        const cw = card.offsetWidth, ch = card.offsetHeight, gap = 54, rtl = L() === 'ar'; let left, top;
        const sideEnd = rtl ? x - gap - cw : x + w + gap, sideStart = rtl ? x + w + gap : x - gap - cw, fits = v => v >= 12 && v + cw <= innerWidth - 12;
        if (h < innerHeight * .8 && (fits(sideEnd) || fits(sideStart))) { left = fits(sideEnd) ? sideEnd : sideStart; top = Math.max(12, Math.min(innerHeight - ch - 12, y + Math.min(40, h / 2) - 30)); }       // beside it
        else if (y + h + gap + ch <= innerHeight - 12) { top = y + h + gap; left = Math.max(12, Math.min(innerWidth - cw - 12, rtl ? x + w - cw - 40 : x + 40)); }                                       // below it
        else if (y - gap - ch >= 12) { top = y - gap - ch; left = Math.max(12, Math.min(innerWidth - cw - 12, rtl ? x + w - cw - 40 : x + 40)); }                                                       // above it
        else { top = innerHeight - ch - 24; left = rtl ? 24 : innerWidth - cw - 24; }                                                                                                                 // a section taller than the screen: sit in its corner
        card.style.cssText = `left:${left}px;top:${top}px`;
      }
      const f = s.self ? card.getBoundingClientRect() : fig.getBoundingClientRect();
      let to = { left: x, top: y, right: x + w, bottom: y + h, width: w, height: h };
      const fx = f.left + f.width / 2, fy = f.top + f.height / 2;
      if (!s.self && fx > x && fx < x + w && fy > y && fy < y + h) {          // the card sits over a tall section: point at that section's heading, or draw nothing
        const hd = [...el.querySelectorAll('h1, h2, h3')].map(n => n.getBoundingClientRect()).find(b => b.width && b.top > 70 && b.bottom < innerHeight - 8);
        to = hd ? { left: hd.left - 6, top: hd.top - 4, right: hd.right + 6, bottom: hd.bottom + 4, width: hd.width + 12, height: hd.height + 8 } : null;
      }
      if (to) stroke.draw(s.self ? { left: f.left + f.width / 2 - 14, top: f.top + f.height / 2 - 14, width: 28, height: 28 } : f, to, fresh); else stroke.hide();
      fresh = false;
    }
    const follow = ms => { const stop = performance.now() + ms; cancelAnimationFrame(raf); const f = () => { place(); if (performance.now() < stop) raf = requestAnimationFrame(f); }; f(); };
    const setPlaying = on => { playing = on; keep(); card.classList.toggle('is-playing', on); const b = $('#tcPlay'); b.setAttribute('aria-pressed', on ? 'true' : 'false'); b.setAttribute('aria-label', L() === 'ar' ? (on ? 'إيقاف مؤقت' : 'تشغيل') : (on ? 'Pause' : 'Play')); };
    function onward(ms) {                                 // after a step has been said in full: wait, then move on
      clearTimeout(auto); const at = i, last = i >= steps.length - 1; if (last && name === 'journey') return;
      auto = setTimeout(() => { if (!playing || mode !== 'tour' || i !== at || held()) return; if (last) end('done'); else show(i + 1); }, ms);
    }
    function narrate(from) {
      clearTimeout(auto); const text = steps[i].x[L()], t0 = performance.now(); stepSaid = false;
      const going = () => { if (xs === 'resuming') setX('explaining'); };
      sayText($('#tcX2'), text, () => { stepSaid = true; going(); if (!playing || mode !== 'tour' || held()) return; onward(performance.now() - t0 > 700 ? (i >= steps.length - 1 ? 1600 : 900) : dwell(text)); }, { from: from || 0, started: going });
      if (!talk || !voice.waiting) going();                 // no audio to wait for: the text is up, or the browser voice has begun
    }
    function interrupt() {                                 // the doctor typed or spoke. Stop the sound now; keep the step and the place in it.
      if (mode !== 'tour' || held()) return;
      const text = steps[i].x[L()];
      keptAt = talk && talk.el === $('#tcX2') ? sentenceStart(text, talk.pos) : stepSaid ? text.length : keptAt;
      clearTimeout(auto); cancelAnimationFrame(raf); stopTalk(); setPlaying(false); setX('interrupted');
      if (!docked()) { card.hidden = hole.hidden = true; stroke.hide(); showTab('ask'); openPanel(true); }     // on a phone the conversation sheet takes over until Continue
    }
    function resume() {                                    // Continue: from the kept place in the kept step
      if (mode !== 'tour' || !held()) return;
      away = false; stopTalk(); voice.stopListening(); input.value = '';       // a question still with JAM is not dropped: its answer arrives as text (deliver)
      setX('resuming');
      if (!docked()) { panel.hidden = true; launch.setAttribute('aria-expanded', 'false'); body.classList.remove('jam-open'); chat.open = false; persist(); card.hidden = hole.hidden = false; follow(UI.still ? 60 : 600); }
      setPlaying(!UI.still);
      const text = steps[i].x[L()];
      if (keptAt >= text.length) { $$('span', $('#tcX2')).forEach(s => s.classList.add('said')); stepSaid = true; setX('explaining'); if (playing) onward(prefs.voice ? 1200 : dwell(text)); }   // the step had been said in full: stay on it for a moment (as long as a read takes when there is no voice), then go on
      else narrate(keptAt);
      $('#tcPlay').focus({ preventScroll: true });
    }
    const CONT_EN = /^(ok(ay)? |alright |please |yes |now )*(continue|resume|go on|carry on|keep going|go ahead|proceed)( with)?( the| your)?( explanation| explaining| walkthrough| tour)?( please| jam)*$/, CONT_AR = /^(طيب |تمام |خلاص |يلا |اوكي |ماشي |شكرا |من فضلك )*(كمل|كملي|اكمل|استمر|تابع|واصل)( الشرح| شرح| الجوله| يا جام| جام| من فضلك| لو سمحت)*$/;
    const wantsContinue = t => { if (!held()) return false; const n = arn(t); return n.split(' ').length <= 6 && (CONT_EN.test(n) || CONT_AR.test(n)); };
    function leave(n) {                                   // the journey moves to another page: remember the step, then go
      jset({ i: n, state: 'active' }); stopTalk(); clearTimeout(auto);
      body.classList.add('journey-leave');
      setTimeout(() => { location.href = steps[n].page + '.html?journey=' + n + (q.has('still') ? '&still=1' : '') + (q.has('nostore') ? '&nostore=1' : '') + (q.has('as') ? '&as=' + q.get('as') : ''); }, UI.still ? 0 : 260);
    }
    function show(n, o) {
      const s = steps[n], quiet = !!(o && o.quiet);
      if (name === 'journey' && s.page !== page) return leave(n);
      if (held() || xs === 'resuming') { if (!docked()) { card.hidden = hole.hidden = false; } }
      i = n; fresh = true; keptAt = quiet ? o.keptAt || 0 : 0; if (!quiet) away = false; exDraw(); setX(quiet ? 'interrupted' : 'explaining'); const el = target(s), last = i === steps.length - 1;
      if (name === 'journey') jset({ i, state: 'active' });
      if (lit) lit.classList.remove('jam-lit'); lit = el; if (el) { if (JJ.motion) JJ.motion.show(el); el.classList.add('jam-lit'); }
      if (docked()) { homeFig(); body.classList.remove('tour-self'); panel.classList.toggle('is-lit', !!s.self); } else { (s.self ? launch : $('.tc-who', card)).prepend(fig); body.classList.toggle('tour-self', !!s.self); }
      if (el) { const r = el.getBoundingClientRect(), tall = r.height > innerHeight * .6; scrollTo({ top: Math.max(0, scrollY + r.top - (tall ? 96 : Math.max(96, (innerHeight - r.height) / 2 - (innerWidth <= 760 ? 70 : 0)))), behavior: UI.still ? 'auto' : 'smooth' }); }
      $('#tcKind').innerHTML = name === 'journey' ? T('span', 'Portal journey', 'جولة البوابة') : T('span', 'This page', 'هذه الصفحة');
      $('#tcN').innerHTML = T('span', (i + 1) + ' of ' + steps.length, (i + 1) + ' من ' + steps.length);
      $('#tcT').innerHTML = T('span', s.t.en, s.t.ar);
      $('#tcDots').innerHTML = steps.map((_, k) => `<li${k === i ? ' class="on"' : k < i ? ' class="done"' : ''}></li>`).join('');
      $('#tcBack').disabled = i === 0;
      $('#tcNext').innerHTML = last ? T('span', 'Done', 'تم') : T('span', 'Next', 'التالي');
      $('#tcSkip').hidden = last; $('#tcAsk').hidden = docked();
      UI.loc(card); setPlaying(playing);
      if (quiet) {                                           // back after a reload: the step's text, marked up to the kept place, and no sound
        clearTimeout(auto); const box = $('#tcX2'), text = s.x[L()]; box.textContent = ''; let pos = 0;
        text.split(/(\s+)/).forEach(w => { if (!w) return; if (/^\s+$/.test(w)) box.append(w); else { const sp = document.createElement('span'); sp.textContent = w; sp.dataset.at = pos; if (pos < keptAt) sp.classList.add('said'); box.append(sp); } pos += w.length; });
        stepSaid = keptAt >= text.length;
      } else narrate();
      follow(UI.still ? 60 : 900);
      clearTimeout(settle); settle = setTimeout(() => {                         // if the page moved under us (late images, an interrupted scroll), bring the element back
        if (mode !== 'tour' || i !== n || !el) return; const r = el.getBoundingClientRect();
        if (r.top < 60 || r.top > innerHeight * .75) scrollTo({ top: Math.max(0, scrollY + r.top - 96), behavior: 'auto' });
      }, UI.still ? 200 : 1400);
    }
    // a page's walkthrough is written from what the page shows now (explain.js); the fixed steps in tours.js are the fallback
    const pageSteps = which => ((JJ.explain && JJ.explain(which)) || JJ.tours[which] || []).filter(s => !s.sel || target(s));
    function start(which, at) {
      const list = which === 'journey' ? JJ.tours.journey : pageSteps(which);
      if (!list || !list.length) return false;
      const dk = docked(); if (mode === 'tour') end('left', true);
      closePanel(); stopTalk(); point(null); body.classList.remove('nav-open');
      if (dk) { panel.hidden = false; showTab('explain'); $('#jpExIntro').hidden = true; $('#jpExSlot').append(card); } else body.append(card);
      card.classList.toggle('is-docked', dk);
      steps = list; name = which; y0 = scrollY; opener = document.activeElement; mode = 'tour'; keptAt = 0; exQa.textContent = ''; run = Date.now().toString(36);
      hole.hidden = card.hidden = false; body.classList.add('touring'); body.dataset.tour = which; setState('tour');
      playing = !UI.still;
      show(Math.max(0, Math.min(list.length - 1, at || 0))); $('#tcNext').focus({ preventScroll: true });
      return true;
    }
    function end(how, keepScroll) {                       // how: done | skipped | left
      if (mode !== 'tour') return;
      stopTalk(); clearTimeout(auto); mode = ''; cancelAnimationFrame(raf); hole.hidden = card.hidden = true; stroke.hide(); setX('idle'); exQa.textContent = ''; keptAt = 0; away = false; sset('jjEx', 0);
      body.classList.remove('touring', 'tour-self'); delete body.dataset.tour; setState(''); panel.classList.remove('is-lit'); homeFig();
      const finished = how === 'done' && name !== 'journey';
      // completed: back to Ask, ready for a question. Left early: stay on Explain, where the walkthrough can be resumed.
      if (docked()) { $('#jpExIntro').hidden = false; exIntro(); showTab(finished || name === 'journey' ? 'ask' : 'explain'); }
      if (lit) lit.classList.remove('jam-lit'); lit = null;
      if (name === 'journey') { jset({ i, state: how }); if (how === 'done') UI.tell('That is the portal. JAM stays beside every page: Ask, or Explain this page.', 'هذه هي البوابة. يبقى جام إلى جانب كل صفحة: «اسأل» أو «اشرح هذه الصفحة».'); else UI.tell('You can replay the journey from JAM or from the footer.', 'يمكنك إعادة الجولة من جام أو من تذييل الصفحة.'); }
      else if (!keepScroll) scrollTo({ top: y0, behavior: UI.still ? 'auto' : 'smooth' });        // a walkthrough hands the page back exactly where it was
      if (opener && opener.focus && !keepScroll) opener.focus({ preventScroll: true });
      if (finished) { say('That is this page, start to finish. Ask me anything about it, or about anything else in the portal.', 'هذه هي الصفحة من أولها إلى آخرها. اسألني عن أي شيء فيها، أو عن أي شيء آخر في البوابة.'); if (!docked()) { showTab('ask'); openPanel(false); } input.focus({ preventScroll: true }); }
    }
    $('#tcNext').addEventListener('click', () => i === steps.length - 1 ? end('done') : show(i + 1));
    $('#tcBack').addEventListener('click', () => { if (i > 0) show(i - 1); });
    $('#tcX').addEventListener('click', () => end('left')); $('#tcExit').addEventListener('click', () => end('left')); $('#tcSkip').addEventListener('click', () => name === 'journey' ? end('skipped') : show(i + 1));
    $('#tcAsk').addEventListener('click', () => { interrupt(); input.focus({ preventScroll: true }); });                 // a question in the middle of the walkthrough: it waits, and Continue brings it back
    $('#tcPlay').addEventListener('click', () => {
      if (held()) return resume();
      if (playing) { setPlaying(false); clearTimeout(auto); if (talk && !talk.paused) pauseTalk(); }
      else { setPlaying(true); if (talk && talk.paused) pauseTalk(); else if (!talk) { if (i < steps.length - 1) auto = setTimeout(() => show(i + 1), 1200); else setPlaying(false); } }
    });
    $('#tcVoice').addEventListener('click', e => { setVoice(!prefs.voice); e.currentTarget.setAttribute('aria-pressed', prefs.voice); if (!held()) narrate(); });
    addEventListener('keydown', e => { if (mode !== 'tour' || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)) return; if (e.key === 'Escape') end('left'); else if (e.key === 'ArrowRight') (L() === 'ar' ? $('#tcBack') : $('#tcNext')).click(); else if (e.key === 'ArrowLeft') (L() === 'ar' ? $('#tcNext') : $('#tcBack')).click(); else if (e.key === ' ' && document.activeElement === body) { e.preventDefault(); $('#tcPlay').click(); } });
    addEventListener('scroll', () => { if (mode === 'tour') place(); }, { passive: true });
    addEventListener('resize', () => { if (mode === 'tour') place(); });
    setInterval(() => { if (mode === 'tour') place(); }, 600);                 // images that load late move the page: keep the spotlight on its element
    UI.onLang(() => { if (mode === 'tour') show(i); });
    const context = () => { const s = steps[i], l = L(), text = s.x[l]; return { n: i + 1, of: steps.length, title: s.t[l], text: text.slice(0, 1500), said: text.slice(0, Math.min(keptAt, 1500)), done: steps.slice(0, i).map(d => d.t[l]).slice(-20) }; };
    return { start, end, restore, tag, shows, opened(what) { if (mode === 'tour') { away = what && what.en ? what : ANY; contSync(); keep(); } }, get away() { return away; }, list: pageSteps, get on() { return mode === 'tour'; }, interrupt, resume, wantsContinue, context, get state() { return xs; }, get held() { return held(); }, get step() { return i; }, get keptAt() { return keptAt; },
      answering() { if (mode === 'tour') setX('answering'); }, answered() { if (mode === 'tour' && xs === 'answering') setX('interrupted'); } };
  })();

  // in conversation: when a reply is about something on this page, the same stroke runs from the launcher to it (desktop; on a phone the panel covers the page)
  let pointed = null;
  function point(sel) {
    if (pointed) pointed.classList.remove('jam-lit', 'jam-ring'); pointed = null; stroke.hide();
    const el = sel && innerWidth > 760 && $(sel); if (!el || !el.getClientRects().length) return;
    pointed = el; el.classList.add('jam-lit', 'jam-ring'); if (JJ.motion) JJ.motion.show(el);
    const r0 = el.getBoundingClientRect(); if (r0.top < 90 || r0.top > innerHeight * .7) scrollTo({ top: Math.max(0, scrollY + r0.top - 110), behavior: UI.still ? 'auto' : 'smooth' });
    const upd = fresh => { if (pointed !== el) return; const r = el.getBoundingClientRect(), w = Math.min(r.right, panel.hidden ? innerWidth : panel.getBoundingClientRect().left - 8); stroke.draw($('#jamFig').getBoundingClientRect(), { left: r.left, top: Math.max(r.top, 80), right: w, bottom: Math.min(r.bottom, innerHeight), width: w - r.left, height: r.height }, fresh); };
    let n = 0; const tick = () => { if (pointed !== el) return; upd(n === 0); if (n++ < 50) requestAnimationFrame(tick); }; tick();
    addEventListener('scroll', () => upd(false), { passive: true });
  }

  // ================================================================== JAM's welcome: the first visit
  // Not the portal journey (a tour across the pages) and not Explain this page (a walkthrough of one page). This is JAM introducing
  // himself, once: the home page dims, the mark comes forward, and six sentences appear as they are said. The voice is the same
  // ElevenLabs voice as everywhere else and needs one press to start (browsers keep sound off until then); without it, or if it fails,
  // the welcome continues as text and says so. It ends by offering the journey; the doctor can interrupt with a question at any point.
  const wkey = JJ.auth.key('jjWelcome');
  const welcome = (() => {
    let on = false, i = 0, playing = true, mute = false, stage = '', t = 0, tm = 0, opener = null, B = [];
    const PLw = '<path d="M8 5.5v13l10.5-6.5z"/>', PAw = '<path d="M9 5v14M15 5v14"/>';
    const el = document.createElement('section'); el.className = 'wl'; el.id = 'jamWelcome'; el.hidden = true; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'wlT');
    el.innerHTML = `<div class="wl-top"><span class="wl-k"><b>JAM</b>${T('span', 'Welcome', 'ترحيب')}</span>
        <button type="button" class="wl-b" id="wlVoice" aria-pressed="false">${svg(VOL)}${T('span', 'Hear JAM', 'استمع إلى جام', 'when-off')}${T('span', 'Voice on', 'الصوت يعمل', 'when-on')}</button>
        <button type="button" class="wl-b wl-x" id="wlExit" aria-label="Exit the welcome" data-ar-label="الخروج من الترحيب">${svg(X)}</button></div>
      <div class="wl-stage"><div class="wl-mark" id="wlMark"><i class="wl-halo" aria-hidden="true"></i><i class="wl-halo h2" aria-hidden="true"></i></div>
        <div class="wl-say"><h2 class="vh" id="wlT" data-ar="ترحيب جام">JAM’s welcome</h2><div class="wl-lines" id="wlLines" aria-live="polite"></div>
          <ul class="wl-counts" id="wlCounts" hidden></ul>
          <div class="wl-offer" id="wlOffer" hidden><button type="button" class="act primary" id="wlGuide">${T('span', 'Guide me through the portal', 'خذني في جولة داخل البوابة')}</button><button type="button" class="act" id="wlOwn">${T('span', 'Explore on my own', 'سأستكشف بنفسي')}</button></div>
          <p class="wl-note" id="wlNote" role="status" hidden></p></div></div>
      <div class="wl-bar"><form class="wl-ask" id="wlAsk"><button type="button" class="wl-b" id="wlMic" aria-label="Speak to JAM" data-ar-label="تحدّث إلى جام">${svg(MIC)}</button><label class="vh" for="wlIn" data-ar="قاطع جام بسؤال">Interrupt JAM with a question</label><input id="wlIn" type="text" placeholder="Interrupt me with a question" data-ar-placeholder="قاطعني بسؤال" autocomplete="off" enterkeyhint="send"><button type="submit" class="wl-b" aria-label="Send" data-ar-label="إرسال">${svg(SEND, 'flip')}</button></form>
        <div class="wl-ctl"><button type="button" class="wl-b" id="wlPlay" aria-pressed="true">${svg(PAw, 'when-on')}${svg(PLw, 'when-off')}${T('span', 'Pause', 'إيقاف مؤقت', 'when-on')}${T('span', 'Play', 'تشغيل', 'when-off')}</button><button type="button" class="wl-b" id="wlReplay">${T('span', 'Replay', 'إعادة')}</button><button type="button" class="wl-b" id="wlSkip">${T('span', 'Skip', 'تخطٍّ')}</button></div>
        <ol class="wl-dots" id="wlDots" aria-hidden="true"></ol></div>`;
    body.append(el);
    const box = $('#wlLines', el), vb = $('#wlVoice', el), pb = $('#wlPlay', el), inp = $('#wlIn', el);
    const beats = () => { const u = JJ.auth.user, N = { p: products.length, a: areas.length, l: lives.length, r: recs.length, w: news.length };
      return [
        { en: `Welcome${u ? ', ' + u.first : ''}. You have just stepped into the Jamjoom Pharma HCP Portal.`, ar: `مرحبًا${u ? ' ' + u.first : ''}. لقد دخلت الآن بوابة جمجوم فارما للممارسين الصحيين.` },
        { en: 'I am JAM. I stay beside every page here: I find what you are looking for, explain what a page is showing, and take you where you want to go.', ar: 'أنا جام. أبقى إلى جانب كل صفحة هنا: أجد ما تبحث عنه، وأشرح ما تعرضه الصفحة، وآخذك إلى حيث تريد.' },
        { en: 'I connect your experience across Products, Sessions and Webinars, Recordings and News, so one question reaches all of them.', ar: 'أربط تجربتك عبر المنتجات، والجلسات والندوات، والتسجيلات، والأخبار، فيصل سؤال واحد إليها جميعًا.' },
        { en: `I also know where you are. This is the home page, and behind it the portal holds ${N.p} products in ${N.a} therapeutic areas, ${N.l} live sessions, ${N.r} recordings and ${N.w} news items. On any page, I start from what that page is showing.`, ar: `وأعرف أين أنت. هذه الصفحة الرئيسية، وخلفها تضم البوابة ${N.p} منتجًا في ${N.a} مجالًا علاجيًا، و${N.l} جلسات مباشرة، و${N.r} تسجيلات، و${N.w} خبرًا. وفي أي صفحة أبدأ مما تعرضه تلك الصفحة.`, counts: [[N.p, 'Products', 'منتجات'], [N.l, 'Live sessions', 'جلسات مباشرة'], [N.r, 'Recordings', 'تسجيلات'], [N.w, 'News', 'أخبار']] },
        { en: 'Ask me in your own words, typed or spoken, in Arabic or in English. Medical questions I do not answer myself: I point you to the prescribing information and to Medical Information.', ar: 'اسألني بكلماتك، كتابةً أو صوتًا، بالعربية أو بالإنجليزية. أما الأسئلة الطبية فلا أجيب عنها بنفسي: أدلّك على نشرة الوصف وعلى قسم المعلومات الطبية.' },
        { en: 'Shall I guide you through the portal? It takes about two minutes, and you can leave at any point.', ar: 'هل أصحبك في جولة داخل البوابة؟ تستغرق نحو دقيقتين، ويمكنك المغادرة في أي لحظة.' },
      ]; };
    const voiceOn = () => prefs.voice && !mute;
    const sync = () => { vb.setAttribute('aria-pressed', voiceOn() ? 'true' : 'false'); pb.setAttribute('aria-pressed', playing ? 'true' : 'false'); };
    function note(err) {
      mute = true; sync(); const n = $('#wlNote', el);
      n.innerHTML = err === 'not-allowed' ? T('span', 'Your browser keeps sound off until you press a button. Press “Hear JAM” to listen. The welcome continues as text.', 'يُبقي متصفحك الصوت متوقفًا إلى أن تضغط زرًا. اضغط «استمع إلى جام» لتسمعه. يستمر الترحيب نصًا.') : T('span', 'JAM’s voice is not available right now, so the welcome continues as text.', 'صوت جام غير متاح الآن، لذلك يستمر الترحيب نصًا.');
      n.hidden = false; UI.loc(n);
    }
    function go(n) {
      clearTimeout(t); clearInterval(tm); stopTalk(); if (!on) return;
      i = n; stage = 'saying'; const b = B[n], text = b[L()], last = n === B.length - 1;
      $$('.wl-line', box).forEach(p => { if (+p.dataset.k >= n) p.remove(); else p.classList.remove('is-now'); }); while (box.children.length > 2) box.firstChild.remove();   // saying a sentence again replaces it
      const p = document.createElement('p'); p.className = 'wl-line is-now'; p.dir = 'auto'; p.dataset.k = n; box.append(p);
      const cn = $('#wlCounts', el); cn.hidden = !b.counts; if (b.counts) { cn.innerHTML = b.counts.map(c => `<li><b>${c[0]}</b>${T('span', c[1], c[2])}</li>`).join(''); UI.loc(cn); }
      $('#wlOffer', el).hidden = !last;
      $('#wlDots', el).innerHTML = B.map((_, k) => `<li${k === n ? ' class="on"' : k < n ? ' class="done"' : ''}></li>`).join('');
      const done = () => { if (!on || i !== n) return; stage = last ? 'end' : 'gap'; if (last) return; if (playing) t = setTimeout(() => go(n + 1), UI.still ? 0 : voiceOn() ? 500 : 1500); };
      if (voiceOn()) return void sayText(p, text, done, { failed: note });
      const spans = []; text.split(/(\s+)/).forEach(w => { if (!w) return; if (/^\s+$/.test(w)) p.append(w); else { const s = document.createElement('span'); s.textContent = w; p.append(s); spans.push(s); } });
      if (UI.still) { spans.forEach(s => s.classList.add('said')); return done(); }
      let k = 0; tm = setInterval(() => { if (!playing) return; if (k < spans.length) { spans[k++].classList.add('said'); UI.beat(5); } else { clearInterval(tm); done(); } }, 85);
    }
    function start() {
      if (on) return; if (mode === 'tour') tour.end('left', true); if (!docked()) closePanel(); point(null); stopTalk();
      opener = document.activeElement; on = true; mute = false; playing = true; B = beats(); box.textContent = ''; $('#wlNote', el).hidden = true; inp.value = '';
      el.hidden = false; body.classList.add('wl-on'); $('#wlMark', el).append($('#jamFig')); UI.loc(el); sync();
      requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('is-on')));
      t = setTimeout(() => go(0), UI.still ? 0 : 1100); vb.focus({ preventScroll: true });
    }
    function close(how) {                                  // how: guide | own | left | asked
      if (!on) return; on = false; clearTimeout(t); clearInterval(tm); stopTalk();
      el.classList.remove('is-on'); el.hidden = true; body.classList.remove('wl-on'); homeFig(); setState('');
      UI.set(wkey, JSON.stringify({ state: how })); if (!jget()) jset({ i: 0, state: 'skipped' });        // seen once: neither the welcome nor the journey starts by itself again
      if (how === 'guide') tour.start('journey', 0); else if (how !== 'asked' && opener && opener.focus) opener.focus({ preventScroll: true });
    }
    pb.addEventListener('click', () => {
      if (playing) { playing = false; clearTimeout(t); if (talk && !talk.paused) pauseTalk(); }
      else { playing = true; if (talk && talk.paused) pauseTalk(); else if (stage === 'gap') go(i + 1); }
      sync();
    });
    vb.addEventListener('click', () => { if (voiceOn()) setVoice(false); else { mute = false; $('#wlNote', el).hidden = true; setVoice(true); } playing = true; sync(); go(i); });   // a press: the browser now allows sound
    $('#wlReplay', el).addEventListener('click', () => { playing = true; sync(); box.textContent = ''; go(0); });
    $('#wlSkip', el).addEventListener('click', () => { playing = true; sync(); go(B.length - 1); });
    $('#wlExit', el).addEventListener('click', () => close('left'));
    $('#wlOwn', el).addEventListener('click', () => close('own'));
    $('#wlGuide', el).addEventListener('click', () => close('guide'));
    inp.addEventListener('input', () => { if (playing) pb.click(); });                                     // typing interrupts: JAM stops where he is
    $('#wlAsk', el).addEventListener('submit', e => { e.preventDefault(); const v = inp.value.trim(); if (!v) return; close('asked'); showTab('ask'); openPanel(false); send(v, false); });
    $('#wlMic', el).addEventListener('click', () => { close('asked'); showTab('ask'); openPanel(false); mic.click(); });
    el.addEventListener('keydown', e => {
      if (e.key === 'Escape') { e.preventDefault(); return close('left'); }
      if (e.key !== 'Tab') return; const f = $$('button, input', el).filter(x => x.getClientRects().length), a = f[0], z = f[f.length - 1];
      if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
    });
    UI.onLang(() => { if (on) go(i); });
    return { start, close, get on() { return on; }, get step() { return i; }, get seen() { return !!UI.get(wkey); } };
  })();

  JJ.jam = { welcome, open: () => { showTab('ask'); openPanel(true); }, ask: text => { if (mode === 'tour') tour.end('left', true); showTab('ask'); openPanel(false); send(text, false); }, explain: () => pickTab('explain'), get docked() { return docked(); }, close: closePanel, quiet: stopTalk, send, tour, orchestrate, point, voice: { canListen: voice.canListen, canSpeak: voice.canSpeak, hasVoice: voice.hasVoice } };
  addEventListener('pagehide', () => { voice.stop(); voice.stopListening(); });

  // ---- arriving on a page ----
  // docked on a desktop: the panel is part of the page layout and is always there. Below that width it is a sheet behind the launcher.
  function applyDock() { const dk = docked(); if (mode === 'tour') tour.end('left', true); body.classList.toggle('jam-docked', dk); homeFig(); if (dk) { panel.hidden = false; body.classList.remove('jam-open'); if (!log.childElementCount) draw(); log.scrollTop = log.scrollHeight; } else { panel.hidden = !chat.open || !log.childElementCount; body.classList.toggle('jam-open', !panel.hidden); } sugSync(); }
  applyDock(); DOCK.addEventListener('change', applyDock);
  document.addEventListener('jj:view', () => { if (mode === 'tour') tour.end('left', true); if (tab === 'explain') exIntro(); });
  const J = q.get('journey'), js = jget();
  if (J != null) setTimeout(() => tour.start('journey', J === 'restart' ? 0 : +J || 0), UI.still ? 60 : 500);
  else if (q.has('welcome')) setTimeout(() => welcome.start(), UI.still ? 60 : 400);
  else if (q.has('tour')) setTimeout(() => tour.start(page), 300);
  else if (q.has('ask')) { openPanel(false); if (q.get('ask')) send(q.get('ask'), false); }
  else if (sget('jjEx', null)) setTimeout(() => tour.restore(), UI.still ? 60 : 350);                             // an explanation that was running here when the page was reloaded: back at its step, paused
  else if (sget('jjCarry', 0)) { sset('jjCarry', 0); openPanel(false); }                                              // the conversation stays open only when JAM itself brought the doctor here
  else if (page === 'home' && UI.store && !UI.still && !js && !welcome.seen) setTimeout(() => { if (!tour.on && (docked() || panel.hidden) && body.dataset.mode === 'page' && !chat.msgs.length) welcome.start(); }, 900);   // the first visit only: JAM's welcome, which ends by offering the portal journey
})();
