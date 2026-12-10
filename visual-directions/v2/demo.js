/* The demonstration layer. Prototype only: none of this exists in production.
   One small marker on every page says this is a demonstration. It opens a panel that switches between the demonstration roles,
   replays the first-visit journey and puts the demonstration back as it started. It reads and writes through JJ.api only. */
(() => {
  const JJ = window.JJ, A = JJ.auth, API = JJ.api, UI = JJ.ui, q = new URLSearchParams(location.search);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const T = (tag, en, ar, cls, extra) => `<${tag}${cls ? ` class="${cls}"` : ''}${extra ? ' ' + extra : ''} data-ar="${esc(ar)}">${esc(en)}</${tag}>`;
  const ROLES = [
    ['guest', '', 'Guest', 'زائر', 'No account', 'بلا حساب'],
    ['hcp', 'demo-hcp', 'Registered HCP', 'ممارس مسجّل', 'Not verified', 'غير موثَّق'],
    ['verified', 'demo-verified', 'Verified HCP', 'ممارس موثَّق', 'Full demo access', 'وصول كامل'],
    ['admin', 'demo-admin', 'Administrator', 'مدير النظام', 'No dashboard built', 'بلا لوحة إدارة'],
  ];
  const mine = A.user && !A.user.demo;                       // an account the reviewer created
  const cur = ROLES.find(r => r[0] === A.role) || ROLES[0];
  const who = mine ? [A.user.first + ' ' + A.user.last, A.user.first + ' ' + A.user.last] : [cur[2], cur[3]];

  const chip = document.createElement('button');
  chip.type = 'button'; chip.className = 'dm-chip'; chip.id = 'demoChip';
  chip.setAttribute('aria-expanded', 'false'); chip.setAttribute('aria-controls', 'demoPanel');
  chip.innerHTML = `${T('b', 'Demo', 'عرض توضيحي')}${T('span', who[0], who[1], '', 'dir="auto"')}`;
  const panel = document.createElement('section');
  panel.className = 'dm-panel'; panel.id = 'demoPanel'; panel.hidden = true; panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Demonstration tools');
  panel.innerHTML = `<header>${T('h2', 'Demonstration environment', 'بيئة العرض التوضيحي')}<button type="button" class="dm-x" data-dm-close aria-label="Close" data-ar-label="إغلاق">×</button></header>
    ${T('p', 'Client demonstration. Products, pack images and news are as published by Jamjoom Pharma. Sessions, speakers, portraits, cover images and product text are fictional demo content. Accounts live in this browser only.', 'عرض توضيحي للعميل. المنتجات وصور العبوات والأخبار كما نشرتها جمجوم فارما. الجلسات والمتحدثون وصورهم وصور الأغلفة ونصوص المنتجات محتوى خيالي للعرض. الحسابات موجودة في هذا المتصفح فقط.', 'dm-note')}
    ${T('h3', 'View the portal as', 'اعرض البوابة بصفة')}
    <div class="dm-roles">${ROLES.map(r => `<button type="button" data-dm-role="${r[0]}" aria-pressed="${!mine && r[0] === A.role}">${T('b', r[2], r[3])}${T('small', r[4], r[5])}</button>`).join('')}</div>
    ${mine ? T('p', 'You are signed in with an account you created. Choosing a role above signs you out of it; the account stays.', 'أنت مسجّل بحساب أنشأته. اختيار دور أعلاه يسجّل خروجك منه؛ ويبقى الحساب.', 'dm-note') : ''}
    ${T('h3', 'Tools', 'أدوات')}
    <div class="dm-tools">
      <a href="home.html?journey=restart">${T('span', 'Replay the first-visit journey', 'أعد جولة الزيارة الأولى')}</a>
      <a href="home.html?welcome=1">${T('span', 'Replay JAM’s welcome', 'أعد ترحيب جام')}</a>
      <a href="signin.html?demo=1">${T('span', 'Sign-in page and demo accounts', 'صفحة الدخول وحسابات العرض')}</a>
      <a href="audit/index.html">${T('span', 'Experience audit report', 'تقرير مراجعة التجربة')}</a>
      ${window.JJ_BACKEND && JJ_BACKEND.remote ? `<button type="button" data-dm-code>${T('span', 'Enter the demo access code (AI chat and voice)', 'أدخل رمز الوصول للعرض التوضيحي (المحادثة الذكية والصوت)')}</button>` : ''}
    </div>
    <div class="dm-reset">
      <button type="button" class="dm-danger" data-dm-reset>${T('span', 'Reset the demo', 'أعد ضبط العرض')}</button>
      <div class="dm-confirm" hidden>${T('p', 'This removes every account created in this browser, all saved items, preferences, conversations and journey progress, then restores the demonstration accounts. It cannot be undone.', 'يحذف هذا كل حساب أُنشئ في هذا المتصفح وكل المحفوظات والتفضيلات والمحادثات وتقدّم الجولة، ثم يعيد الحسابات التوضيحية. لا يمكن التراجع.')}
        <div><button type="button" class="dm-danger" data-dm-reset-yes>${T('span', 'Yes, reset', 'نعم، أعد الضبط')}</button><button type="button" data-dm-reset-no>${T('span', 'Cancel', 'إلغاء')}</button></div></div>
    </div>`;
  document.body.append(chip, panel);
  if (UI && UI.loc) { UI.loc(chip); UI.loc(panel); }

  const show = on => { panel.hidden = !on; chip.setAttribute('aria-expanded', String(on)); if (on) panel.querySelector('[data-dm-role][aria-pressed="true"], [data-dm-role]').focus(); else panel.querySelector('.dm-confirm').hidden = true; };
  chip.addEventListener('click', () => show(panel.hidden));
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !panel.hidden) { show(false); chip.focus(); } });
  document.addEventListener('click', e => { if (!panel.hidden && !e.target.closest('#demoPanel, #demoChip')) show(false); });

  // stay on the same page in the new role; the review switch ?as= would override the choice, so it is dropped
  const here = () => { const u = new URL(location.href); u.searchParams.delete('as'); u.searchParams.delete('journey'); u.searchParams.delete('tour'); return u.pathname.split('/').pop() + u.search; };
  panel.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return;
    if ('dmClose' in b.dataset) return show(false);
    if (b.dataset.dmRole) {
      const r = ROLES.find(x => x[0] === b.dataset.dmRole);
      await API.signOut();
      if (r[1]) await API.signInDemo(r[1]);
      const page = document.body.dataset.page, auth = ['signin', 'signup', 'verify', 'reset'].includes(page);
      location.href = auth || (!r[1] && page === 'account') ? 'home.html' : here();
      return;
    }
    if ('dmCode' in b.dataset) {                             // the code that lets this browser use the AI and the voice on the public demo
      const ar = document.documentElement.lang === 'ar', c = window.prompt(ar ? 'رمز الوصول للعرض التوضيحي' : 'Demo access code', '');
      if (c === null) return;
      JJ_BACKEND.setCode(c); const a = await JJ_BACKEND.check();
      if (a === 'ok' || a === 'open') { UI.tell('Access code accepted. Reloading.', 'تم قبول الرمز. جارٍ إعادة التحميل.'); setTimeout(() => location.reload(), 900); }
      else if (a === 'not_configured') { JJ_BACKEND.setCode(''); UI.tell('The demo service is not set up yet: no access code has been set on it.', 'خدمة العرض التوضيحي غير مهيأة بعد: لم يُضبط لها رمز وصول.'); }
      else { JJ_BACKEND.setCode(''); UI.tell(a === 'unreachable' || a === 'unknown' ? 'The demo service could not be reached. It may be waking up: try again in a minute.' : 'That code was not accepted.', a === 'unreachable' || a === 'unknown' ? 'تعذّر الوصول إلى خدمة العرض. قد تكون في طور التشغيل: حاول بعد دقيقة.' : 'لم يُقبل هذا الرمز.'); }
      return;
    }
    if ('dmReset' in b.dataset) { panel.querySelector('.dm-confirm').hidden = false; panel.querySelector('[data-dm-reset-yes]').focus(); return; }
    if ('dmResetNo' in b.dataset) { panel.querySelector('.dm-confirm').hidden = true; return; }
    if ('dmResetYes' in b.dataset) { await API.resetDemo(); location.href = 'signin.html?demoreset=1'; }
  });
})();
