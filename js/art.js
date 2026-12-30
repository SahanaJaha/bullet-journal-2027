// Every picture is drawn by code. The mountains are random walks.
(() => {
  const { h, C, COLS, rng, hash } = BJ;
  const path = (d, fill, more) => h('path', { d, fill, ...more });
  const dot = (cx, cy, r, fill) => h('circle', { cx, cy, r, fill });
  const box = (x, y, width, height, fill, more) => h('rect', { x, y, width, height, fill, ...more });

  function ridge(r, y, amp, w = 540, H = 700, step = 20) {
    let v = y, d = `M0 ${H}`;
    for (let x = 0; x <= w; x += step) { d += `L${x} ${v}`; v += r.pick([-1, 1]) * amp; if (v < y - amp * 5) v += amp * 2; if (v > y + amp * 4) v -= amp * 2; }
    return d + `L${w} ${H}Z`;
  }
  const GOLD = C.yellow;
  const scene = (...kids) => h('svg', { class: 'scene', viewBox: '0 0 540 700', preserveAspectRatio: 'xMidYMax slice', 'aria-hidden': 'true' }, kids);
  const blend = (id, a, b) => h('linearGradient', { id, x1: 0, y1: 0, x2: 1, y2: 1 }, h('stop', { offset: 0, 'stop-color': a }), h('stop', { offset: 1, 'stop-color': b }));
  const specks = (r, n, lo, hi) => Array.from({ length: n }, () => dot(r.int(24, 516), r.int(lo, hi), r.pick([1.5, 2, 3]), GOLD));
  const ring = (x, y, r) => h('circle', { class: 'high', cx: x, cy: y, r, fill: 'none', stroke: GOLD, 'stroke-width': 2.5 });
  // a hill: a random walk filled with colour, with gold lines echoing it on the way down
  function hill(r, id, y, amp, a, b, H = 700, w = 540, rows = 9, step = 45) {
    // the walk's points, rounded into one flowing line
    const P = ridge(r, y, amp * 1.7, w + 90, H, step).split('L').slice(1, -1).map((q) => q.split(' ').map(Number)).map(([x, v]) => [x - 45, Math.round(v)]);
    let top = `M${P[0].join(' ')}`;
    for (let i = 1; i < P.length - 1; i++) top += `Q${P[i].join(' ')} ${(P[i][0] + P[i + 1][0]) / 2} ${(P[i][1] + P[i + 1][1]) / 2}`;
    top += `L${P[P.length - 1].join(' ')}`;
    const d = top + `V${H}H-45Z`;
    return [h('defs', {}, blend(id, a, b), h('clipPath', { id: id + 'c' }, path(d, '#fff'))), path(d, C.page), path(d, `url(#${id})`, { opacity: 0.85 }),
      h('g', { 'clip-path': `url(#${id}c)`, fill: 'none', stroke: GOLD, 'stroke-linejoin': 'round' }, Array.from({ length: rows }, (_, k) => h('path', { d: top, transform: `translate(${r.int(-5, 5)} ${k * k * 1.5 + k * 7})`, 'stroke-width': k ? 1.2 : 3, opacity: k ? 0.85 - k * 0.075 : 1 })))];
  }
  // a sweep of silk: strands of gold drawn between two curves
  function silk(id, A, B, a, b, n = 13) {
    const curve = (P) => `${P[0]} ${P[1]}C${P.slice(2).join(' ')}`, mix = (t) => A.map((v, i) => +(v + (B[i] - v) * t).toFixed(1));
    const R = [B[6], B[7], B[4], B[5], B[2], B[3], B[0], B[1]];
    return [h('defs', {}, blend(id, a, b)), path('M' + curve(A) + 'L' + curve(R) + 'Z', `url(#${id})`, { opacity: 0.85 }), h('g', { fill: 'none', stroke: GOLD }, Array.from({ length: n }, (_, k) => h('path', { d: 'M' + curve(mix((k / (n - 1)) ** 1.2)), 'stroke-width': k === 0 || k === n - 1 ? 3 : 1 + (k % 3) * 0.5, opacity: k === 0 || k === n - 1 ? 1 : 0.75 })))];
  }
  const flower = (x, y, s) => h('g', { transform: `translate(${x} ${y}) scale(${s})`, fill: C.page, stroke: GOLD, 'stroke-width': 2 }, [0, 72, 144, 216, 288].map((a) => h('g', { transform: `rotate(${a})` }, h('path', { d: 'M0-4C-15-14-13-32 0-29 13-32 15-14 0-4z' }), h('path', { d: 'M0-9V-22M-4-10L-6-19M4-10L6-19', 'stroke-width': 1 }))), h('circle', { r: 4, fill: GOLD }));
  const BLUE = '#4f82b8', DEEP = '#4c62a6', VIOLET = '#8663ad', PLUM = '#a86f9f', TEAL = '#4c8f94';

  function cover() {
    const r = rng('cover 2027');
    return scene(box(0, 0, 540, 700, C.page), silk('ca', [540, 150, 400, 210, 470, 380, 250, 420], [540, 400, 470, 430, 420, 500, 250, 420], BLUE, VIOLET), silk('cb', [0, 560, 150, 420, 190, 560, 330, 430], [0, 700, 190, 640, 270, 600, 330, 430], VIOLET, BLUE), ring(130, 340, 46), flower(400, 560, 1.25), flower(464, 624, 0.85), h('g', { class: 'high' }, flower(60, 250, 0.7)), specks(r, 16, 220, 670), h('path', { d: 'M22 0V700', stroke: GOLD, 'stroke-width': 1.5 }));
  }
  function back() {
    const r = rng('back 2027');
    return scene(box(0, 0, 540, 700, C.page), silk('ba', [0, 200, 160, 240, 120, 380, 330, 370], [0, 460, 120, 470, 190, 500, 330, 370], BLUE, VIOLET), flower(400, 370, 1.2), flower(452, 440, 0.7), specks(r, 12, 160, 560));
  }

  // one small drawing per month, standing on the front hill around (380, 560)
  const st = (stroke, w) => ({ fill: 'none', stroke, 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
  const line = (d, stroke, w) => h('path', { d, ...st(stroke, w) });
  const MOTIF = [
    () => [path('M334 480l46-46 46 46v96h-92z', C.red), line('M322 486l58-58 58 58', C.desk, 12), box(366, 508, 30, 34, C.yellow)],
    () => [path('M380 556c-70-44-84-78-62-100 20-20 48-10 62 14 14-24 42-34 62-14 22 22 8 56-62 100z', C.red), line('M380 556v30', C.text, 5)],
    () => [path('M380 330l52 62-52 82-52-82z', C.yellow), path('M380 330l52 62h-104z', C.red), line('M380 474q-34 34 0 62t-10 50', C.text, 4), path('M362 508l-22-8 4 22zM398 536l22-8-4 22z', C.pink)],
    () => [path('M290 480a90 90 0 0 1 180 0z', C.red), path('M340 480a40 90 0 0 1 80 0z', C.yellow), line('M380 390v170q0 20-20 20t-20-18', C.text, 7), line('M120 230l-14 34M210 200l-14 34M170 310l-14 34M80 350l-14 34M250 290l-14 34', C.sky, 6)],
    () => [[320, 470, C.red], [380, 430, C.yellow], [440, 480, C.pink]].flatMap(([x, y, c]) => [line(`M${x} ${y}V590`, C.green, 8), ...[0, 1, 2, 3, 4].map((i) => dot(x + 22 * Math.cos(i * 1.257), y + 22 * Math.sin(i * 1.257), 17, c)), dot(x, y, 13, C.ink)]),
    () => [path('M300 540h160l-26 46H326z', C.red), box(376, 400, 8, 140, C.text), path('M392 410l72 116h-72z', C.yellow), path('M368 430l-56 96h56z', C.pink)],
    () => [path('M330 470h100l-50 108z', C.yellow), dot(352, 452, 28, C.pink), dot(408, 452, 28, C.red), dot(380, 424, 28, C.sky)],
    () => [path('M280 586l100-150 100 150z', C.yellow), path('M352 586l28-90 28 90z', C.desk), line('M380 436l-14-20M380 436l14-20', C.text, 6)],
    () => [box(310, 552, 144, 30, C.red), box(324, 522, 120, 30, C.yellow), box(302, 492, 134, 30, C.sky), box(330, 462, 108, 30, C.pink), path('M384 462c-22-6-30-34-14-46 8 6 14 4 20 0 18 12 12 40-6 46z', C.green)],
    () => [h('ellipse', { cx: 380, cy: 530, rx: 76, ry: 58, fill: C.red }), h('ellipse', { cx: 380, cy: 530, rx: 34, ry: 58, fill: C.yellow, opacity: 0.6 }), line('M380 474q0-26 18-34', C.green, 11), path('M346 514l12 20h-24zM414 514l12 20h-24z', C.ink), line('M352 552q28 20 56 0', C.ink, 7)],
    () => [box(374, 400, 12, 190, C.desk), path('M344 400h72l-12-66h-48z', C.yellow), path('M338 334h84l-42-32z', C.desk), box(336, 398, 88, 10, C.desk)],
    () => [path('M380 340l60 90h-120zM380 400l76 100H304zM380 464l92 106H288z', C.green), box(368, 570, 24, 26, C.red), path('M380 312l8 18 20 2-15 13 5 20-18-11-18 11 5-20-15-13 20-2z', C.yellow), dot(352, 486, 8, C.pink), dot(404, 530, 8, C.yellow), dot(388, 444, 8, C.red), dot(344, 546, 8, C.sky)],
  ];
  const PAL = [[BLUE, VIOLET], [VIOLET, PLUM], [TEAL, BLUE], [DEEP, VIOLET], [TEAL, VIOLET], [BLUE, TEAL], [PLUM, DEEP], [VIOLET, BLUE], [DEEP, TEAL], [PLUM, VIOLET], [DEEP, BLUE], [TEAL, DEEP]];
  function month(m) {
    const r = rng('month ' + m + ' 2027'), [a, b] = PAL[m];
    return scene(box(0, 0, 540, 700, C.page), specks(r, 12, 180, 400), ring(r.pick([110, 150, 190]), r.int(230, 290), r.int(38, 52)), hill(r, 'ma' + m, 450, 16, b, a),
      h('g', { class: 'motif', transform: 'translate(0 -14)' }, MOTIF[m]()), hill(r, 'mb' + m, 586, 9, a, b), flower(70, 520, 0.8), flower(118, 566, 0.55));
  }
  // the filler page beside "Add a page"; changes as the month fills up
  function room(m, n) {
    const r = rng('room ' + m + ' ' + n), [a, b] = PAL[m];
    return scene(box(0, 0, 540, 700, C.page), specks(r, 10, 220, 460), flower(r.int(120, 420), 330, 1.3), flower(r.int(80, 460), 410, 0.7), hill(r, 'r' + m, 540, 15, a, b));
  }
  // a wide strip for a day page; the moon takes that day's mood
  function strip(seed, colour) {
    const r = rng('day ' + seed), [a, b] = r.pick(PAL);
    return h('svg', { class: 'strip', viewBox: '0 0 456 130', preserveAspectRatio: 'xMidYMax slice', 'aria-hidden': 'true' }, dot(r.int(70, 390), 44, 26, colour), hill(r, 'strip' + hash(seed), 78, 6, a, b, 130, 460, 5));
  }
  // turn flat shapes into fine line drawings
  function sketch(svg) {
    svg.querySelectorAll('[fill]').forEach((e) => { let f = e.getAttribute('fill'); if (f === 'none') return; if (f === C.desk || f === C.page || f === C.ink || f === C.text) f = GOLD; if (e.localName === 'text') return e.setAttribute('fill', C.text); e.setAttribute('fill', f); e.setAttribute('fill-opacity', 0.1); e.setAttribute('stroke', f); e.setAttribute('stroke-width', 2); });
    return svg;
  }
  // book covers and record sleeves made from the title
  function plate(title, w, H) {
    const r = rng('plate ' + title), cols = [...COLS, C.blue].sort(() => r() - 0.5), kids = [box(0, 0, w, H, cols[0])];
    const kind = hash(title) % 4, gap = Math.min(5, w / 20);
    if (kind === 0) for (let i = 4; i > 0; i--) kids.push(dot(w / 2, H * 0.46, i * w * 0.1, cols[i % 5 + (i % 5 ? 0 : 1)]));
    if (kind === 1) kids.push(dot(w * 0.65, H * 0.33, w * 0.2, cols[1]), path(ridge(r, Math.round(H * 0.55), 9, w, H, 10), cols[2]), path(ridge(r, Math.round(H * 0.75), 8, w, H, 10), cols[3]));
    if (kind === 2) for (let y = 0; y < 5; y++) for (let x = 0; x < 4; x++) kids.push(r() < 0.5 ? dot((x + 0.5) * w / 4, (y + 0.5) * H / 5, w / 9, cols[1 + r.int(0, 3)]) : box(x * w / 4 + gap, y * H / 5 + gap, w / 4 - 2 * gap, H / 5 - 2 * gap, cols[1 + r.int(0, 3)]));
    if (kind === 3) kids.push(path(`M${w * 0.2} ${H}V${H * 0.45}a${w * 0.3} ${w * 0.3} 0 0 1 ${w * 0.6} 0V${H}z`, cols[1]), path(`M${w * 0.34} ${H}V${H * 0.5}a${w * 0.16} ${w * 0.16} 0 0 1 ${w * 0.32} 0V${H}z`, C.ink), dot(w / 2, H * 0.55, w * 0.06, cols[2]));
    return sketch(h('svg', { viewBox: `0 0 ${w} ${H}`, 'aria-hidden': 'true', style: `width:${w}px;flex:none` }, kids));
  }
  BJ.art = { cover, back, month, room, strip, plate, sketch, path, dot, box, line };
})();
