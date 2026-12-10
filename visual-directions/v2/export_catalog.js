/* Writes content/server-catalog.json: the portal's content graph, as the browser builds it, for the server (jam_ai.py).
   Run by build.py:  node export_catalog.js
   It evaluates catalog.js and data.js, the same two files the pages load, so the server and the pages never disagree.
   data.js places demo sessions relative to "today". To keep that true on the server, data.js is evaluated twice with two
   different clocks; a time that moved with the clock is stored as a rule instead of a number:
     {"rel": "now", "ms": -1200000}            twenty minutes before the request
     {"rel": "day", "days": 6, "hm": "19:00"}  six days from today at 19:00, server local time
   Times that did not move (news dates) stay as ISO strings. */
const fs = require('fs'), path = require('path'), vm = require('vm');
const HERE = __dirname, DAY = 864e5;

function load(nowMs) {
  class FakeDate extends Date { constructor(...a) { if (a.length) super(...a); else super(nowMs); } static now() { return nowMs; } }
  const win = {}, box = { window: win, Date: FakeDate, console };
  vm.createContext(box);
  ['catalog.js', 'data.js'].forEach(f => vm.runInContext(fs.readFileSync(path.join(HERE, f), 'utf8'), box, { filename: f }));
  return win.JJ;
}

const midnight = ms => { const d = new Date(ms); d.setHours(0, 0, 0, 0); return d.getTime(); };
const A = new Date(2026, 0, 12, 10, 0, 0, 0).getTime(), SHIFT = 7 * DAY + (3 * 60 + 17) * 6e4, B = A + SHIFT;
const a = load(A), b = load(B);
const TIME = ['starts', 'published'];
const KEEP = ['id', 'type', 'title', 'desc', 'goals', 'parts', 'about', 'role', 'org', 'bio', 'speaker', 'area', 'href', 'source', 'markets', 'materials', 'minutes', 'registration', 'tz', 'demo', 'access', 'status', 'body'];

const entities = a.entities.map((e, i) => {
  const o = {}, f = b.entities[i];
  KEEP.forEach(k => { if (e[k] !== undefined && e[k] !== null && e[k] !== '') o[k] = e[k]; });
  TIME.forEach(k => {
    if (typeof e[k] !== 'number') return;
    const moved = f[k] - e[k];
    if (moved === 0) o[k] = new Date(e[k]).toISOString();
    else if (moved === SHIFT) o[k] = { rel: 'now', ms: e[k] - A };
    else { const d = new Date(e[k]); o[k] = { rel: 'day', days: Math.round((midnight(e[k]) - midnight(A)) / DAY), hm: String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0') }; }
  });
  return o;
});

const out = {
  generated_from: ['catalog.js', 'data.js'],
  saved: a.catalog.saved, site: a.catalog.site,
  note: 'Products, therapeutic areas and news are as published on jamjoompharma.com. Entities with demo: true (sessions, recordings, speakers) are fictional demonstration content.',
  entities, relations: a.relations,
};
fs.writeFileSync(path.join(HERE, 'content', 'server-catalog.json'), JSON.stringify(out, null, 0) + '\n', 'utf8');
const n = t => entities.filter(e => e.type === t).length;
console.log('server catalogue:', n('product'), 'products,', n('topic'), 'areas,', n('news'), 'news,', n('live'), 'live sessions,', n('recorded'), 'recordings,', n('speaker'), 'speakers');
