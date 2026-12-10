/* Motion: sections arrive as they scroll into view, and the cards inside them follow in a short stagger.
   One observer, CSS transitions only, nothing loops. Switched off entirely for reduced motion and for ?still.
   Content is never hidden unless this script is running: the class that hides it is added here. */
(() => {
  const UI = window.JJ.ui, root = document.documentElement;
  if (UI.still || !('IntersectionObserver' in window)) return;
  const SEL = '.band, .view > .hero, .view > .sheet, .view > .card, .view > .panel, .view > .two, .view > .player, .view > .livebox, .view > .notice, .view > .sim-note, .view > .grid, .view > .filters, .gate, .acct-panel, .auth-card, .auth-side, .foot-in';
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px', threshold: .04 });
  const tag = scope => scope.querySelectorAll(SEL).forEach(el => {
    if (el.classList.contains('rv')) return;
    el.classList.add('rv');
    if (el.getBoundingClientRect().top < innerHeight * .92) el.classList.add('in'); else io.observe(el);     // what is already on screen does not wait
  });
  root.classList.add('js-rv');
  tag(document);
  // a deep link to a section (#live) must never land on something still hidden
  addEventListener('hashchange', () => document.querySelectorAll('.rv:not(.in)').forEach(el => { if (el.getBoundingClientRect().top < innerHeight) el.classList.add('in'); }));
  window.JJ.motion = { tag, show: el => { const s = el.closest('.rv'); if (s) s.classList.add('in'); } };
})();
