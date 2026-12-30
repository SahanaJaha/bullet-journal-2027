// What goes on each page. A renderer gets { d, save, redraw, ... } and returns the page's contents.
// Call save() after changing d; call redraw() as well when the page needs to look different.
(() => {
  const { h, C, COLS, MOODS, MONTHS, DAYS, YEAR, daysIn, iso, parse, plus, monday, today, isToday, art, store, toast, rng, hash } = BJ;
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const col = (i) => COLS[((i % 5) + 5) % 5];

  // ---- shared month data: theme line, calendar events, moods ----
  const month = (m) => ({ theme: '', events: {}, moods: {}, ...store.get('m-' + m) });
  const saveMonth = (m, v) => store.put('m-' + m, v);
  const moodOf = (s) => { const d = parse(s); return d.getFullYear() === YEAR ? month(d.getMonth()).moods[d.getDate()] : undefined; };
  function setMood(s, v) { const d = parse(s), mo = month(d.getMonth()); if (mo.moods[d.getDate()] === v) delete mo.moods[d.getDate()]; else mo.moods[d.getDate()] = v; saveMonth(d.getMonth(), mo); }
  function allMoods() { const out = []; for (let m = 0; m < 12; m++) { const mo = month(m).moods; for (let d = 1; d <= daysIn(m); d++) out.push(mo[d]); } return out; }

  // ---- small building blocks ----
  const input = (o, k, label, save, more) => h('input', { type: 'text', class: 'in', 'aria-label': label, placeholder: label, value: o[k] ?? '', oninput: (e) => { o[k] = e.target.value; save(); }, ...more });
  const area = (o, k, label, save, more) => h('textarea', { class: 'in', 'aria-label': label, placeholder: label, value: o[k] ?? '', oninput: (e) => { o[k] = e.target.value; save(); }, ...more });
  const field = (label, el) => h('label', { class: 'field' }, h('b', {}, label), el);
  const btn = (text, onclick, more) => h('button', { type: 'button', onclick, ...more }, text);
  const cross = (label, fn) => btn('×', fn, { class: 'x', 'aria-label': label });
  function adder(label, fn) {
    const i = h('input', { type: 'text', class: 'in', placeholder: label, 'aria-label': label });
    return h('form', { class: 'adder', onsubmit: (e) => { e.preventDefault(); const t = i.value.trim(); if (t) { BJ.refocus = label; fn(t); } } }, i, h('button', { type: 'submit' }, 'Add'));
  }
  const drop = (list, i, p, what) => { const [gone] = list.splice(i, 1); p.save(); p.redraw(); toast('Removed ' + what + '.', 'Undo', () => { list.splice(i, 0, gone); p.save(); p.redraw(); }); };
  const moodPicker = (s, after) => h('div', { class: 'moods', role: 'group', 'aria-label': 'Mood' }, MOODS.map(([name, c], i) => btn(name, () => { setMood(s, i); after(); }, { style: '--c:' + c, 'aria-pressed': String(moodOf(s) === i) })));
  const starsRow = (d, p) => h('div', { class: 'stars', role: 'group', 'aria-label': 'Rating' }, [1, 2, 3, 4, 5].map((n) => h('button', { type: 'button', 'aria-label': n + (n === 1 ? ' star' : ' stars'), 'aria-pressed': String((d.stars || 0) >= n), onclick: () => { d.stars = d.stars === n ? 0 : n; p.save(); p.redraw(); } },
    h('svg', { viewBox: '-24 -24 48 48', 'aria-hidden': 'true' }, art.path('M0-20C4-8 8-6 20-5 10 3 9 7 12 19 2 12-2 12-12 19-9 7-10 3-20-5-8-6-4-8 0-20z', (d.stars || 0) >= n ? C.yellow : '#3a3650')))));
  const dayInput = (s, fn) => h('input', { type: 'date', class: 'in', 'aria-label': 'Date', min: YEAR + '-01-01', max: YEAR + '-12-31', value: s, onchange: (e) => { if (e.target.value && parse(e.target.value).getFullYear() === YEAR) fn(e.target.value); } });
  // one square for every day of the year; colour(monthData, day) says how to fill it
  function pixelGrid(sel, colour, pick, name) {
    const grid = h('svg', { viewBox: '0 -20 456 516', class: 'pixels', role: 'img', 'aria-label': name, onclick: (e) => { const s = e.target.dataset.day; if (s) pick(s); } });
    MONTHS.forEach((m, i) => grid.append(h('text', { x: 43 + i * 35, y: -7, 'text-anchor': 'middle' }, m[0])));
    [1, 5, 10, 15, 20, 25, 31].forEach((d) => grid.append(h('text', { x: 18, y: d * 16 - 4, 'text-anchor': 'end' }, d)));
    for (let m = 0; m < 12; m++) { const mo = month(m); for (let d = 1; d <= daysIn(m); d++) { const s = iso(new Date(YEAR, m, d)); grid.append(art.box(28 + m * 35, (d - 1) * 16, 30, 13, colour(mo, d) || '#1d1b2e', { 'data-day': s, ...(s === sel ? { stroke: C.yellow, 'stroke-width': 3 } : {}) })); } }
    return grid;
  }
  const { about, cover, pictureOf, secure } = BJ.covers;
  // a picture inside a drawing, added when it arrives
  function pictureIn(svg, o, kind, t, by, attrs, first) { pictureOf(o, kind, t, by).then((r) => { if (!secure(r?.img)) return; const img = h('image', { ...attrs, href: r.img, preserveAspectRatio: 'xMidYMid slice' }); if (first) svg.firstChild.after(img); else svg.append(img); }); return svg; }
  const words = (s) => String(s || '').trim();
  const short = (d) => d.getDate() + ' ' + MONTHS[d.getMonth()];

  // ---- pages every journal has ----
  const fixed = {
    cover: () => [art.cover(), h('div', { class: 'over' }, h('h1', {}, '2027'), h('p', {}, 'A year, one step at a time'))],
    back: () => [art.back()],
    index(p) {
      const d = p.doc('year', { notes: {} });
      return [h('h2', {}, 'The year'), h('div', { class: 'tiles' }, MONTHS.map((m, i) => h('div', {}, btn([m, h('span', { class: 'mini', 'aria-hidden': 'true' }, [...'MTWTFSS'].map((x) => h('i', {}, x)), Array.from({ length: (new Date(YEAR, i, 1).getDay() + 6) % 7 }, () => h('span')), Array.from({ length: daysIn(i) }, (_, k) => h('span', {}, k + 1)))], () => BJ.book.toMonth(i)), h('input', { type: 'text', 'aria-label': 'Goal for ' + m, placeholder: 'Goal', value: d.v.notes[i] ?? '', oninput: (e) => { d.v.notes[i] = e.target.value; d.save(); } }))))];
    },
    pixels(p) {
      const sel = p.ui.day || iso(today());
      const grid = pixelGrid(sel, (mo, d) => MOODS[mo.moods[d]]?.[1], (x) => { p.ui.day = x; p.redraw(); }, 'Mood for each day of the year');
      return [h('h2', {}, 'Year in pixels'), h('label', { class: 'inline' }, 'How did this day feel?', dayInput(sel, (x) => { p.ui.day = x; p.redraw(); })), moodPicker(sel, p.redraw), grid];
    },
    key(p) {
      const d = p.doc('key', { colours: ['Home', 'Study', 'Books', 'Music', 'Out'], note: '' });
      const mark = (...k) => h('svg', { viewBox: '0 0 32 32', 'aria-hidden': 'true' }, k);
      const items = [['Task', mark(art.dot(16, 16, 6, C.text))], ['Done', mark(art.line('M7 7l18 18M25 7L7 25', C.text, 5))], ['Moved to later', mark(art.line('M10 6l12 10-12 10', C.text, 5))], ['Event', mark(h('circle', { cx: 16, cy: 16, r: 9, fill: 'none', stroke: C.sky, 'stroke-width': 5 }))], ['Reading', mark(art.box(7, 4, 18, 24, C.yellow))], ['Music', mark(art.dot(11, 24, 6, C.pink), art.line('M16 24V5l10 5', C.pink, 3))], ['Maths', mark(art.line('M25 6H8l9 10-9 10h17', C.green, 4))], ['Tiny joy', mark(art.dot(16, 16, 10, C.red))]];
      return [h('h2', {}, 'My key'), h('div', { class: 'keys' }, items.map(([t, s]) => h('div', {}, s, t))), h('h3', {}, 'What each colour means'), h('div', { class: 'swatches' }, d.v.colours.map((c, i) => h('input', { type: 'text', style: '--c:' + col(i), 'aria-label': 'Colour ' + (i + 1), value: c, oninput: (e) => { d.v.colours[i] = e.target.value; d.save(); } }))), field('Rules for this journal', area(d.v, 'note', 'Miss a day? Leave it blank.', d.save, { rows: 5 }))];
    },
    contents() {
      const all = BJ.book.list(), list = all.filter((x) => (x.id && x.kind !== 'day') || x.t === 'opener'), days = (m) => all.filter((x) => x.kind === 'day' && x.m === m);
      return [h('h2', {}, 'Contents'), h('div', { class: 'contents' }, h('span', { class: 'm' }, 'All year'), all.filter((x) => (x.section === 'year' || x.section === 'academic') && x.t !== 'contents').map((x) => btn(BJ.book.label(x), () => BJ.book.toPage(x.key))), list.map((x) => x.t === 'opener' ? [btn(MONTHS[x.m], () => BJ.book.toMonth(x.m), { class: 'm', style: 'color:' + col(x.m) }), days(x.m).length ? h('div', { class: 'daylinks' }, days(x.m).map((y) => btn(parse(y.d.date).getDate(), () => BJ.book.toPage(y.id), { 'aria-label': y.title }))) : ''] : btn(x.title || kinds[x.kind].name, () => BJ.book.toPage(x.id))))];
    },
    opener(p, m) {
      const mo = month(m);
      return [art.month(m), h('div', { class: 'over' }, h('h2', {}, MONTHS[m])), h('div', { class: 'theme' }, area(mo, 'theme', 'Theme for the month', () => { const now = month(m); now.theme = mo.theme; saveMonth(m, now); }, { rows: 2 }))];
    },
    calendar(p, m) {
      const mo = month(m), t = today(), sel = p.ui['cal' + m] || (t.getMonth() === m ? t.getDate() : 1), lead = (new Date(YEAR, m, 1).getDay() + 6) % 7;
      const evs = mo.events[sel] || [];
      const keepEvents = () => { const now = month(m); now.events = mo.events; saveMonth(m, now); };
      return [h('h2', {}, MONTHS[m] + ' ' + YEAR), h('div', { class: 'cal' }, DAYS.map((d) => h('b', {}, d.slice(0, 3))), Array.from({ length: lead }, () => h('i')), Array.from({ length: daysIn(m) }, (_, k) => {
        const d = k + 1, e = mo.events[d] || [], date = new Date(YEAR, m, d);
        return h('button', { type: 'button', class: (e.length ? 'has ' : '') + (isToday(date) ? 'today' : ''), style: e.length ? '--c:' + col(e[0].c) : '', 'aria-pressed': String(d === sel), 'aria-label': short(date) + (e.length ? ': ' + e.map((x) => x.t).join(', ') : ''), onclick: () => { p.ui['cal' + m] = d; p.redraw(); } }, h('b', {}, d), h('span', {}, e[0]?.t || ''), e.length > 1 ? h('span', {}, '+' + (e.length - 1)) : '');
      })), h('div', { class: 'dayevents' }, h('div', { class: 'dayhead' }, h('b', {}, DAYS[(new Date(YEAR, m, sel).getDay() + 6) % 7] + ' ' + sel), btn('Open day page', () => BJ.book.openDay(iso(new Date(YEAR, m, sel))), { class: 'link' })), evs.map((e, i) => h('div', { class: 'ev' }, btn('', () => { e.c = (e.c + 1) % 5; keepEvents(); p.redraw(); }, { style: '--c:' + col(e.c), 'aria-label': 'Change colour of ' + e.t }), h('span', {}, e.t), cross('Remove ' + e.t, () => { evs.splice(i, 1); if (!evs.length) delete mo.events[sel]; keepEvents(); p.redraw(); }))), adder('Add to this day', (x) => { (mo.events[sel] ||= []).push({ t: x, c: evs.length ? evs[evs.length - 1].c + 1 : sel }); keepEvents(); p.redraw(); }))];
    },
    room: (p, m) => [art.room(m, BJ.book.list().filter((x) => x.id && x.m === m).length), h('div', { class: 'over' }, h('h2', {}, 'More ' + MONTHS[m]), h('p', {}, 'There is always room for another page.'))],
    picker: (p, m) => [h('h2', {}, 'Add a page'), h('p', {}, 'It goes into ' + MONTHS[m] + '.'), h('div', { class: 'picker' }, GROUPS.map(([g, name]) => [h('h3', {}, name), h('div', {}, Object.entries(kinds).filter(([, k]) => k.group === g).map(([id, k], i) => btn(k.name, () => BJ.book.addPage(id, m), { title: k.hint })))]))],
  };

  const songCover = (x, p, size, kind = 'song') => cover(x, kind, { w: size, h: size, seed: 'lp ', title: () => x.t, save: p.save });
  const recover = (e) => e.target.parentNode.querySelector('.cov').refresh();

  // ---- pages you add ----
  // the four areas a day's plan has to cover, and the things to look after
  const AREAS = [['work', 'Coursework', C.yellow, 'Add coursework'], ['research', 'Research', C.pink, 'Add research'], ['fun', 'Recreation', C.sky, 'A book to read'], ['social', 'Social life', C.green, 'Someone to see']];
  const CARE = [['meds', 'All medication'], ['breakfast', 'Breakfast'], ['lunch', 'Lunch'], ['dinner', 'Dinner'], ['shower', 'Shower']];
  const missing = (d) => AREAS.filter(([k]) => !d?.plan?.[k]?.length).map(([, name]) => name);
  const GROUPS = [['daily', 'Daily life'], ['books', 'Books'], ['screen', 'Films and shows'], ['music', 'Music'], ['maths', 'Maths']];
  const kinds = {
    day: {
      group: 'daily', name: 'Day', hint: 'Plan, care log and diary', fresh: () => ({ date: iso(today()) }),
      draw(p) {
        const { d, save } = p, plan = (d.plan ||= {}), care = (d.care ||= {}), left = missing(d), all = AREAS.flatMap(([k]) => plan[k] || []);
        const change = () => { const held = BJ.book.due(); save(); p.redraw(); BJ.book.planned(held); };
        const block = (k, name, c, kind) => {
          const box = h('div', { class: 'fact', style: '--c:' + c }, h('label', {}, h('b', {}, name), h('textarea', { rows: 2, value: d[k] ?? '', oninput: (e) => { d[k] = e.target.value; save(); }, onchange: () => box.querySelector('.cov')?.refresh() })));
          if (kind) { const o = ((d.pics ||= {})[k] ||= {}); box.append(cover(o, kind, { w: 46, h: kind === 'book' ? 62 : 46, title: () => d[k], save, quiet: true })); }
          return box;
        };
        return [h('div', { class: 'dayhead' }, h('input', { type: 'date', class: 'in', 'aria-label': 'Go to another day', value: d.date, min: YEAR + '-01-01', max: YEAR + '-12-31', onchange: (e) => { if (e.target.value && parse(e.target.value).getFullYear() === YEAR) BJ.book.openDay(e.target.value); } }),
          h('p', { role: 'status' }, left.length ? 'Still to plan: ' + left.join(', ') : `${all.filter((x) => x.done).length} of ${all.length} done`)),
        h('div', { class: 'plan' }, AREAS.map(([k, name, c, hint]) => h('section', { style: '--c:' + c, 'aria-label': name }, h('h3', {}, name), h('ul', {}, (plan[k] || []).map((x, i) => h('li', { class: x.done ? 'done' : '' }, h('button', { type: 'button', 'aria-pressed': String(!!x.done), 'aria-label': x.t + ' done', onclick: () => { x.done = !x.done; save(); p.redraw(); } }, x.done ? '✓' : ''), h('span', {}, x.t), cross('Remove ' + x.t, () => drop(plan[k], i, p, x.t))))), adder(hint, (t) => { (plan[k] ||= []).push({ t }); change(); })))),
        bits.lecturesOn(d.date, p.redraw), h('h3', {}, 'Looking after myself'), h('div', { class: 'care' }, CARE.map(([k, name]) => btn(name, () => { if (care[k]) delete care[k]; else care[k] = 1; save(); p.redraw(); }, { 'aria-pressed': String(!!care[k]) }))),
        h('h3', {}, 'How did today feel?'), moodPicker(d.date, p.redraw), area(d, 'text', 'What happened today?', save, { class: 'in grow' }),
        h('details', { open: p.ui.more, ontoggle: (e) => { p.ui.more = e.target.open; } }, h('summary', {}, 'Reading, song, weather and a tiny joy'), h('div', { class: 'facts' }, block('read', 'Reading', C.yellow, 'book'), block('song', 'Song', C.pink, 'song'), block('sky', 'Weather', C.sky)), h('div', { class: 'joyrow' }, field('Tiny joy', input(d, 'joy', 'Something small that went right', save)), field('Pages read', h('input', { type: 'number', min: 0, max: 5000, inputmode: 'numeric', class: 'in', value: bits.pagesOn(d.date) ?? '', onchange: (e) => bits.setPages(d.date, +e.target.value) }))))];
      },
      title: (d) => { const x = parse(d.date); return DAYS[(x.getDay() + 6) % 7] + ' ' + x.getDate(); },
    },
    week: {
      group: 'daily', name: 'Week', hint: 'Seven days, one page', fresh: (m, used) => { const t = today(); let w = monday(t.getMonth() === m ? t : new Date(YEAR, m, 1)); while (used.includes(iso(w)) && plus(w, 7).getMonth() === m) w = plus(w, 7); return { start: iso(w), days: {}, tasks: [] }; },
      title: (d) => 'Week of ' + short(parse(d.start)),
      draw(p) {
        const { d, save } = p, s = parse(d.start), move = (n) => { d.start = iso(plus(s, n)); save(); p.redraw(); };
        return [h('div', { class: 'steps' }, btn('Earlier week', () => move(-7)), btn('Later week', () => move(7))), h('div', { class: 'rows week' }, DAYS.map((x, i) => h('label', {}, h('b', { style: '--c:' + col(i + 2) }, x.slice(0, 3) + ' ' + plus(s, i).getDate()), h('textarea', { class: 'in', rows: 2, value: d.days[i] ?? '', oninput: (e) => { d.days[i] = e.target.value; save(); } })))), tasks(p, 'Carry over')];
      },
    },
    habits: {
      group: 'daily', name: 'Habits', hint: 'A dot for each day', fresh: () => ({ list: ['Read', 'Move', 'Practise music', 'One lemma', 'Early night'].map((t) => ({ t, on: {} })) }),
      draw(p) {
        const { d, save } = p, n = daysIn(p.m);
        return [d.list.map((x, i) => h('div', { class: 'habit', style: '--c:' + [C.red, C.green, C.blue, C.yellow, C.pink, C.sky][i % 6] }, h('div', {}, input(x, 't', 'Habit', save), h('span', {}, Object.keys(x.on).length + ' of ' + n + ' days'), cross('Remove ' + x.t, () => drop(d.list, i, p, x.t || 'that habit'))), h('div', { class: 'dots' }, Array.from({ length: n }, (_, k) => h('button', { type: 'button', 'aria-label': x.t + ', ' + (k + 1) + ' ' + MONTHS[p.m], 'aria-pressed': String(!!x.on[k + 1]), onclick: () => { if (x.on[k + 1]) delete x.on[k + 1]; else x.on[k + 1] = 1; save(); p.redraw(); } }, k + 1))))), d.list.length < 6 ? adder('Add a habit', (t) => { d.list.push({ t, on: {} }); save(); p.redraw(); }) : ''];
      },
    },
    joys: {
      group: 'daily', name: 'Tiny joys', hint: 'A jar of good things', fresh: () => ({ list: [] }),
      draw(p) {
        const { d, save } = p, r = rng(p.id), n = Math.min(d.list.length, 40);
        const jar = art.sketch(h('svg', { viewBox: '0 0 456 270', class: 'wide', role: 'img', 'aria-label': 'Jar holding ' + d.list.length + ' notes' }, art.box(0, 0, 456, 270, C.sky), art.box(166, 18, 124, 26, C.red), art.path('M172 44h112q34 24 34 62v124q0 28-28 28H166q-28 0-28-28V106q0-38 34-62z', C.page),
          Array.from({ length: n }, (_, i) => h('g', { transform: `translate(${166 + (i % 4) * 41 + r.int(-5, 5)} ${236 - Math.floor(i / 4) * 17}) rotate(${r.int(-22, 22)})` }, art.box(-19, -11, 38, 22, col(i))))));
        return [jar, adder('Something small that went right', (t) => { d.list.push({ t }); save(); p.redraw(); }), h('ul', { class: 'rows tight' }, d.list.map((x, i) => h('li', {}, h('b', { style: '--c:' + col(i) }, i + 1), input(x, 't', 'Tiny joy', save), cross('Remove joy ' + (i + 1), () => drop(d.list, i, p, 'that joy')))).reverse())];
      },
    },
    blank: { group: 'daily', name: 'Dot grid', hint: 'Anything at all', fresh: () => ({}), draw: (p) => [area(p.d, 'text', 'Anything at all', p.save, { class: 'in grow bare' })] },
    shelf: {
      group: 'books', name: 'Bookshelf', hint: 'Colour in what you finish', fresh: () => ({ list: [] }),
      draw(p) {
        const { d, save } = p, done = d.list.filter((x) => x.done).length;
        const finish = (b) => { b.done = !b.done; if (b.done) b.on = bits.dayIn(p.m); save(); p.redraw(); };
        const rows = [[]]; let x = 6;
        d.list.forEach((b, i) => { const r = rng('spine ' + b.t), w = r.int(32, 48), H = Math.min(176, Math.max(r.int(128, 160), Math.min(b.t.length, 24) * 8 + 22)); if (x + w > 450) { rows.push([]); x = 6; } rows[rows.length - 1].push({ b, i, x, w, H }); x += w + 5; });
        while (rows.length < 2) rows.push([]);
        const svg = h('svg', { viewBox: `0 0 456 ${rows.length * 205}`, class: 'wide', 'aria-hidden': 'true' }, rows.map((row, y) => { const base = y * 205 + 188; return [row.map(({ b, i, x, w, H }) => pictureIn(h('g', { class: 'spine' + (b.done ? ' read' : ''), onclick: () => finish(b) }, art.box(x, base - H, w, H, b.done ? [...COLS, C.blue][hash(b.t) % 6] : C.page, { stroke: [...COLS, C.blue][hash(b.t) % 6], 'stroke-width': 2.5 }), h('text', { transform: `translate(${x + w / 2 + 5} ${base - 9}) rotate(-90)`, fill: b.done ? C.ink : C.text }, b.t.length > 24 ? b.t.slice(0, 22) + '…' : b.t)), b, 'book', b.t, '', { x: x + 1.5, y: base - H + 1.5, width: w - 3, height: H - 3 }, true)), art.box(0, base, 456, 11, C.text)]; }));
        return [h('p', {}, d.list.length ? `${done} of ${d.list.length} finished. Tap a spine to colour it in.` : 'Add the books you hope to read, then colour each spine in as you finish it.'), svg, adder('Add a book', (t) => { d.list.push({ t }); save(); p.redraw(); }), d.list.length ? h('details', { open: p.ui.edit, ontoggle: (e) => { p.ui.edit = e.target.open; } }, h('summary', {}, 'Edit the list'), h('ul', { class: 'rows tight pics' }, d.list.map((b, i) => h('li', {}, h('button', { type: 'button', style: '--c:' + col(i), 'aria-pressed': String(!!b.done), 'aria-label': b.t + ' finished', onclick: () => finish(b) }, b.done ? '✓' : ''), cover(b, 'book', { w: 30, h: 42, title: () => b.t, save, after: p.redraw }), h('input', { type: 'text', class: 'in', 'aria-label': 'Title', value: b.t, onchange: (e) => { b.t = e.target.value.trim() || b.t; save(); p.redraw(); } }), cross('Remove ' + b.t, () => drop(d.list, i, p, b.t)))))) : ''];
      },
    },
    book: {
      group: 'books', name: 'Book', hint: 'Notes and a rating', fresh: () => ({}), title: (d) => words(d.title) || 'A book',
      draw: (p) => { const story = about(p.d, 'book', () => p.d.title, () => p.d.by, true); return [h('div', { class: 'beside' }, cover(p.d, 'book', { w: 150, h: 200, title: () => p.d.title, by: () => p.d.by, save: p.save, about: story }), h('div', {}, input(p.d, 'title', 'Title', p.save, { onchange: p.redraw }), input(p.d, 'by', 'Author', p.save, { onchange: (e) => { e.target.closest('.beside').querySelector('.cov').refresh(); story.refresh(); } }), field('Finished', h('input', { type: 'date', class: 'in', value: p.d.on ?? '', onchange: (e) => { p.d.on = e.target.value; p.save(); } })), starsRow(p.d, p))), story, field('What stayed with me', area(p.d, 'text', 'Notes', p.save, { rows: 4 })), field('Favourite line', area(p.d, 'line', 'Copy it out here', p.save, { rows: 2 })), field('Pairs with', input(p.d, 'pair', 'Music, weather, a snack', p.save))]; },
    },
    lines: {
      group: 'books', name: 'Lines I kept', hint: 'Sentences worth saving', fresh: () => ({ list: [] }),
      draw: (p) => [p.d.list.map((x, i) => h('div', { class: 'quote', style: '--c:' + col(i + 1) }, area(x, 'q', 'The line', p.save, { rows: Math.min(6, Math.ceil((x.q || '').length / 42) + 1) }), h('div', {}, input(x, 'by', 'Who wrote it', p.save), cross('Remove this line', () => drop(p.d.list, i, p, 'that line'))))), adder('Add a line', (q) => { p.d.list.push({ q, by: '' }); p.save(); p.redraw(); })],
    },
    repeat: {
      group: 'music', name: 'On repeat', hint: 'Plays, as bars', fresh: () => ({ list: [] }),
      draw(p) {
        const max = Math.max(1, ...p.d.list.map((x) => x.n || 0));
        const disc = art.sketch(h('svg', { viewBox: '0 0 456 230', class: 'wide', 'aria-hidden': 'true' }, art.box(0, 0, 456, 230, C.red), art.dot(200, 115, 102, C.desk), [80, 62].map((r) => h('circle', { cx: 200, cy: 115, r, fill: 'none', stroke: '#fff', 'stroke-opacity': 0.3, 'stroke-width': 2 })), art.dot(200, 115, 38, C.yellow), art.dot(200, 115, 5, C.desk), h('path', { d: 'M384 34v94l-94 40', fill: 'none', stroke: C.text, 'stroke-width': 8 }), art.dot(384, 34, 16, C.sky)));
        // the most played one goes on the turntable
        const star = [...p.d.list].sort((a, b) => (b.n || 0) - (a.n || 0))[0];
        if (star) { disc.append(h('defs', {}, h('clipPath', { id: 'label' + p.id }, h('circle', { cx: 200, cy: 115, r: 44 })))); pictureIn(disc, star, 'any', star.t, '', { x: 156, y: 71, width: 88, height: 88, 'clip-path': `url(#label${p.id})` }); }
        return [disc, p.d.list.map((x, i) => h('div', { class: 'play' }, songCover(x, p, 56, 'any'), input(x, 't', 'Song or album', p.save, { onchange: recover }), cross('Remove ' + x.t, () => drop(p.d.list, i, p, x.t || 'that row')), h('div', { class: 'track' }, h('div', { style: `--c:${col(i + 1)};width:${(100 * (x.n || 0)) / max}%` })), h('div', { class: 'count' }, btn('−', () => { x.n = Math.max(0, x.n - 1); p.save(); p.redraw(); }, { 'aria-label': 'One fewer play' }), h('span', {}, x.n + (x.n === 1 ? ' play' : ' plays')), btn('+', () => { x.n++; p.save(); p.redraw(); }, { 'aria-label': 'One more play' })))), adder('Song or album, artist', (t) => { p.d.list.push({ t, n: 1 }); p.save(); p.redraw(); })];
      },
    },
    mixtape: {
      group: 'music', name: 'Mixtape', hint: 'A list for the month', fresh: () => ({ label: '', list: [] }),
      draw: (p) => [art.sketch(h('svg', { viewBox: '0 0 456 200', class: 'wide', 'aria-hidden': 'true' }, art.box(0, 0, 456, 200, C.sky), art.box(110, 18, 236, 164, C.desk, { rx: 12 }), art.box(132, 38, 192, 84, C.yellow), [184, 272].flatMap((x) => [art.dot(x, 88, 21, C.red), art.dot(x, 88, 8, C.text)]), art.path('M162 182l13-36h106l13 36z', C.pink))), field('Label', input(p.d, 'label', 'For cold bus rides', p.save)), h('ol', { class: 'rows pics' }, p.d.list.map((x, i) => h('li', {}, h('b', { style: '--c:' + col(i) }, i + 1), songCover(x, p, 40), input(x, 't', 'Song', p.save, { onchange: recover }), cross('Remove ' + x.t, () => drop(p.d.list, i, p, x.t || 'that song'))))), adder('Song, artist', (t) => { p.d.list.push({ t }); p.save(); p.redraw(); })],
    },
    album: {
      group: 'music', name: 'Album', hint: 'One record, properly', fresh: () => ({}), title: (d) => words(d.title) || 'An album',
      draw: (p) => [h('div', { class: 'beside' }, cover(p.d, 'album', { w: 180, h: 180, seed: 'lp ', title: () => p.d.title, by: () => p.d.by, save: p.save }), h('div', {}, input(p.d, 'title', 'Album', p.save, { onchange: p.redraw }), input(p.d, 'by', 'Artist', p.save, { onchange: (e) => e.target.closest('.beside').querySelector('.cov').refresh() }), input(p.d, 'best', 'Best track', p.save), starsRow(p.d, p))), field('Where I was listening', input(p.d, 'where', 'The late bus, mostly', p.save)), field('What I heard', area(p.d, 'text', 'Notes', p.save, { rows: 10 }))],
    },
    proofmap: { group: 'maths', name: 'Proof map', hint: 'Which lemmas are done', fresh: () => ({ goal: '', nodes: [] }), draw: proofmap },
    proof: {
      group: 'maths', name: 'Proof', hint: 'Statement and attempt', fresh: () => ({ st: 0 }), title: (d) => words(d.name) || 'A proof',
      draw: (p) => [input(p.d, 'name', 'Name of the result', p.save), h('div', { class: 'moods', role: 'group', 'aria-label': 'Status' }, [['Trying', C.yellow], ['Stuck', C.red], ['Proved', C.green]].map(([t, c], i) => btn(t, () => { p.d.st = i; p.save(); p.redraw(); }, { style: '--c:' + c, 'aria-pressed': String(p.d.st === i) }))), field('Statement', area(p.d, 'say', 'For all …', p.save, { rows: 3 })), field('Attempt', area(p.d, 'try', 'Suppose …', p.save, { rows: 8, class: 'in code', spellcheck: 'false' })), field('Where it is stuck', input(p.d, 'gap', 'sorry', p.save))],
    },
    papers: {
      group: 'maths', name: 'Papers', hint: 'Queued, reading, read', fresh: () => ({ list: [] }),
      draw: (p) => [h('p', {}, 'One sentence in your own words before a paper counts as read.'), p.d.list.map((x, i) => h('div', { class: 'paper' }, input(x, 't', 'Title', p.save), btn(['Queued', 'Reading', 'Read'][x.st], () => { x.st = (x.st + 1) % 3; p.save(); p.redraw(); }, { style: '--c:' + [C.sky, C.yellow, C.green][x.st], title: 'Change status' }), cross('Remove ' + x.t, () => drop(p.d.list, i, p, x.t || 'that paper')), input(x, 'by', 'Authors', p.save), input(x, 'say', 'In my own words', p.save))), adder('Add a paper', (t) => { p.d.list.push({ t, by: '', say: '', st: 0 }); p.save(); p.redraw(); })],
    },
    chain: { group: 'maths', name: 'Mood chain', hint: 'Your moods, as Markov', fresh: () => ({ year: false }), draw: chain },
    walk: { group: 'maths', name: 'Good days, bad days', hint: 'Your year as a walk', fresh: () => ({}), draw: walk },
  };

  function tasks(p, title) {
    const { d, save } = p;
    return h('div', { class: 'tasks' }, h('h3', {}, title), d.tasks.map((t, i) => h('div', { class: t.done ? 'done' : '' }, h('button', { type: 'button', 'aria-pressed': String(!!t.done), 'aria-label': t.t + ' done', onclick: () => { t.done = !t.done; save(); p.redraw(); } }, t.done ? '×' : '•'), input(t, 't', 'Task', save), cross('Remove ' + t.t, () => drop(d.tasks, i, p, 'that task')))), adder('Add a task', (t) => { d.tasks.push({ t }); save(); p.redraw(); }));
  }

  // Lemmas in layers: each one sits below everything it depends on.
  function proofmap(p) {
    const { d, save } = p, by = Object.fromEntries(d.nodes.map((n) => [n.id, n]));
    const rank = (n, seen = []) => Math.max(0, ...n.deps.filter((x) => by[x] && !seen.includes(x)).map((x) => 1 + rank(by[x], [...seen, n.id])));
    const needs = (a, b) => a === b || by[a].deps.some((x) => by[x] && needs(x, b)); // does a rest on b?
    const layers = []; d.nodes.forEach((n) => (layers[rank(n)] ||= []).push(n));
    const lines = []; layers.forEach((l) => { for (let i = 0; i < l.length; i += 3) lines.push(l.slice(i, i + 3)); });
    const pos = {}; lines.forEach((l, y) => l.forEach((n, i) => { pos[n.id] = [(456 * (i + 1)) / (l.length + 1) + (l.length === 3 ? (i - 1) * 38 : l.length === 2 ? (i - 0.5) * 80 : 0), 30 + y * 74]; }));
    const colour = [C.line, C.yellow, C.green], sel = by[p.ui.node], open = d.nodes.filter((n) => n.st !== 2).length;
    const out = [input(d, 'goal', 'The goal, such as: optional stopping, in Lean, by spring', save)];
    if (d.nodes.length) out.push(h('svg', { viewBox: `0 0 456 ${lines.length * 74 - 14}`, class: 'wide map', role: 'group', 'aria-label': 'Lemmas and what they depend on' }, d.nodes.flatMap((n) => n.deps.filter((x) => pos[x]).map((x) => h('path', { d: `M${pos[x][0]} ${pos[x][1] + 21}L${pos[n.id][0]} ${pos[n.id][1] - 21}`, stroke: C.line, 'stroke-width': 2 }))), d.nodes.map((n) => { const [x, y] = pos[n.id], pick = () => { p.ui.node = n.id === p.ui.node ? null : n.id; p.redraw(); }; return h('g', { class: 'node', tabindex: 0, role: 'button', 'aria-label': n.t + ', ' + ['not started', 'in progress', 'proved'][n.st], onclick: pick, onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } } }, art.box(x - 72, y - 21, 144, 42, n.st === 2 ? C.green : C.page, { rx: 21, stroke: n === sel ? C.text : colour[n.st], 'stroke-width': n === sel ? 5 : 3 }), h('text', { x, y: y + 5, 'text-anchor': 'middle', fill: n.st === 2 ? C.ink : C.text }, n.t.length > 17 ? n.t.slice(0, 16) + '…' : n.t)); })), h('p', { class: 'sorry' }, h('b', {}, open), open ? ' still to prove' : ' left. All proved!'));
    else out.push(h('p', {}, 'Add each lemma you need. Then tap one to say what it depends on, and mark it proved when it is.'));
    if (sel) out.push(h('div', { class: 'edit' }, h('input', { type: 'text', class: 'in', 'aria-label': 'Lemma name', value: sel.t, onchange: (e) => { sel.t = e.target.value.trim() || sel.t; save(); p.redraw(); } }), h('div', { class: 'moods' }, ['Not started', 'In progress', 'Proved'].map((t, i) => btn(t, () => { sel.st = i; save(); p.redraw(); }, { style: '--c:' + [C.sky, C.yellow, C.green][i], 'aria-pressed': String(sel.st === i) }))), d.nodes.some((n) => n !== sel && !needs(n.id, sel.id)) ? h('fieldset', {}, h('legend', {}, 'Depends on'), d.nodes.filter((n) => n !== sel && !needs(n.id, sel.id)).map((n) => h('label', {}, h('input', { type: 'checkbox', ...(sel.deps.includes(n.id) ? { checked: true } : {}), onchange: () => { sel.deps = sel.deps.includes(n.id) ? sel.deps.filter((x) => x !== n.id) : [...sel.deps, n.id]; save(); p.redraw(); } }), n.t))) : '', btn('Remove this lemma', () => { const i = d.nodes.indexOf(sel); p.ui.node = null; drop(d.nodes, i, p, sel.t); }, { class: 'plain' })));
    out.push(adder('Add a lemma', (t) => { d.nodes.push({ id: uid(), t, st: 0, deps: [] }); save(); p.redraw(); }));
    return out;
  }

  // Counts how often each mood was followed by each other mood on the next day.
  function chain(p) {
    const start = MONTHS.slice(0, p.m).reduce((n, _, i) => n + daysIn(i), 0), all = allMoods();
    const run = p.d.year ? all : all.slice(start, start + daysIn(p.m));
    const n = MOODS.map(() => MOODS.map(() => 0)), share = MOODS.map(() => 0);
    let pairs = 0, days = 0;
    run.forEach((a, i) => { if (a == null) return; share[a]++; days++; const b = run[i + 1]; if (b != null) { n[a][b]++; pairs++; } });
    const P = n.map((row) => { const s = row.reduce((x, y) => x + y, 0); return row.map((x) => (s ? x / s : 0)); });
    const toggle = h('div', { class: 'moods' }, [MONTHS[p.m], 'Whole year'].map((t, i) => btn(t, () => { p.d.year = !!i; p.save(); p.redraw(); }, { style: '--c:' + [C.sky, C.pink][i], 'aria-pressed': String(!!p.d.year === !!i) })));
    if (pairs < 1) return [toggle, h('p', {}, 'Mark two days in a row in Year in pixels, and this page starts to fill itself in.'), btn('Go to Year in pixels', () => BJ.book.toPage('pixels'), { class: 'plain' })];
    const at = (i) => { const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5; return [228 + 122 * Math.cos(a), 158 + 112 * Math.sin(a)]; }, kids = [];
    P.forEach((row, a) => row.forEach((q, b) => {
      if (!q || a === b) return;
      const [x, y] = at(a), [X, Y] = at(b), L = Math.hypot(X - x, Y - y), ux = (X - x) / L, uy = (Y - y) / L, bend = 16;
      kids.push(h('path', { d: `M${x + ux * 36 - uy * 6} ${y + uy * 36 + ux * 6}Q${(x + X) / 2 - uy * bend} ${(y + Y) / 2 + ux * bend} ${X - ux * 42 - uy * 6} ${Y - uy * 42 + ux * 6}`, fill: 'none', stroke: MOODS[a][1], 'stroke-width': 1.5 + q * 6, 'marker-end': 'url(#tip)' }));
    }));
    const svg = h('svg', { viewBox: '0 0 456 312', class: 'wide', 'aria-hidden': 'true' }, h('defs', {}, h('marker', { id: 'tip', viewBox: '0 0 10 10', refX: 6, refY: 5, markerWidth: 12, markerHeight: 12, markerUnits: 'userSpaceOnUse', orient: 'auto' }, art.path('M0 0L10 5 0 10z', C.text))), kids, MOODS.map(([t, c], i) => { const [x, y] = at(i); return [h('circle', { cx: x, cy: y, r: 34, fill: C.page, stroke: c, 'stroke-width': 3 }), h('text', { x, y: y + 5, 'text-anchor': 'middle', fill: c }, t)]; }));
    return [toggle, svg, h('table', {}, h('caption', {}, 'Chance of tomorrow’s mood, given today’s'), h('tr', {}, h('th', {}, 'Today'), MOODS.map(([t]) => h('th', { scope: 'col' }, t))), MOODS.map(([t, c], a) => h('tr', {}, h('th', { scope: 'row', style: 'color:' + c }, t), P[a].map((q) => h('td', { style: q ? `background:${c}${Math.round(40 + q * 215).toString(16).padStart(2, '0')};color:${q > 0.45 ? C.ink : C.text}` : '' }, q ? q.toFixed(2) : '·'))))), h('p', {}, `From ${pairs} ${pairs === 1 ? 'step' : 'steps'} between days. Most common so far: ${MOODS[share.indexOf(Math.max(...share))][0].toLowerCase()}, ${Math.max(...share)} of ${days} days.`)];
  }

  function walk() {
    const all = allMoods(), ys = [0]; let last = 0;
    all.forEach((m, i) => { ys.push(ys[i] + (m == null ? 0 : MOODS[m][2])); if (m != null) last = i + 1; });
    const run = ys.slice(0, last + 1), hi = Math.max(...run), lo = Math.min(...run), top = Math.max(hi, 4), low = Math.min(lo, -4), X = (i) => (i * 456) / 365, Y = (v) => 18 + ((top - v) * 260) / (top - low);
    let day = 0;
    const svg = h('svg', { viewBox: '0 0 456 312', class: 'wide', role: 'img', 'aria-label': `Random walk of the year, now at ${run[last]}` }, h('path', { d: `M0 ${Y(0)}H456`, stroke: C.line, 'stroke-width': 2, 'stroke-dasharray': '3 7' }), h('path', { d: 'M' + run.map((v, i) => X(i).toFixed(1) + ' ' + Y(v).toFixed(1)).join('L'), fill: 'none', stroke: C.sky, 'stroke-width': 3, 'stroke-linejoin': 'round' }), art.dot(X(last), Y(run[last]), 7, C.yellow), MONTHS.map((m, i) => { const x = X(day); day += daysIn(i); return h('text', { x: x + 10, y: 308, fill: C.text }, m[0]); }));
    const good = all.filter((m) => m != null && MOODS[m][2] > 0).length, zero = run.filter((v, i) => i && v === 0 && run[i - 1] !== 0).length;
    const fact = (n, t, c) => h('div', {}, h('b', { style: 'color:' + c }, n), t);
    return [h('p', {}, 'Glowing or good, step up. Tired or rough, step down. Steady days and blanks stay level.'), svg, h('div', { class: 'big' }, fact((run[last] > 0 ? '+' : '') + run[last], 'where it stands', C.yellow), fact((hi > 0 ? '+' : '') + hi, 'highest point', C.sky), fact(good, good === 1 ? 'good day' : 'good days', C.pink), fact(zero, zero === 1 ? 'return to zero' : 'returns to zero', C.green)), last ? '' : h('p', {}, 'It draws itself as you fill in Year in pixels.')];
  }

  const bits = { input, area, field, btn, cross, adder, drop, col, short, month, saveMonth, dayInput, pixelGrid };
  BJ.pages = { fixed, kinds, uid, bits, missing };
})();
