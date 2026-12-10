/* The account experience: the header control, sign in, sign up, e-mail confirmation, password reset and the account page.
   These are ordinary portal pages drawn into the shared shell. They talk only to JJ.api (account.js) and read JJ.auth, the engine
   and the catalogue, so saved items, followed areas, activity and JAM conversations are the same records the rest of the portal uses. */
(() => {
  const JJ = window.JJ, A = JJ.auth, API = JJ.api, E = JJ.engine, UI = JJ.ui, body = document.body, page = body.dataset.page, q = new URLSearchParams(location.search);
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const T = (tag, en, ar, cls, extra) => `<${tag}${cls ? ` class="${cls}"` : ''}${extra ? ' ' + extra : ''} data-ar="${esc(ar)}">${esc(en)}</${tag}>`;
  const ic = JJ.ic, view = $('#view'), crumbs = $('#crumbs'), L = () => UI.lang;
  const go = u => { location.href = u; };
  const next = () => A.safeNext(q.get('next'));
  const nx = () => q.get('next') ? '?next=' + encodeURIComponent(next()) : '';
  const dev = { get() { try { return JSON.parse(sessionStorage.getItem('jjDevCode')); } catch (e) { return null; } }, set(v) { try { sessionStorage.setItem('jjDevCode', JSON.stringify(v)); } catch (e) {} }, clear() { try { sessionStorage.removeItem('jjDevCode'); } catch (e) {} } };
  const setCrumbs = (en, ar) => { crumbs.innerHTML = `<a href="home.html" data-ar="الرئيسية">Home</a><span aria-hidden="true">/</span>` + T('span', en, ar, 'here', 'aria-current="page"'); UI.loc(crumbs); };

  // ---------------------------------------------------------------- header: who is signed in
  const me = $('#me');
  if (me) {
    if (!A.signedIn) { me.href = 'signin.html' + (['signin', 'signup', 'verify', 'reset'].includes(page) ? '' : '?next=' + encodeURIComponent(location.pathname.split('/').pop() + location.search)); me.classList.add('me-in'); me.innerHTML = ic('user') + T('span', 'Sign in', 'تسجيل الدخول'); }
    else {
      me.href = 'account.html'; me.textContent = A.initials; me.setAttribute('aria-label', 'Your account'); me.dataset.arLabel = 'حسابك'; me.setAttribute('aria-haspopup', 'true'); me.setAttribute('aria-expanded', 'false');
      const m = document.createElement('div'); m.className = 'me-menu'; m.hidden = true;
      const R = { hcp: ['Registered HCP', 'ممارس صحي مسجّل'], verified: ['Verified HCP', 'ممارس صحي موثَّق'], admin: ['Administrator', 'مدير النظام'] }[A.role];
      m.innerHTML = `<p class="mm-who"><b dir="auto">${esc(A.user.first + ' ' + A.user.last)}</b>${T('span', R[0], R[1], 'role r-' + A.role)}</p>
        <a href="account.html">${ic('user')}${T('span', 'Your account', 'حسابك')}</a><a href="account.html?tab=saved">${ic('save')}${T('span', 'Saved', 'المحفوظات')}</a>
        <a href="account.html?tab=preferences">${ic('sliders')}${T('span', 'Preferences', 'التفضيلات')}</a><button type="button" data-signout>${ic('ext')}${T('span', 'Sign out', 'تسجيل الخروج')}</button>`;
      me.after(m);
      const show = on => { m.hidden = !on; me.setAttribute('aria-expanded', on ? 'true' : 'false'); };
      me.addEventListener('click', e => { e.preventDefault(); show(m.hidden); });
      document.addEventListener('click', e => { if (!m.hidden && !e.target.closest('.me-menu, #me')) show(false); });
      addEventListener('keydown', e => { if (e.key === 'Escape' && !m.hidden) { show(false); me.focus(); } });
    }
    UI.loc(me.parentNode);
  }
  document.addEventListener('click', async e => { if (!e.target.closest('[data-signout]')) return; await API.signOut(); go('home.html'); });

  // ---------------------------------------------------------------- form parts
  const field = (id, en, ar, o = {}) => `<div class="fld"><label for="${id}">${T('span', en, ar)}${o.optional ? T('i', 'optional', 'اختياري') : ''}</label>
    <input class="field" id="${id}" name="${id}" type="${o.type || 'text'}"${o.value ? ` value="${esc(o.value)}"` : ''}${o.auto ? ` autocomplete="${o.auto}"` : ''}${o.required === false || o.optional ? '' : ' required'}${o.attr ? ' ' + o.attr : ''} dir="auto">${o.hint ? T('p', o.hint[0], o.hint[1], 'hint') : ''}</div>`;
  const select = (id, en, ar, opts, val) => `<div class="fld"><label for="${id}">${T('span', en, ar)}</label><select class="field" id="${id}" name="${id}">${opts.map(o => `<option value="${esc(o[0])}"${o[0] === val ? ' selected' : ''} data-ar="${esc(o[2])}">${esc(o[1])}</option>`).join('')}</select></div>`;
  const check = (id, en, ar, on) => `<label class="check"><input type="checkbox" id="${id}" name="${id}"${on ? ' checked' : ''}>${T('span', en, ar)}</label>`;
  const toggle = (id, en, ar, on, hint) => `<label class="switch"><input type="checkbox" id="${id}"${on ? ' checked' : ''}><span class="knob" aria-hidden="true"></span><span>${T('span', en, ar)}${hint ? T('small', hint[0], hint[1]) : ''}</span></label>`;
  const PROF = [['', 'Choose', 'اختر'], ['physician', 'Physician', 'طبيب'], ['pharmacist', 'Pharmacist', 'صيدلي'], ['dentist', 'Dentist', 'طبيب أسنان'], ['nurse', 'Nurse', 'ممرّض'], ['other', 'Other healthcare professional', 'ممارس صحي آخر']];
  const COUNTRY = [['', 'Choose', 'اختر'], ['SA', 'Saudi Arabia', 'المملكة العربية السعودية'], ['AE', 'United Arab Emirates', 'الإمارات العربية المتحدة'], ['EG', 'Egypt', 'مصر'], ['other', 'Another country', 'بلد آخر']];
  const label = (list, v) => (list.find(o => o[0] === v) || list[0]).slice(1);
  const PROTO = (en, ar) => `<p class="proto">${ic('info')}${T('span', en, ar)}</p>`;
  // one submit handler for every form: disables the button, shows the service's message, never loses what was typed
  function onSubmit(form, run) {
    const out = $('.form-err', form), btn = $('[type=submit]', form);
    form.addEventListener('submit', async ev => {
      ev.preventDefault(); out.hidden = true; btn.disabled = true;
      try { await run(Object.fromEntries(new FormData(form)), form); }
      catch (e) { out.hidden = false; out.textContent = e.code ? (L() === 'ar' ? e.ar : e.en) : (L() === 'ar' ? 'حدث خطأ. حاول مرة أخرى.' : 'Something went wrong. Please try again.'); out.dataset.en = e.en || ''; out.dataset.ar = e.ar || ''; if (!e.code) console.error(e); out.focus(); }
      btn.disabled = false;
    });
  }
  const ERR = '<p class="form-err" role="alert" tabindex="-1" hidden></p>';
  const shell = (cls, inner, side) => { view.innerHTML = `<div class="auth ${cls}"><section class="auth-card">${inner}</section>${side || ''}</div>`; UI.loc(view); };
  const SIDE = `<aside class="auth-side">${T('h2', 'One account for the whole portal', 'حساب واحد للبوابة كلها', 'card-t')}<ul>
      <li>${ic('save')}${T('span', 'Save products, sessions and announcements', 'احفظ المنتجات والجلسات والإعلانات')}</li>
      <li>${ic('topic')}${T('span', 'Follow therapeutic areas to shape your Home page', 'تابع المجالات العلاجية لتشكيل صفحتك الرئيسية')}</li>
      <li>${ic('live')}${T('span', 'Register for sessions and return to recordings', 'سجّل في الجلسات وعُد إلى التسجيلات')}</li>
      <li>${ic('shield')}${T('span', 'Open content reserved for verified healthcare professionals', 'افتح المحتوى المخصّص للممارسين الصحيين الموثَّقين')}</li></ul>
      ${T('p', 'Demo: accounts are kept in this browser only. No e-mail is sent and no data leaves this device.', 'عرض توضيحي: تُحفظ الحسابات في هذا المتصفح فقط. لا يُرسَل بريد ولا تغادر أي بيانات هذا الجهاز.', 'hint')}</aside>`;
  const afterSignIn = u => { if (u.lang) UI.set('jamLang', u.lang); go(next()); };

  const PAGES = {
    // ---------------------------------------------------------------- sign in
    signin() {
      if (A.signedIn) return go(next());
      setCrumbs('Sign in', 'تسجيل الدخول');
      const mk = document.getElementById('jmTpl'), roles = [['demo-hcp', 'Registered HCP', 'ممارس مسجّل', 'First visit, not verified', 'زيارة أولى، غير موثَّق'], ['demo-verified', 'Verified HCP', 'ممارس موثَّق', 'Full access, saved items', 'وصول كامل ومحفوظات'], ['demo-admin', 'Administrator', 'مدير النظام', 'Same content as verified', 'محتوى الممارس الموثَّق نفسه']];
      view.innerHTML = `<div class="si">
        <aside class="si-brand"><img class="si-bg" src="img/sessions/r-4.jpg" alt=""><div class="si-brand-in">
          <img class="si-logo" src="img/brand/jamjoom-pharma-white.png" alt="Jamjoom Pharma" width="344" height="121">
          <div class="si-pitch"><span class="si-mark" aria-hidden="true">${mk ? mk.innerHTML : ''}</span>
            ${T('p', 'HCP Portal', 'بوابة الممارسين الصحيين', 'si-eyebrow')}
            <h2>${T('span', 'Your products, sessions and news.', 'منتجاتك وجلساتك وأخبارك.')} ${T('em', 'One guide beside every page.', 'ومرشد واحد إلى جانب كل صفحة.')}</h2></div>
          <ul class="si-pts"><li>${ic('product')}${T('span', 'The full Jamjoom Pharma range, by therapeutic area', 'مجموعة جمجوم فارما كاملة بحسب المجال العلاجي')}</li><li>${ic('live')}${T('span', 'Live and recorded sessions with specialists', 'جلسات مباشرة ومسجّلة مع المختصين')}</li><li>${ic('chat')}${T('span', 'JAM answers, guides and explains each page', 'جام يجيب ويرشد ويشرح كل صفحة')}</li></ul>
        </div></aside>
        <section class="si-card auth-card">
          ${T('p', 'Welcome back', 'مرحبًا بعودتك', 'si-eyebrow')}${T('h1', 'Sign in', 'تسجيل الدخول', 'title')}
          ${q.has('demoreset') ? `<p class="form-ok" role="status">${T('span', 'The demo was reset. The demo accounts and their data are back as they started.', 'أُعيد ضبط العرض. عادت حسابات العرض وبياناتها كما بدأت.')}</p>` : ''}${q.has('reset') ? `<p class="form-ok" role="status">${T('span', 'Your password was changed. Sign in with the new one.', 'تم تغيير كلمة المرور. سجّل الدخول بالجديدة.')}</p>` : ''}
          <form id="f" novalidate>${field('email', 'E-mail address', 'البريد الإلكتروني', { type: 'email', auto: 'username' })}${field('password', 'Password', 'كلمة المرور', { type: 'password', auto: 'current-password' })}
            <div class="row">${check('keep', 'Keep me signed in', 'أبقِني مسجّلًا')}<a href="reset.html">${T('span', 'Forgot your password?', 'نسيت كلمة المرور؟')}</a></div>
            ${ERR}<button type="submit" class="act primary wide">${T('span', 'Sign in', 'تسجيل الدخول')}</button></form>
          <p class="alt">${T('span', 'New to the portal?', 'جديد على البوابة؟')} <a href="signup.html${nx()}">${T('span', 'Create an account', 'أنشئ حسابًا')}</a> · <a href="home.html">${T('span', 'Continue as a guest', 'تابع كزائر')}</a></p>
          <details class="si-demo demo-box" id="demoBox"${q.has('demoreset') || q.has('demo') ? ' open' : ''}><summary>${ic('user')}${T('span', 'Demo access', 'دخول العرض')}${T('small', '3 roles, one click', '3 أدوار بنقرة واحدة')}${ic('down')}</summary>
            <ul class="demo-list">${roles.map(([id, en, ar, den, dar]) => { const u = A.demo.find(x => x.id === id); return `<li><button type="button" data-demo="${id}"><span>${T('b', en, ar)}${T('small', den, dar)}</span><code dir="ltr">${esc(u.email)}</code>${ic('go', 'flip')}</button></li>`; }).join('')}</ul>
            <p class="demo-pass">${T('span', 'Fictional accounts for the demonstration. Shared test password:', 'حسابات خيالية للعرض. كلمة المرور التجريبية المشتركة:')} <code dir="ltr">${esc(A.demoPass)}</code></p></details>
        </section></div>`;
      UI.loc(view);
      onSubmit($('#f'), async f => {
        try { const r = await API.signIn({ email: f.email, password: f.password, keep: !!f.keep }); afterSignIn(r.user); }
        catch (e) { if (e.code !== 'email_unverified') throw e; dev.set({ email: e.email, code: e.devCode }); go('verify.html?email=' + encodeURIComponent(e.email) + (q.get('next') ? '&next=' + encodeURIComponent(next()) : '')); }
      });
      // a demonstration account goes through the same form and the same sign-in call as any other account
      view.addEventListener('click', e => { const b = e.target.closest('[data-demo]'); if (!b) return; const f = $('#f'); f.email.value = A.demo.find(x => x.id === b.dataset.demo).email; f.password.value = A.demoPass; f.requestSubmit(); });
    },
    // ---------------------------------------------------------------- sign up
    signup() {
      if (A.signedIn) return go('account.html');
      setCrumbs('Create an account', 'إنشاء حساب');
      shell('wide', `${T('h1', 'Create your account', 'أنشئ حسابك', 'title')}${T('p', 'For healthcare professionals. It takes about a minute.', 'للممارسين الصحيين. يستغرق نحو دقيقة.', 'lede')}
        <form id="f" novalidate>
          <fieldset><legend>${T('span', '1. Your sign-in details', '1. بيانات الدخول')}</legend>
            <div class="grid2">${field('first', 'First name', 'الاسم الأول', { auto: 'given-name' })}${field('last', 'Last name', 'اسم العائلة', { auto: 'family-name' })}</div>
            ${field('email', 'E-mail address', 'البريد الإلكتروني', { type: 'email', auto: 'email' })}
            ${field('password', 'Password', 'كلمة المرور', { type: 'password', auto: 'new-password', attr: 'minlength="10" aria-describedby="pwh"', hint: ['At least 10 characters. A long phrase is stronger than symbols.', '10 أحرف على الأقل. العبارة الطويلة أقوى من الرموز.'] })}
            <div class="meter" id="meter" aria-hidden="true"><i></i><i></i><i></i></div></fieldset>
          <fieldset><legend>${T('span', '2. Your profession', '2. مهنتك')}</legend>
            <div class="grid2">${select('profession', 'Profession', 'المهنة', PROF, '')}${select('country', 'Country of practice', 'بلد الممارسة', COUNTRY, '')}</div>
            <div class="grid2">${field('specialty', 'Specialty', 'التخصص', { optional: true })}${field('workplace', 'Hospital, clinic or pharmacy', 'المستشفى أو العيادة أو الصيدلية', { optional: true })}</div>
            ${T('p', 'No licence number or document is requested here. What Jamjoom needs to verify healthcare professional status is not decided yet, so the portal does not collect it.', 'لا يُطلب هنا رقم ترخيص ولا وثيقة. ما تحتاجه جمجوم لتوثيق صفة الممارس الصحي لم يُحدَّد بعد، لذلك لا تجمعه البوابة.', 'hint')}</fieldset>
          <fieldset><legend>${T('span', '3. Confirm', '3. التأكيد')}</legend>
            ${check('hcpDeclared', 'I confirm that I am a healthcare professional.', 'أؤكد أنني ممارس صحي.')}
            ${check('terms', 'I accept the terms of use and the privacy notice. (Final wording: Data Required from Jamjoom)', 'أوافق على شروط الاستخدام وإشعار الخصوصية. (الصيغة النهائية: بيانات مطلوبة من جمجوم)')}
            ${check('consentActivity', 'Optional: use what I open in this portal to order what I see. I can switch this off at any time.', 'اختياري: استخدم ما أفتحه في هذه البوابة لترتيب ما أراه. يمكنني إيقاف ذلك في أي وقت.')}</fieldset>
          ${ERR}<button type="submit" class="act primary wide">${T('span', 'Create account', 'إنشاء الحساب')}</button></form>
        <p class="alt">${T('span', 'Already registered?', 'مسجّل من قبل؟')} <a href="signin.html${nx()}">${T('span', 'Sign in', 'سجّل الدخول')}</a></p>`, SIDE);
      const pw = $('#password'), meter = $('#meter');
      pw.addEventListener('input', () => { const n = pw.value.length; meter.dataset.s = n >= 16 ? 3 : n >= 10 ? 2 : n ? 1 : 0; });
      onSubmit($('#f'), async f => {
        const r = await API.signUp(Object.assign({}, f, { hcpDeclared: !!f.hcpDeclared, terms: !!f.terms, consentActivity: !!f.consentActivity, lang: L() }));
        dev.set({ email: r.email, code: r.devCode }); go('verify.html?email=' + encodeURIComponent(r.email) + (q.get('next') ? '&next=' + encodeURIComponent(next()) : ''));
      });
    },
    // ---------------------------------------------------------------- confirm the e-mail address
    verify() {
      const email = q.get('email') || '', d = dev.get(), code = d && d.email === email.toLowerCase() ? d.code : null;
      setCrumbs('Confirm your e-mail', 'تأكيد البريد الإلكتروني');
      shell('', `${T('h1', 'Confirm your e-mail', 'أكّد بريدك الإلكتروني', 'title')}
        <p class="lede">${T('span', 'Enter the 6-digit code sent to', 'أدخل الرمز المكوّن من 6 أرقام المُرسَل إلى')} <b dir="ltr">${esc(email)}</b></p>
        <div id="devbox">${code ? PROTO('Demo: no e-mail is sent. Your code is ' + code + '. It expires in 15 minutes.', 'عرض توضيحي: لا يُرسَل بريد. رمزك هو ' + code + '. تنتهي صلاحيته خلال 15 دقيقة.') : PROTO('Prototype: no e-mail is sent, and no new code was created for this address. If it already has an account, sign in or reset the password.', 'نموذج أولي: لا يُرسَل بريد، ولم يُنشأ رمز جديد لهذا العنوان. إن كان له حساب فسجّل الدخول أو أعد تعيين كلمة المرور.')}</div>
        <form id="f" novalidate>${field('code', 'Confirmation code', 'رمز التأكيد', { auto: 'one-time-code', attr: 'inputmode="numeric" maxlength="6" pattern="[0-9]{6}"' })}${ERR}
          <button type="submit" class="act primary wide">${T('span', 'Confirm and continue', 'تأكيد ومتابعة')}</button></form>
        <p class="alt"><button type="button" class="linkish" id="resend">${T('span', 'Send a new code', 'أرسل رمزًا جديدًا')}</button> · <a href="signin.html">${T('span', 'Back to sign in', 'العودة إلى تسجيل الدخول')}</a></p>`);
      onSubmit($('#f'), async f => { const r = await API.verifyEmail({ email, code: f.code }); dev.clear(); if (r.user.lang) UI.set('jamLang', r.user.lang); go(q.get('next') ? next() : 'account.html?welcome=1'); });
      $('#resend').addEventListener('click', async () => { const r = await API.resendCode({ email }); dev.set({ email: email.toLowerCase(), code: r.devCode }); $('#devbox').innerHTML = r.devCode ? PROTO('Prototype: a new code was created: ' + r.devCode + '.', 'نموذج أولي: أُنشئ رمز جديد: ' + r.devCode + '.') : PROTO('If this address is waiting for confirmation, a new code was sent.', 'إن كان هذا العنوان بانتظار التأكيد فقد أُرسل رمز جديد.'); UI.loc($('#devbox')); });
    },
    // ---------------------------------------------------------------- forgotten password
    reset() {
      setCrumbs('Reset your password', 'إعادة تعيين كلمة المرور');
      const step1 = () => {
        shell('', `${T('h1', 'Reset your password', 'أعد تعيين كلمة المرور', 'title')}${T('p', 'Enter the e-mail address of your account. If it is registered, a code is sent to it.', 'أدخل بريد حسابك الإلكتروني. إن كان مسجّلًا يُرسَل إليه رمز.', 'lede')}
          <form id="f" novalidate>${field('email', 'E-mail address', 'البريد الإلكتروني', { type: 'email', auto: 'username' })}${ERR}<button type="submit" class="act primary wide">${T('span', 'Send the code', 'أرسل الرمز')}</button></form>
          <p class="alt"><a href="signin.html">${T('span', 'Back to sign in', 'العودة إلى تسجيل الدخول')}</a></p>`);
        onSubmit($('#f'), async f => step2(await API.requestReset({ email: f.email })));
      };
      const step2 = r => {
        shell('', `${T('h1', 'Choose a new password', 'اختر كلمة مرور جديدة', 'title')}<p class="lede">${T('span', 'If an account exists for', 'إن وُجد حساب للعنوان')} <b dir="ltr">${esc(r.email)}</b>${T('span', ', a code was sent to it.', '، فقد أُرسل إليه رمز.')}</p>
          ${r.devCode ? PROTO('Demo: no e-mail is sent. Your code is ' + r.devCode + '.', 'عرض توضيحي: لا يُرسَل بريد. رمزك هو ' + r.devCode + '.') : PROTO('Prototype: no e-mail is sent, and this address has no account that can be reset, so there is no code.', 'نموذج أولي: لا يُرسَل بريد، وليس لهذا العنوان حساب يمكن إعادة تعيينه، فلا يوجد رمز.')}
          <form id="f" novalidate>${field('code', 'Code', 'الرمز', { auto: 'one-time-code', attr: 'inputmode="numeric" maxlength="6"' })}${field('password', 'New password', 'كلمة المرور الجديدة', { type: 'password', auto: 'new-password', hint: ['At least 10 characters.', '10 أحرف على الأقل.'] })}${ERR}
            <button type="submit" class="act primary wide">${T('span', 'Change password', 'تغيير كلمة المرور')}</button></form>`);
        onSubmit($('#f'), async f => { await API.resetPassword({ email: r.email, code: f.code, password: f.password }); go('signin.html?reset=1'); });
      };
      step1();
    },
    // ---------------------------------------------------------------- the account page
    account() {
      if (!A.signedIn) return go('signin.html?next=' + encodeURIComponent('account.html' + location.search));
      const u = A.user, V = u.verification || { status: 'not_submitted' }, tab = q.get('tab') || 'overview';
      const TABS = [['overview', 'Overview', 'نظرة عامة', 'user'], ['profile', 'Profile', 'الملف الشخصي', 'document'], ['verification', 'HCP verification', 'توثيق الممارس', 'shield'], ['saved', 'Saved', 'المحفوظات', 'save'], ['recent', 'Recently viewed', 'شوهد مؤخرًا', 'clock'], ['conversations', 'JAM conversations', 'محادثات جام', 'chat'], ['preferences', 'Preferences', 'التفضيلات', 'sliders'], ['security', 'Security', 'الأمان', 'lock']];
      const cur = TABS.find(t => t[0] === tab) || TABS[0];
      const ROLE = { hcp: ['Registered HCP', 'ممارس صحي مسجّل'], verified: ['Verified HCP', 'ممارس صحي موثَّق'], admin: ['Administrator', 'مدير النظام'] }[A.role];
      const VS = { not_submitted: ['Not requested', 'لم يُطلب'], pending: ['Waiting for Jamjoom’s decision', 'بانتظار قرار جمجوم'], verified: ['Verified', 'موثَّق'], rejected: ['Not confirmed', 'لم يُؤكَّد'] }[V.status];
      const saved = JJ.saved.list().map(i => E.byId[i]).filter(Boolean), act = Object.values(E.activity()).filter(a => E.byId[a.id] && E.byId[a.id].href).sort((a, b) => b.last - a.last);
      const areas = JJ.views.areas, KIND = JJ.views.kind, dmy = JJ.views.dmy;
      const locked = JJ.entities.filter(e => e.status === 'approved' && e.access === 'verified').length;
      setCrumbs('Your account', 'حسابك');
      const head = `<header class="acct-h"><span class="avatar" aria-hidden="true">${esc(A.initials)}</span><div><h1 class="title" dir="auto">${esc(u.first + ' ' + u.last)}</h1><p><span dir="ltr">${esc(u.email)}</span> ${T('span', ROLE[0], ROLE[1], 'role r-' + A.role)}${u.demo ? T('span', 'Demonstration account', 'حساب توضيحي', 'tag') : ''}</p></div>
        <button type="button" class="act" data-signout>${T('span', 'Sign out', 'تسجيل الخروج')}</button></header>`;
      const nav = `<nav class="acct-nav" id="acctNav" aria-label="Account" data-ar-label="الحساب">${TABS.map(t => `<a href="account.html?tab=${t[0]}"${t === cur ? ' aria-current="page"' : ''}>${ic(t[3])}${T('span', t[1], t[2])}${t[0] === 'saved' && saved.length ? `<b>${saved.length}</b>` : ''}</a>`).join('')}</nav>`;
      const P = {
        overview: () => `${q.has('welcome') ? `<p class="form-ok" role="status">${T('span', 'Your e-mail is confirmed and your account is ready.', 'تم تأكيد بريدك وحسابك جاهز.')}</p>` : ''}
          <div class="stat-grid">
            <a class="stat" href="account.html?tab=verification">${ic('shield')}<b>${T('span', VS[0], VS[1])}</b>${T('span', 'HCP verification', 'توثيق الممارس')}</a>
            <a class="stat" href="account.html?tab=saved">${ic('save')}<b>${saved.length}</b>${T('span', 'saved items', 'عناصر محفوظة')}</a>
            <a class="stat" href="account.html?tab=preferences">${ic('topic')}<b>${E.prefs.interests.length}</b>${T('span', 'areas you follow', 'مجالات تتابعها')}</a>
            <a class="stat" href="account.html?tab=recent">${ic('clock')}<b>${act.length}</b>${T('span', 'recently viewed', 'شوهد مؤخرًا')}</a></div>
          ${A.role === 'hcp' ? `<div class="notice">${ic('shield')}${T('p', locked + ' items in the portal are reserved for verified healthcare professionals. Request verification to open them.', locked + ' عناصر في البوابة مخصّصة للممارسين الصحيين الموثَّقين. اطلب التوثيق لفتحها.')}<a class="act" href="account.html?tab=verification">${T('span', 'HCP verification', 'توثيق الممارس')}</a></div>` : ''}
          ${A.role === 'admin' ? `<div class="notice">${ic('info')}${T('p', 'Administrator role: it opens every content level. The administration dashboard itself is outside this prototype.', 'دور مدير النظام: يفتح كل مستويات المحتوى. لوحة الإدارة نفسها خارج هذا النموذج الأولي.')}</div>` : ''}
          ${saved.length ? `<h2 class="bucket-t">${T('span', 'Recently saved', 'حُفظ مؤخرًا')}</h2><div class="grid g4">${saved.slice(0, 4).map(e => JJ.card(e)).join('')}</div>` : `<div class="empty">${ic('save')}${T('p', 'Nothing saved yet. Use Save on any product, session, resource or announcement and it appears here.', 'لا شيء محفوظ بعد. استخدم «حفظ» في أي منتج أو جلسة أو مرجع أو إعلان وسيظهر هنا.')}<a class="act" href="products.html">${T('span', 'Browse products', 'تصفّح المنتجات')}</a></div>`}`,
        profile: () => `<form id="f" novalidate class="stack">${T('h2', 'Personal', 'شخصي', 'bucket-t')}
            <div class="grid2">${field('first', 'First name', 'الاسم الأول', { value: u.first, auto: 'given-name' })}${field('last', 'Last name', 'اسم العائلة', { value: u.last, auto: 'family-name' })}</div>
            <div class="fld"><label>${T('span', 'E-mail address', 'البريد الإلكتروني')}</label><p class="ro"><span dir="ltr">${esc(u.email)}</span> ${T('span', 'Confirmed', 'مؤكَّد', 'tag ok')}</p>${T('p', 'Changing the sign-in address needs a new confirmation; that flow is not built in the prototype.', 'تغيير عنوان الدخول يتطلب تأكيدًا جديدًا؛ هذا المسار غير مبني في النموذج الأولي.', 'hint')}</div>
            ${T('h2', 'Professional', 'مهني', 'bucket-t')}
            <div class="grid2">${select('profession', 'Profession', 'المهنة', PROF, u.profession)}${select('country', 'Country of practice', 'بلد الممارسة', COUNTRY, u.country)}</div>
            <div class="grid2">${field('specialty', 'Specialty', 'التخصص', { value: u.specialty, optional: true })}${field('workplace', 'Hospital, clinic or pharmacy', 'المستشفى أو العيادة أو الصيدلية', { value: u.workplace, optional: true })}</div>
            ${T('p', 'Your specialty is used only as you entered it. The portal does not infer interests or prescribing from it.', 'يُستخدم تخصصك كما أدخلته فقط. لا تستنتج البوابة منه اهتمامات أو وصفًا للأدوية.', 'hint')}
            ${ERR}<div class="acts"><button type="submit" class="act primary">${T('span', 'Save changes', 'حفظ التغييرات')}</button></div></form>`,
        verification: () => `<div class="vstatus v-${V.status}">${ic('shield')}<div><b>${T('span', VS[0], VS[1])}</b>${T('p',
            V.status === 'verified' ? 'Your healthcare professional status is confirmed. Content for verified professionals is open to you.' : V.status === 'pending' ? 'Your request was sent' + (V.submittedAt ? ' on ' + dmy(V.submittedAt, 'en') : '') + '. You will be told when Jamjoom decides.' : V.status === 'rejected' ? 'Your status could not be confirmed. You can send a new request.' : 'You are registered. Verification opens content reserved for verified healthcare professionals.',
            V.status === 'verified' ? 'تم تأكيد صفتك كممارس صحي. المحتوى المخصّص للممارسين الموثَّقين متاح لك.' : V.status === 'pending' ? 'أُرسل طلبك' + (V.submittedAt ? ' بتاريخ ' + dmy(V.submittedAt, 'ar') : '') + '. ستُبلَّغ عند قرار جمجوم.' : V.status === 'rejected' ? 'تعذّر تأكيد صفتك. يمكنك إرسال طلب جديد.' : 'أنت مسجّل. يفتح التوثيق المحتوى المخصّص للممارسين الصحيين الموثَّقين.')}</div></div>
          <ol class="vsteps"><li class="done">${T('b', 'Account created', 'إنشاء الحساب')}${T('span', 'E-mail confirmed, professional declaration given.', 'تأكيد البريد وتقديم الإقرار المهني.')}</li>
            <li class="${V.status === 'not_submitted' ? 'now' : 'done'}">${T('b', 'Request verification', 'طلب التوثيق')}${T('span', 'You ask Jamjoom to confirm your status.', 'تطلب من جمجوم تأكيد صفتك.')}</li>
            <li class="${V.status === 'pending' ? 'now' : V.status === 'not_submitted' ? '' : 'done'}">${T('b', 'Jamjoom reviews', 'مراجعة جمجوم')}${T('span', 'Method and timing: Data Required from Jamjoom.', 'الطريقة والمدة: بيانات مطلوبة من جمجوم.')}</li>
            <li class="${V.status === 'verified' ? 'done' : ''}">${T('b', 'Verified content opens', 'فتح المحتوى الموثَّق')}${T('span', locked + ' items today.', locked + ' عناصر حاليًا.')}</li></ol>
          <div class="notice">${ic('info')}${T('p', 'What evidence Jamjoom will require (for example a licence number, a registry check or a document) is not decided. Until it is, this request carries your profile only and the portal collects nothing further.', 'ما ستطلبه جمجوم من إثبات (كرقم ترخيص أو تحقق من سجل أو وثيقة) لم يُحدَّد. إلى أن يُحدَّد، يحمل هذا الطلب ملفك فقط ولا تجمع البوابة شيئًا آخر.')}</div>
          <div class="acts">${V.status === 'not_submitted' || V.status === 'rejected' ? `<button type="button" class="act primary" data-v="request">${T('span', 'Request verification', 'اطلب التوثيق')}</button>` : ''}</div>
          ${V.status === 'pending' ? `<div class="demo-box">${T('h2', 'Demo only: stand in for Jamjoom’s reviewer', 'للعرض فقط: قم بدور مراجع جمجوم', 'bucket-t')}${T('p', 'No review process is connected. These buttons record a decision so both outcomes can be seen.', 'لا توجد عملية مراجعة موصولة. تسجّل هذه الأزرار قرارًا لرؤية النتيجتين.', 'hint')}<div class="acts"><button type="button" class="act" data-v="approved">${T('span', 'Approve', 'موافقة')}</button><button type="button" class="act" data-v="rejected">${T('span', 'Decline', 'رفض')}</button></div></div>` : ''}`,
        saved: () => { const G = [[['product'], 'Products', 'المنتجات'], [['live', 'recorded'], 'Sessions', 'الجلسات'], [['news'], 'News', 'الأخبار'], [['topic'], 'Therapeutic areas', 'المجالات العلاجية']].map(g => [saved.filter(e => g[0].includes(e.type)), g[1], g[2]]).filter(g => g[0].length);
          return saved.length ? G.map(g => `<h2 class="bucket-t">${T('span', g[1] + ' (' + g[0].length + ')', g[2] + ' (' + g[0].length + ')')}</h2><div class="grid g4 saved-grid">${g[0].map(e => `<div class="saved-it">${JJ.card(e)}</div>`).join('')}</div>`).join('') : `<div class="empty">${ic('save')}${T('p', 'Nothing saved yet. Use the bookmark on any product, session or announcement.', 'لا شيء محفوظ بعد. استخدم علامة الحفظ في أي منتج أو جلسة أو إعلان.')}<a class="act" href="products.html">${T('span', 'Browse products', 'تصفّح المنتجات')}</a></div>`; },
        recent: () => `${E.prefs.on ? '' : `<div class="notice">${ic('info')}${T('p', 'Activity is switched off, so nothing you open is recorded. You can switch it on under Preferences.', 'النشاط متوقف، فلا يُسجَّل ما تفتحه. يمكنك تفعيله من «التفضيلات».')}<a class="act" href="account.html?tab=preferences">${T('span', 'Preferences', 'التفضيلات')}</a></div>`}
          ${act.length ? `<ul class="seen rows">${act.slice(0, 30).map(a => { const e = E.byId[a.id]; return `<li><a class="t" href="${e.href}" dir="auto" data-ar="${esc(E.name(a.id, 'ar'))}">${esc(E.name(a.id, 'en'))}</a>${T('span', KIND[e.type][0], KIND[e.type][1], 'k')}${T('span', 'opened ' + E.times(a.n, 'en') + ' · last ' + E.ago(Math.round((JJ.now - a.last) / JJ.day), 'en'), 'فُتح ' + E.times(a.n, 'ar') + ' · آخر مرة ' + E.ago(Math.round((JJ.now - a.last) / JJ.day), 'ar'), 'k')}${a.sample ? T('span', 'sample', 'نموذجي', 'tag') : ''}</li>`; }).join('')}</ul>
          <div class="acts"><button type="button" class="act" data-forget>${T('span', 'Forget my activity', 'انسَ نشاطي')}</button></div>` : (E.prefs.on ? `<div class="empty">${ic('clock')}${T('p', 'Pages you open will be listed here.', 'ستُدرج هنا الصفحات التي تفتحها.')}</div>` : '')}
          ${T('p', 'Opening something is recorded as opening it. It is never read as clinical interest, prescribing intent or a medical need.', 'فتح شيء يُسجَّل على أنه فتح فقط. ولا يُفسَّر أبدًا على أنه اهتمام سريري أو نية وصف أو حاجة طبية.', 'hint')}`,
        conversations: () => `<div id="convos"><p class="hint">…</p></div>${T('p', 'Conversations you kept earlier stay here until you delete them.', 'تبقى هنا المحادثات التي احتفظت بها سابقًا إلى أن تحذفها.', 'hint')}`,
        preferences: () => `<section class="stack">${T('h2', 'Language', 'اللغة', 'bucket-t')}
            <div class="seg" role="group" aria-label="Language"><button type="button" class="act" data-lang="en" aria-pressed="${L() === 'en'}">English</button><button type="button" class="act" data-lang="ar" aria-pressed="${L() === 'ar'}">العربية</button></div>
            ${T('p', 'Applies to every page, to JAM and to your account on any device you sign in on.', 'تُطبَّق على كل الصفحات وعلى جام وعلى حسابك في أي جهاز تسجّل الدخول منه.', 'hint')}
            ${T('h2', 'Therapeutic areas you follow', 'المجالات العلاجية التي تتابعها', 'bucket-t')}
            <div class="checks" id="pfAreas">${areas.map(t => `<label class="check"><input type="checkbox" name="topic" value="${t.id}"${E.prefs.interests.includes(t.id) ? ' checked' : ''}>${T('span', t.title.en, t.title.ar)}</label>`).join('')}</div>
            ${T('p', 'Followed areas come first on your Home page, and JAM uses them when you ask what is new.', 'تتقدّم المجالات المتابَعة في صفحتك الرئيسية، ويستخدمها جام عندما تسأل عن الجديد.', 'hint')}
            ${T('h2', 'Activity', 'النشاط', 'bucket-t')}
            ${toggle('pfOn', 'Use what I open in this portal to order what I see', 'استخدم ما أفتحه في هذه البوابة لترتيب ما أراه', E.prefs.on, ['When this is off, nothing you do is recorded or used.', 'عند إيقافه لا يُسجَّل ولا يُستخدم أي شيء تفعله.'])}
            ${T('h2', 'Notifications', 'الإشعارات', 'bucket-t')}
            ${toggle('nfSessions', 'Reminders for sessions I registered for', 'تذكير بالجلسات التي سجّلت فيها', u.notifications.sessions)}
            ${toggle('nfContent', 'New content in areas I follow', 'محتوى جديد في المجالات التي أتابعها', u.notifications.content)}
            ${toggle('nfNews', 'Company news', 'أخبار الشركة', u.notifications.news)}
            ${PROTO('No notification service is connected, so nothing is sent. Your choices are stored for when it is.', 'لا توجد خدمة إشعارات موصولة، فلا يُرسَل شيء. تُحفظ اختياراتك إلى حين توصيلها.')}
            ${T('h2', 'Portal journey', 'جولة البوابة', 'bucket-t')}<div class="acts"><a class="act" href="home.html?journey=restart">${ic('play')}${T('span', 'Replay the guided journey', 'أعد الجولة الإرشادية')}</a></div></section>`,
        security: () => `<form id="f" novalidate class="stack">${T('h2', 'Change password', 'تغيير كلمة المرور', 'bucket-t')}
            ${u.demo ? PROTO('Demonstration accounts have no password.', 'الحسابات التوضيحية ليست لها كلمة مرور.') : `${field('current', 'Current password', 'كلمة المرور الحالية', { type: 'password', auto: 'current-password' })}${field('next', 'New password', 'كلمة المرور الجديدة', { type: 'password', auto: 'new-password', hint: ['At least 10 characters.', '10 أحرف على الأقل.'] })}${ERR}<p class="form-ok" id="pwok" role="status" hidden>${T('span', 'Your password was changed.', 'تم تغيير كلمة المرور.')}</p><div class="acts"><button type="submit" class="act primary">${T('span', 'Change password', 'تغيير كلمة المرور')}</button></div>`}</form>
          <section class="stack">${T('h2', 'This session', 'هذه الجلسة', 'bucket-t')}${T('p', 'You are signed in on this browser. Sessions end by themselves after 8 hours, or after 30 days if you chose to stay signed in.', 'أنت مسجّل الدخول في هذا المتصفح. تنتهي الجلسات تلقائيًا بعد 8 ساعات، أو بعد 30 يومًا إن اخترت البقاء مسجّلًا.', 'hint')}
            <div class="acts"><button type="button" class="act" data-signout>${T('span', 'Sign out', 'تسجيل الخروج')}</button></div>
            ${T('h2', 'Delete account', 'حذف الحساب', 'bucket-t')}${T('p', 'Removes your profile, saved items, activity, preferences and saved conversations. This cannot be undone.', 'يزيل ملفك ومحفوظاتك ونشاطك وتفضيلاتك ومحادثاتك المحفوظة. لا يمكن التراجع عن ذلك.', 'hint')}
            <div class="acts"><button type="button" class="act safety" id="del"${u.demo ? ' disabled' : ''}>${T('span', 'Delete my account', 'احذف حسابي')}</button></div></section>`,
      };
      view.innerHTML = `<div class="acct">${head}<div class="acct-body">${nav}<section class="acct-panel" id="acctPanel" aria-labelledby="acctT">${T('h2', cur[1], cur[2], 'panel-t', 'id="acctT"')}${P[cur[0]]()}</section></div></div>`;
      UI.loc(view);
      const panel = $('#acctPanel'), reload = () => location.reload();
      if (cur[0] === 'profile') onSubmit($('#f'), async f => { await API.updateProfile(f); UI.tell('Profile saved.', 'تم حفظ الملف.'); setTimeout(reload, UI.still ? 0 : 700); });
      if (cur[0] === 'security' && !u.demo) onSubmit($('#f'), async (f, form) => { await API.changePassword(f); form.reset(); $('#pwok').hidden = false; });
      if (cur[0] === 'preferences') {
        const N = () => API.updatePrefs({ notifications: { sessions: $('#nfSessions').checked, content: $('#nfContent').checked, news: $('#nfNews').checked } });
        panel.addEventListener('change', e => {
          if (e.target.name === 'topic') { E.prefs.interests = $$('[name=topic]:checked', panel).map(i => i.value); E.savePrefs(); UI.tell('Followed areas updated.', 'تم تحديث المجالات المتابَعة.'); }
          else if (e.target.id === 'pfOn') { E.prefs.on = e.target.checked; E.savePrefs(); UI.tell(e.target.checked ? 'Activity is on.' : 'Activity is off. Nothing is recorded.', e.target.checked ? 'النشاط مفعّل.' : 'النشاط متوقف. لا يُسجَّل شيء.'); }
          else if (/^nf/.test(e.target.id)) { N(); UI.tell('Notification choices saved.', 'تم حفظ اختيارات الإشعارات.'); }
        });
        panel.addEventListener('click', e => { const b = e.target.closest('[data-lang]'); if (b && b.dataset.lang !== L()) { $('#lang').click(); $$('[data-lang]', panel).forEach(x => x.setAttribute('aria-pressed', x.dataset.lang === L() ? 'true' : 'false')); } });
      }
      if (cur[0] === 'conversations') API.conversations().then(l => {
        const box = $('#convos');
        box.innerHTML = l.length ? `<ul class="seen rows">${l.map(c => `<li><a class="t" href="#" data-convo="${c.id}" dir="auto">${esc(c.title)}</a>${T('span', c.msgs.length + ' messages · ' + dmy(c.at, 'en'), c.msgs.length + ' رسالة · ' + dmy(c.at, 'ar'), 'k')}<button type="button" class="linkish" data-delconvo="${c.id}">${T('span', 'Delete', 'حذف')}</button></li>`).join('')}</ul>` : `<div class="empty">${ic('chat')}${T('p', 'No saved conversations. Open JAM, ask something, then choose Save.', 'لا توجد محادثات محفوظة. افتح جام واسأل شيئًا ثم اختر «حفظ».')}</div>`;
        UI.loc(box);
        box.addEventListener('click', async e => {
          const o = e.target.closest('[data-convo]'), d = e.target.closest('[data-delconvo]');
          if (o) { e.preventDefault(); const c = l.find(x => x.id === o.dataset.convo); try { sessionStorage.setItem(JJ.tab.key('jjChat'), JSON.stringify({ msgs: c.msgs, open: true, id: c.id })); } catch (x) {} go(A.safeNext(c.page)); }
          if (d) { await API.deleteConversation(d.dataset.delconvo); reload(); }
        });
      });
      // the shared Save control removes an item from this list as well: redraw when that happens
      JJ.acctReload = reload;
      if (!JJ.acctHook) { JJ.acctHook = 1; document.addEventListener('jj:saved', ev => { if (!ev.detail.on && document.querySelector('#acctPanel .tile[data-id="' + ev.detail.id + '"]')) JJ.acctReload(); }); }
      panel.addEventListener('click', async e => {
        const v = e.target.closest('[data-v]'), un = e.target.closest('[data-unsave]');
        if (v) { if (v.dataset.v === 'request') await API.submitVerification(); else await API.simulateDecision(v.dataset.v); reload(); }
        if (un) { JJ.saved.toggle(un.dataset.unsave); reload(); }
        if (e.target.closest('[data-forget]')) { E.forget(); reload(); }
        const del = e.target.closest('#del');
        if (del) { if (del.dataset.sure) { await API.deleteAccount(); go('home.html'); } else { del.dataset.sure = '1'; $('span', del).textContent = L() === 'ar' ? 'اضغط مرة أخرى للتأكيد' : 'Press again to confirm'; } }
      });
    },
  };
  if (PAGES[page]) { body.dataset.kind = 'account'; PAGES[page](); }
})();
