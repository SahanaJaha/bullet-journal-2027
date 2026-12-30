// Small helpers shared by every file. Everything hangs off one global: BJ.
window.BJ = {};
(() => {
  const YEAR = 2027;
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const C = { ink: '#15131f', text: '#f6efd8', page: '#12111c', panel: '#1d1b2e', desk: '#0b0a14', line: '#9a8a58', red: '#ff8080', yellow: '#f2c230', pink: '#c79bff', green: '#5fd3c0', blue: '#5b7fe8', sky: '#7fb8ff' };
  const COLS = [C.yellow, C.pink, C.sky, C.green, C.red];
  const MOODS = [['Glowing', C.yellow, 1], ['Good', C.pink, 1], ['Steady', C.sky, 0], ['Tired', C.green, -1], ['Rough', C.red, -1]];

  const SVG = new Set(['svg', 'path', 'circle', 'rect', 'g', 'text', 'line', 'ellipse', 'defs', 'marker', 'linearGradient', 'stop', 'clipPath', 'image']);
  // h('div', { class: 'x', onclick: fn }, 'text', child, [more])
  // Text always goes in as text, never as markup.
  function h(tag, attrs, ...kids) {
    const el = SVG.has(tag) ? document.createElementNS('http://www.w3.org/2000/svg', tag) : document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (k !== 'value') el.setAttribute(k, v === true ? '' : v);
    }
    for (const kid of kids.flat(Infinity)) if (kid != null && kid !== false) el.append(kid);
    if (attrs && attrs.value != null) el.value = attrs.value;
    return el;
  }

  const daysIn = (m) => new Date(YEAR, m + 1, 0).getDate();
  const iso = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const parse = (s) => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, m - 1, d); };
  const plus = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const monday = (d) => plus(d, -((d.getDay() + 6) % 7));
  // today, or the nearest day in 2027
  function today() {
    const t = new Date();
    if (t.getFullYear() < YEAR) return new Date(YEAR, 0, 1);
    if (t.getFullYear() > YEAR) return new Date(YEAR, 11, 31);
    return new Date(YEAR, t.getMonth(), t.getDate());
  }
  const isToday = (d) => iso(d) === iso(new Date());

  function hash(s) { let n = 2166136261; for (const c of String(s)) n = Math.imul(n ^ c.codePointAt(0), 16777619); return n >>> 0; }
  // repeatable random numbers, so a picture stays the same every time it is drawn
  function rng(seed) {
    let a = hash(seed);
    const next = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    next.int = (lo, hi) => lo + Math.floor(next() * (hi - lo + 1));
    next.pick = (list) => list[Math.floor(next() * list.length)];
    return next;
  }

  let timer;
  function toast(text, action, fn) {
    const box = document.getElementById('toast');
    clearTimeout(timer);
    box.replaceChildren(h('span', {}, text), action ? h('button', { type: 'button', onclick: () => { box.classList.remove('on'); fn(); } }, action) : '');
    box.classList.add('on');
    timer = setTimeout(() => box.classList.remove('on'), action ? 8000 : 4000);
  }

  function dialog(title, ...body) {
    const d = document.getElementById('dialog');
    d.replaceChildren(h('h2', {}, title), ...body.flat(), h('button', { type: 'button', class: 'plain', onclick: () => d.close() }, 'Close'));
    if (!d.open) d.showModal();
    return d;
  }

  Object.assign(BJ, { YEAR, MONTHS, DAYS, C, COLS, MOODS, h, daysIn, iso, parse, plus, monday, today, isToday, hash, rng, toast, dialog });
})();
