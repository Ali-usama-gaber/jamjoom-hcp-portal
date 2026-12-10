/* Accounts: identity, session, roles and the doctor's own data. Loaded before engine.js so every other part reads one source of truth.

   TWO LAYERS
     JJ.api    the account service, as the portal calls it. Every method maps to one endpoint of the real service (named beside it).
               In this prototype the adapter below keeps the data in this browser. Swapping the adapter for fetch() calls is the whole integration.
     JJ.auth   a read-only snapshot of who is signed in, used synchronously by the engine, the page templates and JAM:
               user, role, can(level), key(name).

   ROLES     guest < hcp (registered, e-mail confirmed) < verified (HCP status confirmed by Jamjoom) < admin
   ACCESS    every content record carries access: public | member | verified. can(level) is the only permission check in the portal.

   WHAT IS REAL HERE: the flows, validation, password hashing (PBKDF2-SHA256, per-user salt), code expiry, attempt limits, session expiry, per-user data.
   WHAT IS NOT: there is no server. Nothing is e-mailed (codes are shown on screen, labelled), and a browser cannot enforce permissions:
   in production the service enforces access on every request and this file only reflects its answers. */
(() => {
  const JJ = window.JJ, q = new URLSearchParams(location.search);
  // ---- this tab ----
  // JAM's conversation and its context belong to one tab. A browser copies sessionStorage into a tab opened from another one, so
  // storage alone cannot tell two tabs apart. The tab's own id lives in window.name: it stays while the doctor moves between pages
  // in the tab and through a reload, and it is empty in a new tab. Tab state is stored under a key that carries the id, and
  // anything copied in from another tab (or left by an older build, without an id) is dropped on arrival.
  const TAB_KEYS = /^jj(Chat|Ctx|Carry|Ex)(@|$)/;
  JJ.tab = (() => {
    let id = '', fresh = false;
    try { if (/^jjt-[a-z0-9]{8,}$/.test(window.name)) id = window.name; } catch (e) {}
    if (!id) { fresh = true; id = 'jjt-' + Array.from(crypto.getRandomValues(new Uint32Array(2)), n => n.toString(36)).join('').padStart(8, '0'); try { window.name = id; } catch (e) {} }
    try { Object.keys(sessionStorage).filter(k => TAB_KEYS.test(k) && !k.endsWith('@' + id)).forEach(k => sessionStorage.removeItem(k)); } catch (e) {}
    const mint = () => 'jjt-' + Array.from(crypto.getRandomValues(new Uint32Array(2)), n => n.toString(36)).join('').padStart(8, '0');
    const tab = { id, fresh, copy: false, key: k => k + '@' + tab.id };
    // Safety net. Chrome gives a duplicated tab an empty window.name, so a duplicate is a new tab like any other. A browser that
    // copies the name would start the duplicate with this tab's id. Tabs announce their id on a channel; when two live pages hold
    // the same one, the younger page takes a new id and moves the state it was given (its own copy) under it. The copied
    // conversation loses its saved-conversation id, so saving in one tab can never write over the other's.
    function rekey() {
      const old = tab.id, now = mint();
      try { Object.keys(sessionStorage).filter(k => TAB_KEYS.test(k) && k.endsWith('@' + old)).forEach(k => {
        let v = sessionStorage.getItem(k); if (/^jjChat@/.test(k)) { try { const o = JSON.parse(v); delete o.id; v = JSON.stringify(o); } catch (e) {} }
        sessionStorage.setItem(k.slice(0, k.length - old.length) + now, v); sessionStorage.removeItem(k); }); } catch (e) {}
      tab.id = now; tab.copy = true; try { window.name = now; } catch (e) {}
      document.dispatchEvent(new CustomEvent('jj:tab'));
    }
    try {
      const me = Math.random().toString(36).slice(2), born = performance.timeOrigin; let bc = null;
      const hello = () => { if (bc) bc.postMessage({ id: tab.id, me, born }); };
      const open = () => { if (bc) return; bc = new BroadcastChannel('jjTab');
        bc.onmessage = e => { const m = e.data || {}; if (m.id !== tab.id || m.me === me) return; if (m.born < born || (m.born === born && m.me < me)) rekey(); else hello(); };
        hello(); };
      open();
      addEventListener('pagehide', () => { if (bc) { bc.close(); bc = null; } });      // a page kept for Back does not listen
      addEventListener('pageshow', e => { if (e.persisted) open(); });
    } catch (e) {}
    return tab;
  })();
  const LS = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
    del(k) { try { localStorage.removeItem(k); } catch (e) {} },
  };
  const MIN = 60e3, ITER = 150000, RANK = { guest: 0, hcp: 1, verified: 2, admin: 3 }, LEVEL = { public: 0, member: 1, verified: 2 };
  const err = (code, en, ar) => Object.assign(new Error(en), { code, en, ar });
  const b64 = u => btoa(String.fromCharCode(...u)), b64d = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const rid = n => [...crypto.getRandomValues(new Uint8Array(n))].map(b => b.toString(16).padStart(2, '0')).join('');
  const code6 = () => String(crypto.getRandomValues(new Uint32Array(1))[0] % 1e6).padStart(6, '0');
  const normEmail = e => String(e || '').trim().toLowerCase();
  const okEmail = e => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);

  // Demonstration accounts: not real people. They exist so each role can be reviewed without creating an account.
  const NOTIFY = { sessions: true, content: true, news: false };
  const DEMO = [
    { id: 'demo-verified', email: 'verified.hcp@example.test', first: 'Demo', last: 'Verified HCP', role: 'hcp', verification: { status: 'verified' }, sampleActivity: true },
    { id: 'demo-hcp', email: 'registered.hcp@example.test', first: 'Demo', last: 'Registered HCP', role: 'hcp', verification: { status: 'not_submitted' } },
    { id: 'demo-admin', email: 'administrator@example.test', first: 'Demo', last: 'Administrator', role: 'admin', verification: { status: 'verified' } },
  ].map(u => Object.assign({ emailVerified: true, demo: true, profession: '', specialty: '', country: '', workplace: '', lang: '', notifications: Object.assign({}, NOTIFY), createdAt: JJ.now - 90 * JJ.day }, u));

  // Demonstration sign-in details, shown on the sign-in page. One shared test password, valid for the demonstration accounts only.
  const DEMO_PASS = 'Demo-Portal-2026';
  // What each demonstration account starts with (sample data): saved items, followed areas, opened items, journey state.
  // The registered account and the guest start as first-time visitors; the verified account and the administrator as returning ones.
  const ago = (d, h) => JJ.now - d * JJ.day - (h || 0) * 36e5;
  const SEED_V = '2026-12-08c';
  const SEED = {
    'demo-verified': { saved: ['p588', 'p2347', 'p873', 'r-1', 'w-1', 'r-5', 'n3227', 'n3169'], prefs: { on: true, interests: ['a-ophthalmic-solutions', 'a-cardiovascular-health'] }, journey: true },
    'demo-hcp': { saved: ['p2307', 'p2315', 'w-2', 'n3237'], prefs: { on: true, interests: ['a-dermatology-products'] },
      events: [['view', 'p2307', 9], ['view', 'p2307', 2], ['view', 'p2315', 6], ['view', 'a-dermatology-products', 6], ['view', 'w-2', 4], ['watch', 'r-3', 3, .4], ['view', 'n3237', 1]] },
    'demo-admin': { saved: ['p2353', 'r-5'], prefs: { on: false, interests: [] }, journey: true },
  };
  const ids = new Set(JJ.entities.map(e => e.id));
  function seed(force) {
    if (q.has('nostore') || (!force && LS.get('jjDemoSeed', '') === SEED_V)) return;
    Object.keys(SEED).forEach(id => {
      const x = SEED[id], k = n => 'jj.u.' + id + '.' + n;
      LS.set(k('jjSaved'), x.saved.filter(i => ids.has(i)));
      LS.set(k('jjPrefs'), x.prefs);
      LS.set(k('jjEvents'), (x.events || []).filter(e => ids.has(e[1])).map(e => Object.assign({ kind: e[0], id: e[1], at: ago(e[2], 3), sample: true }, e[3] ? { progress: e[3] } : {})));
      LS.del(k('jjConvos'));
      try { if (x.journey) localStorage.setItem(k('jjJourney'), JSON.stringify({ i: 0, state: 'done' })); else localStorage.removeItem(k('jjJourney')); } catch (e) {}
    });
    LS.set('jjDemoSeed', SEED_V);
  }
  seed(false);

  const db = () => { const d = LS.get('jjAccounts', null) || { users: {}, codes: {}, fails: {} }; DEMO.forEach(u => { if (!d.users[u.id]) d.users[u.id] = u; }); return d; };
  const save = d => LS.set('jjAccounts', d);
  const byEmail = (d, email) => Object.values(d.users).find(u => u.email === email);
  const pub = u => { if (!u) return null; const o = Object.assign({}, u); delete o.pass; return o; };
  const roleOf = u => !u ? 'guest' : u.role === 'admin' ? 'admin' : u.verification && u.verification.status === 'verified' ? 'verified' : 'hcp';

  // ---- session ----
  // ?as=guest|hcp|verified|admin shows a role for review without signing in (nothing is stored); ?nostore keeps a page from reading the session.
  const AS = { hcp: 'demo-hcp', verified: 'demo-verified', admin: 'demo-admin' };
  function current() {
    const d = db();
    if (q.has('as')) return AS[q.get('as')] ? d.users[AS[q.get('as')]] : null;
    if (q.has('nostore')) return null;
    const s = LS.get('jjSession', null);
    if (!s || s.exp < Date.now() || !d.users[s.uid]) { if (s) LS.del('jjSession'); return null; }
    return d.users[s.uid];
  }
  const open = (u, keep) => LS.set('jjSession', { uid: u.id, sid: rid(16), exp: Date.now() + (keep ? 30 * 24 * 60 : 8 * 60) * MIN });
  const me = current();
  const role = roleOf(me);
  const key = k => me ? 'jj.u.' + me.id + '.' + k : k;      // a signed-in doctor's data never mixes with the device's guest data
  JJ.auth = {
    user: pub(me), role, signedIn: !!me, key, LEVEL,
    can: level => RANK[role] >= (LEVEL[level || 'public'] || 0),
    needs: level => level === 'verified' ? 'verified' : 'member',
    initials: me ? ((me.first || '?')[0] + (me.last || '')[0]).toUpperCase() : '',
    // only same-site page addresses are accepted as a return address
    safeNext: n => /^[a-z-]+\.html(\?[^#\s]*)?(#[\w-]*)?$/i.test(n || '') ? n : 'home.html',
    demo: DEMO.map(pub), demoPass: DEMO_PASS,
  };

  async function derive(password, salt, iter) {
    if (!(window.crypto && crypto.subtle)) throw err('insecure_context', 'This browser cannot protect a password on this address. Accounts need a secure (https or localhost) address.', 'لا يستطيع هذا المتصفح حماية كلمة المرور على هذا العنوان. تحتاج الحسابات إلى عنوان آمن.');
    const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
    return b64(new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter }, k, 256)));
  }
  async function setPass(u, password) { const salt = crypto.getRandomValues(new Uint8Array(16)); u.pass = { salt: b64(salt), iter: ITER, hash: await derive(password, salt, ITER) }; }
  const sameHash = (a, b) => { if (a.length !== b.length) return false; let x = 0; for (let i = 0; i < a.length; i++) x |= a.charCodeAt(i) ^ b.charCodeAt(i); return x === 0; };
  function checkPassword(p, email) {
    if (typeof p !== 'string' || p.length < 10) throw err('weak_password', 'Use at least 10 characters.', 'استخدم 10 أحرف على الأقل.');
    if (p.length > 128) throw err('weak_password', 'Use 128 characters or fewer.', 'استخدم 128 حرفًا أو أقل.');
    const local = normEmail(email).split('@')[0];
    if (local.length > 3 && p.toLowerCase().includes(local)) throw err('weak_password', 'The password must not contain your e-mail name.', 'يجب ألا تحتوي كلمة المرور على اسم بريدك الإلكتروني.');
  }
  function issue(d, email, kind) { const c = code6(); d.codes[email] = { kind, code: c, exp: Date.now() + 15 * MIN, tries: 0 }; return c; }
  function redeem(d, email, kind, code) {
    const c = d.codes[email], bad = err('bad_code', 'That code is not right or has expired. Request a new one.', 'الرمز غير صحيح أو انتهت صلاحيته. اطلب رمزًا جديدًا.');
    if (!c || c.kind !== kind || c.exp < Date.now()) throw bad;
    if (++c.tries > 5) { delete d.codes[email]; save(d); throw bad; }
    if (c.code !== String(code || '').trim()) { save(d); throw bad; }
    delete d.codes[email];
  }
  const need = () => { const d = db(), u = me && d.users[me.id]; if (!u) throw err('signed_out', 'Please sign in again.', 'سجّل الدخول مرة أخرى.'); return [d, u]; };
  const PROFILE = ['first', 'last', 'profession', 'specialty', 'country', 'workplace'];
  const clean = s => String(s == null ? '' : s).replace(/[<>]/g, '').trim().slice(0, 120);

  JJ.api = {
    // POST /auth/sign-up
    async signUp(f) {
      const email = normEmail(f.email);
      if (!okEmail(email)) throw err('bad_email', 'Enter a valid e-mail address.', 'أدخل بريدًا إلكترونيًا صحيحًا.');
      if (!clean(f.first) || !clean(f.last)) throw err('missing', 'Enter your first and last name.', 'أدخل اسمك الأول واسم العائلة.');
      if (!f.hcpDeclared) throw err('not_hcp', 'This portal is for healthcare professionals. Confirm that you are one to continue.', 'هذه البوابة للممارسين الصحيين. أكّد أنك منهم للمتابعة.');
      if (!f.terms) throw err('terms', 'Accept the terms of use and privacy notice to continue.', 'وافق على شروط الاستخدام وإشعار الخصوصية للمتابعة.');
      checkPassword(f.password, email);
      const d = db();
      // An address that already has an account gets the same answer and no new code, so the form cannot be used to find out who is registered.
      if (byEmail(d, email)) return { email, devCode: null };
      const u = { id: 'u-' + rid(8), email, emailVerified: false, role: 'hcp', lang: f.lang || 'en', notifications: Object.assign({}, NOTIFY), verification: { status: 'not_submitted' }, hcpDeclaredAt: Date.now(), termsAcceptedAt: Date.now(), createdAt: Date.now(), consentActivity: !!f.consentActivity };
      PROFILE.forEach(k => { u[k] = clean(f[k]); });
      await setPass(u, f.password);
      d.users[u.id] = u; const devCode = issue(d, email, 'verify'); save(d);
      return { email, devCode };      // devCode exists only because nothing is e-mailed in the prototype
    },
    // POST /auth/verify-email
    async verifyEmail({ email, code }) {
      email = normEmail(email); const d = db(), u = byEmail(d, email);
      redeem(d, email, 'verify', code);
      if (!u) throw err('bad_code', 'That code is not right or has expired. Request a new one.', 'الرمز غير صحيح أو انتهت صلاحيته. اطلب رمزًا جديدًا.');
      u.emailVerified = true; save(d); open(u, false);
      LS.set('jj.u.' + u.id + '.jjPrefs', { on: !!u.consentActivity, interests: [] });
      return { user: pub(u) };
    },
    // POST /auth/verify-email/resend
    async resendCode({ email }) { email = normEmail(email); const d = db(), u = byEmail(d, email); let devCode = null; if (u && !u.emailVerified) { devCode = issue(d, email, 'verify'); save(d); } return { devCode }; },
    // POST /auth/sign-in
    async signIn({ email, password, keep }) {
      email = normEmail(email); const d = db(), u = byEmail(d, email), f = d.fails[email] || { n: 0, until: 0 };
      const bad = err('invalid_credentials', 'The e-mail or password is not right.', 'البريد الإلكتروني أو كلمة المرور غير صحيحة.');
      if (f.until > Date.now()) throw err('locked', 'Too many attempts. Try again in a few minutes, or reset your password.', 'محاولات كثيرة. حاول بعد بضع دقائق أو أعد تعيين كلمة المرور.');
      const ok = u && u.demo ? password === DEMO_PASS : u && u.pass && sameHash(await derive(password || '', b64d(u.pass.salt), u.pass.iter), u.pass.hash);
      if (!ok) { f.n++; if (f.n >= 5) { f.until = Date.now() + 5 * MIN; f.n = 0; } d.fails[email] = f; save(d); throw bad; }
      delete d.fails[email];
      if (!u.emailVerified) { const devCode = issue(d, email, 'verify'); save(d); throw Object.assign(err('email_unverified', 'Confirm your e-mail address first.', 'أكّد بريدك الإلكتروني أولًا.'), { email, devCode }); }
      save(d); open(u, keep); return { user: pub(u) };
    },
    // prototype only: put the demonstration back as it started. Removes every account made in this browser, every saved item,
    // preference, conversation and journey state, then restores the demonstration accounts and their sample data. The language choice is kept.
    async resetDemo() {
      try {
        Object.keys(localStorage).filter(k => /^jj/.test(k)).forEach(k => localStorage.removeItem(k));
        Object.keys(sessionStorage).filter(k => /^jj/.test(k)).forEach(k => sessionStorage.removeItem(k));
      } catch (e) {}
      seed(true);
    },
    // prototype only: enter as a demonstration account. There is no such call in production.
    async signInDemo(id) { const u = db().users[id]; if (!u || !u.demo) throw err('missing', 'Unknown demonstration account.', 'حساب توضيحي غير معروف.'); open(u, false); return { user: pub(u) }; },
    // POST /auth/sign-out
    async signOut() { LS.del('jjSession'); try { sessionStorage.removeItem(JJ.tab.key('jjChat')); sessionStorage.removeItem(JJ.tab.key('jjCtx')); } catch (e) {} },
    // POST /auth/password/forgot   (always answers the same, whether or not the address has an account)
    async requestReset({ email }) { email = normEmail(email); if (!okEmail(email)) throw err('bad_email', 'Enter a valid e-mail address.', 'أدخل بريدًا إلكترونيًا صحيحًا.'); const d = db(), u = byEmail(d, email); let devCode = null; if (u && !u.demo) { devCode = issue(d, email, 'reset'); save(d); } return { email, devCode }; },
    // POST /auth/password/reset    (ends every other session in production)
    async resetPassword({ email, code, password }) { email = normEmail(email); checkPassword(password, email); const d = db(), u = byEmail(d, email); redeem(d, email, 'reset', code); if (!u) throw err('bad_code', 'That code is not right or has expired. Request a new one.', 'الرمز غير صحيح أو انتهت صلاحيته. اطلب رمزًا جديدًا.'); await setPass(u, password); u.emailVerified = true; delete d.fails[email]; save(d); LS.del('jjSession'); },
    // POST /me/password
    async changePassword({ current: cur, next }) { const [d, u] = need(); if (u.demo) throw err('demo', 'Demonstration accounts have no password.', 'الحسابات التوضيحية ليست لها كلمة مرور.'); if (!sameHash(await derive(cur || '', b64d(u.pass.salt), u.pass.iter), u.pass.hash)) throw err('invalid_credentials', 'Your current password is not right.', 'كلمة المرور الحالية غير صحيحة.'); checkPassword(next, u.email); await setPass(u, next); save(d); },
    // GET /me
    async me() { return { user: JJ.auth.user, role }; },
    // PATCH /me
    async updateProfile(patch) { const [d, u] = need(); PROFILE.forEach(k => { if (k in patch) u[k] = clean(patch[k]); }); if (!u.first || !u.last) throw err('missing', 'Enter your first and last name.', 'أدخل اسمك الأول واسم العائلة.'); save(d); return { user: pub(u) }; },
    // PATCH /me/preferences   (language and notification choices; followed areas and the activity switch live in the engine's preferences, same endpoint)
    async updatePrefs(patch) { const [d, u] = need(); if (patch.lang) u.lang = patch.lang === 'ar' ? 'ar' : 'en'; if (patch.notifications) u.notifications = Object.assign({}, NOTIFY, u.notifications, patch.notifications); save(d); return { user: pub(u) }; },
    // POST /me/verification   (what evidence Jamjoom requires is not decided, so the request carries none)
    async submitVerification() { const [d, u] = need(); if (u.verification.status === 'verified') return { verification: u.verification }; u.verification = { status: 'pending', submittedAt: Date.now() }; save(d); return { verification: u.verification }; },
    // prototype only: stands in for Jamjoom's reviewer, so both outcomes can be seen. Production: the decision arrives from Jamjoom's process.
    async simulateDecision(outcome) { const [d, u] = need(); if (u.verification.status !== 'pending') throw err('state', 'There is no request waiting for a decision.', 'لا يوجد طلب بانتظار قرار.'); u.verification = Object.assign({}, u.verification, { status: outcome === 'approved' ? 'verified' : 'rejected', decidedAt: Date.now(), simulated: true }); save(d); return { verification: u.verification }; },
    // GET /me/conversations · POST /me/conversations · DELETE /me/conversations/{id}
    async conversations() { need(); return LS.get(key('jjConvos'), []); },
    async saveConversation(c) { need(); const l = LS.get(key('jjConvos'), []), id = c.id || 'c-' + rid(6), row = { id, title: clean(c.title).slice(0, 80) || 'Conversation', at: Date.now(), page: c.page || '', msgs: (c.msgs || []).slice(-40) }; const i = l.findIndex(x => x.id === id); if (i < 0) l.unshift(row); else l[i] = row; LS.set(key('jjConvos'), l.slice(0, 20)); return row; },
    async deleteConversation(id) { need(); LS.set(key('jjConvos'), LS.get(key('jjConvos'), []).filter(c => c.id !== id)); },
    // DELETE /me   (removes the account and everything kept for it)
    async deleteAccount() { const [d, u] = need(); if (u.demo) throw err('demo', 'Demonstration accounts cannot be deleted.', 'لا يمكن حذف الحسابات التوضيحية.'); delete d.users[u.id]; save(d); ['jjPrefs', 'jjEvents', 'jjSaved', 'jjConvos', 'jjJourney'].forEach(k => LS.del('jj.u.' + u.id + '.' + k)); LS.del('jjSession'); },
  };
})();
