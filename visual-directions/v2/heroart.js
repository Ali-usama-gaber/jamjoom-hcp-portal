/* The home hero's illustration (Variation A, "Hub"): JAM's symbol at the centre of one connected portal.
   - Three capability cards (what JAM can do): AI Learning, Clinical Scenarios, Knowledge Progress. These are the original
     animated SVG concept cards, unchanged: they illustrate, they are not portal features and they link nowhere.
   - One portal card (what JAM connects): four nodes, Products, Live sessions, Recordings and News, each a link to its
     section with its count read from the catalogue (data.js). Each node has its own connector to the symbol, and light
     travels along it in both directions: JAM is the layer between the content types, not a feed into them.
     The card is HTML laid over the same coordinates, so text wraps and Arabic sets correctly.
   There is a desktop, a narrow-desktop and a phone composition.
   Every animation is CSS (v3.css) and stops under prefers-reduced-motion or ?still. */
(() => {
  const JJ = window.JJ = window.JJ || {};
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const T = (tag, en, ar, cls) => `<${tag}${cls ? ` class="${cls}"` : ''} data-ar="${esc(ar)}">${esc(en)}</${tag}>`;
  const fmt = (ts, l, o) => new Intl.DateTimeFormat(l === 'ar' ? 'ar-SA-u-nu-latn-ca-gregory' : 'en-GB', o).format(ts);
  const IC = {
    product: '<rect x="4.5" y="8" width="15" height="11" rx="2"/><path d="M8 8V6.2A1.2 1.2 0 0 1 9.2 5h5.6A1.2 1.2 0 0 1 16 6.2V8M12 11.5v4M10 13.5h4"/>',
    live: '<rect x="3.5" y="6.5" width="12" height="11" rx="2.2"/><path d="M15.5 10.5l5-2.6v8.2l-5-2.6z"/>',
    news: '<rect x="4" y="5" width="16" height="14" rx="2"/><path d="M8 9h8M8 12.5h8M8 16h5"/>',
  };
  const W = 184, H = 92;                                     // one capability card
  const MODS = [
    { en: 'AI Learning', ar: 'تعلّم ذكي',
      ic: '<circle cx="15" cy="15" r="3"/><circle cx="15" cy="15" r="7.5" opacity=".55"/><path d="M15 3.5v3M15 23.5v3M3.5 15h3M23.5 15h3"/>',
      ui: '<rect class="ha-ln" x="12" y="54" width="104" height="6" rx="3"/><rect class="ha-ln" x="12" y="68" width="70" height="6" rx="3"/><g class="ha-typing"><rect x="128" y="52" width="44" height="24" rx="12"/><circle cx="141" cy="64" r="2.4"/><circle cx="150" cy="64" r="2.4"/><circle cx="159" cy="64" r="2.4"/></g>' },
    { en: 'Clinical Scenarios', ar: 'حالات سريرية',
      ic: '<circle cx="7" cy="15" r="2.6"/><circle cx="23" cy="8" r="2.6"/><circle cx="23" cy="22" r="2.6"/><path d="M9.6 15c5 0 6-7 10.8-7M9.6 15c5 0 6 7 10.8 7"/>',
      ui: '<path class="ha-br" d="M22 66h26c14 0 14-10 28-10h34M48 66c14 0 14 10 28 10h34"/><path class="ha-br is-on" pathLength="1" d="M22 66h26c14 0 14-10 28-10h34"/><circle class="ha-nd" cx="18" cy="66" r="4.5"/><circle class="ha-nd" cx="114" cy="76" r="4.5"/><circle class="ha-nd is-on" cx="114" cy="56" r="4.5"/><rect class="ha-ln" x="128" y="53" width="44" height="6" rx="3"/><rect class="ha-ln" x="128" y="73" width="30" height="6" rx="3"/>' },
    { en: 'Knowledge Progress', ar: 'تقدّم المعرفة',
      ic: '<circle cx="15" cy="15" r="9.5" opacity=".4"/><path d="M15 5.5a9.5 9.5 0 1 1-8.2 14.3"/><path d="M11 15.2l2.8 2.8 5.4-5.6"/>',
      ui: '<rect class="ha-ln" x="12" y="54" width="160" height="6" rx="3"/><rect class="ha-fill" x="12" y="54" width="160" height="6" rx="3"/><g class="ha-steps"><circle class="is-on" cx="18" cy="76" r="4"/><circle class="is-on" cx="40" cy="76" r="4"/><circle class="is-on" cx="62" cy="76" r="4"/><circle class="is-now" cx="84" cy="76" r="4"/><circle cx="106" cy="76" r="4"/><circle cx="128" cy="76" r="4"/></g>' },
  ];
  IC.recorded = '<rect x="3.5" y="5.5" width="17" height="13" rx="2.4"/><path d="M10.2 9.2v5.6l4.8-2.8z"/>';
  // the four nodes of the portal card: counted from the catalogue every time the hero is drawn, never written by hand
  function nodes() {
    const E = (JJ.entities || []).filter(e => e.status === 'approved'), n = t => E.filter(e => e.type === t).length;
    return [
      { kind: 'product', href: 'products.html', n: n('product'), en: 'Products', ar: 'المنتجات' },
      { kind: 'live', href: 'sessions.html#live', n: n('live'), en: 'Live sessions', ar: 'جلسات مباشرة' },
      { kind: 'recorded', href: 'sessions.html#recorded', n: n('recorded'), en: 'Recordings', ar: 'التسجيلات' },
      { kind: 'news', href: 'newsroom.html', n: n('news'), en: 'News', ar: 'الأخبار' },
    ];
  }
  // compositions: vb = viewBox size, c = centre of the symbol, s = its scale, ms = scale of a capability card,
  // m = top-left of each capability card (MODS order), u = the portal card [x, y, width, height],
  // p = connector paths from the symbol: 0-2 to the capability cards, 3-6 to the four nodes of the portal card
  const LAY = {
    a: { wide: { vb: [540, 640], c: [270, 296], s: .9, ms: 1, u: [10, 470, 520, 162],            // a desktop column
                 m: [[4, 6], [0, 140], [356, 110]],
                 p: ['M252 246C238 200 214 150 176 100', 'M224 268C210 252 198 226 186 206', 'M312 262C326 236 340 196 356 170',
                     'M244 344C210 380 120 410 86 470', 'M262 350C250 390 218 430 209 470', 'M278 350C290 390 322 430 332 470', 'M296 344C330 380 420 410 455 470'] },
         mid: { vb: [460, 584], c: [230, 262], s: .74, ms: .88, u: [6, 410, 448, 166],             // a narrow desktop column (JAM docked beside the page)
                m: [[4, 4], [0, 120], [298, 96]],
                p: ['M214 222C202 180 182 130 152 87', 'M194 238C184 224 174 196 163 178', 'M262 232C274 210 286 170 298 148',
                    'M212 302C186 334 100 360 73 410', 'M224 306C214 340 186 376 178 410', 'M236 306C246 340 274 376 282 410', 'M248 302C274 334 360 360 387 410'] },
         tight: { vb: [390, 590], c: [195, 290], s: .74, ms: .88, u: [2, 404, 386, 180],           // a phone
                  m: [[2, 4], [2, 112], [226, 60]],
                  p: ['M187 246C182 200 178 140 152 88', 'M168 258C160 240 150 216 141 196', 'M214 250C240 220 280 180 300 143',
                      'M180 330C160 356 80 372 59 404', 'M190 334C184 360 158 384 150 404', 'M200 334C206 360 232 384 240 404', 'M210 330C230 356 310 372 331 404'] } },
  };
  // one capability card: the original SVG module, as it was
  const mod = (k, x, y, s) => { const d = MODS[k]; return `<g class="ha-m m${k}" transform="translate(${x} ${y})${s && s !== 1 ? ` scale(${s})` : ''}"><g class="ha-float"><rect class="ha-card" width="${W}" height="${H}" rx="18"/><g class="ha-ic"><rect width="30" height="30" x="12" y="12" rx="9"/><g transform="translate(12 12)">${d.ic}</g></g><text class="ha-t" x="52" y="32" data-ar="${esc(d.ar)}">${esc(d.en)}</text><g class="ha-ui">${d.ui}</g></g></g>`; };
  // the portal card, placed in viewBox units (as percentages of the box) so it scales with the illustration
  const portal = L => { const [vw, vh] = L.vb, [x, y, w, h] = L.u;
    return `<div class="hu" role="group" aria-label="One connected portal" data-ar-label="بوابة واحدة مترابطة" style="left:${x / vw * 100}%;top:${y / vh * 100}%;width:${w / vw * 100}%;height:${h / vh * 100}%"><div class="hu-float">
      <div class="hu-nodes">${nodes().map((d, k) => `<a class="hu-n n${k}" href="${d.href}"><span class="hu-ic"><svg viewBox="0 0 24 24" aria-hidden="true">${IC[d.kind]}</svg></span><b class="hu-c">${d.n}</b>${T('span', d.en, d.ar, 'hu-l')}</a>`).join('')}</div>
      <div class="hu-tx"><span class="hu-eb"><i aria-hidden="true"></i>${T('span', 'Connected by JAM', 'يربطها جام')}</span>
        ${T('b', 'One connected portal', 'بوابة واحدة مترابطة', 'hu-t')}
        ${T('span', 'Explore everything. JAM understands the context.', 'استكشف كل شيء. جام يفهم السياق.', 'hu-s')}</div></div></div>`; };
  const orbit = (a, k, t, r, rev, dash) => `<g transform="rotate(${a}) scale(1 ${k})"><g class="ha-spin" style="--t:${t}s${rev ? ';--dir:reverse' : ''}"><circle class="ha-r" r="${r}"${dash ? ` stroke-dasharray="${dash}"` : ''}/><circle class="ha-dot" cx="${r}" r="3.2"/></g></g>`;
  const symbol = (c, s) => `<g class="ha-sym" transform="translate(${c[0]} ${c[1]}) scale(${s})">
      <circle class="ha-glow" r="170" fill="url(#haGlow)"/>
      <g class="ha-breathe">
        <g class="ha-spin" style="--t:90s"><circle class="ha-r q0" r="118" stroke-dasharray="1.5 9"/></g>
        <g class="ha-spin" style="--t:44s;--dir:reverse"><circle class="ha-r q2" r="102" stroke-dasharray="170 471"/><circle class="ha-dot" cx="102" r="3"/></g>
        ${orbit(-22, .4, 18, 88)}${orbit(34, .52, 27, 104, true, '2 7')}
        <circle class="ha-r q1" r="74"/><circle class="ha-band" r="62"/>
      </g>
      <circle class="ha-ripple" r="48"/>
      <circle class="ha-plate" r="46" fill="url(#haPlate)"/>
      <g transform="scale(1.22)"><path d="M-17 -20H-5V4L-17 20Z" fill="url(#haBlade)"/><path d="M17 20H5V-4L17 -20Z" fill="url(#haBlade)"/></g>
    </g>`;
  // in Arabic variation B is mirrored, so the symbol stays at the start side, next to the headline
  const flipX = (d, w) => { let k = 0; return d.replace(/-?[\d.]+/g, n => (k++ % 2 ? n : String(w - Number(n)))); };
  function lay(v, tight) {
    const L = LAY[v][tight || 'wide'], w = L.vb[0];
    if (v !== 'b' || document.documentElement.dir !== 'rtl') return L;
    return { vb: L.vb, s: L.s, ms: L.ms, arcs: L.arcs, u: L.u, c: [w - L.c[0], L.c[1]], m: L.m.map(p => [w - p[0] - W, p[1]]), p: L.p.map(d => flipX(d, w)) };
  }
  function svg(v, tight) {
    const L = lay(v, tight), [vw, vh] = L.vb;
    const back = v === 'a'
      ? `<g transform="translate(${L.c[0]} ${L.c[1]})"><circle class="ha-far" r="${190 * L.s}"/><circle class="ha-far" r="${258 * L.s}"/></g>`
      : `<g transform="translate(${L.c[0]} ${L.c[1]})">${L.arcs.map((r, i) => `<g class="ha-spin" style="--t:${70 + i * 40}s${i % 2 ? ';--dir:reverse' : ''}"><circle class="ha-arc" r="${r}" stroke-dasharray="${[r * 2.2, r * .5, 2, 10, 2, 10].join(' ')}"/><circle class="ha-dot is-far" cx="${r}" r="2.6"/></g>`).join('')}</g>`;
    return `<svg class="ha ha-${v}${tight !== 'wide' ? ' is-tight' : ''}" viewBox="0 0 ${vw} ${vh}" aria-hidden="true">
      <defs>
        <radialGradient id="haGlow"><stop offset="0" stop-color="#7C9BFF" stop-opacity=".55"/><stop offset=".45" stop-color="#3D63F0" stop-opacity=".22"/><stop offset="1" stop-color="#3D63F0" stop-opacity="0"/></radialGradient>
        <radialGradient id="haPlate" cx=".36" cy=".28" r=".95"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#D5DEF8"/></radialGradient>
        <linearGradient id="haBlade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1240C8"/><stop offset="1" stop-color="#00259A"/></linearGradient>
      </defs>
      ${back}
      ${L.p.map((d, i) => `<path class="ha-p p${i}" d="${d}"/>`).join('')}
      ${symbol(L.c, L.s)}
      ${MODS.map((_, k) => mod(k, L.m[k][0], L.m[k][1], L.ms)).join('')}
      ${L.p.map((d, i) => `<circle class="ha-pt p${i}" r="2.8" style="offset-path:path('${d}')"/><circle class="ha-pt p${i} is-2${i > 2 ? ' is-back' : ''}" r="2" style="offset-path:path('${d}')"/><circle class="ha-end p${i}" r="3.4" transform="translate(${d.match(/(-?[\d.]+) (-?[\d.]+)$/).slice(1).join(' ')})"/>`).join('')}
    </svg>`;
  }
  const MQ = matchMedia('(max-width: 760px)');
  const pick = 'a';                                          // A (Hub) is the chosen direction. There is no switch and no URL option.
  function mount(box) {
    // the compact composition is for a narrow illustration, whatever the screen: a phone, or a desktop with JAM docked beside the page
    let tight = null;
    const isTight = () => { const w = box.clientWidth; return MQ.matches ? 'tight' : w > 0 && w < 470 ? 'mid' : 'wide'; };   // which composition
    const draw = () => {
      tight = isTight(); const L = lay(pick, tight);
      box.dataset.art = pick; box.style.aspectRatio = L.vb[0] + ' / ' + L.vb[1]; box.style.setProperty('--vb', L.vb[0]); box.classList.toggle('is-tight', tight !== 'wide');
      box.innerHTML = svg(pick, tight) + portal(L)
        + `<button type="button" class="hf-mark" data-open-jam aria-label="Open JAM" data-ar-label="افتح جام" style="left:${L.c[0] / L.vb[0] * 100}%;top:${L.c[1] / L.vb[1] * 100}%;width:${150 * L.s / L.vb[0] * 100}%"></button>`;
      if (JJ.ui && JJ.ui.loc) JJ.ui.loc(box);
    };
    box.addEventListener('click', e => {
      if (e.target.closest('[data-open-jam]') && JJ.jam) JJ.jam.open();
    });
    MQ.addEventListener('change', draw);
    if (window.ResizeObserver) new ResizeObserver(() => { if (isTight() !== tight) draw(); }).observe(box);
    new MutationObserver(() => { if (pick === 'b') draw(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['dir'] });
    draw();
  }
  JJ.heroArt = { mount, get pick() { return pick; } };
})();
