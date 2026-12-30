// Classes, resolutions, pages read, films, bingo and book dice.
(() => {
  const { h, C, COLS, MONTHS, DAYS, YEAR, daysIn, iso, parse, plus, monday, today, art, store } = BJ;
  const { about, cover } = BJ.covers;
  const { fixed, kinds, bits } = BJ.pages, { input, area, field, btn, cross, adder, drop, col, short, month, saveMonth } = bits;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const on = (x) => ({ 'aria-pressed': String(!!x) });
  // the date to record when something is finished on a page belonging to month m
  bits.dayIn = (m) => { const t = today(); if (m == null) return iso(t); return iso(t.getMonth() === m ? t : new Date(YEAR, m, m < t.getMonth() ? daysIn(m) : 1)); };

  // ---- classes ----
  const SEM = { from: YEAR + '-01-01', to: YEAR + '-05-31', list: [] };
  function lectures(sem, c) {
    const out = new Set(Object.keys(c.log));
    for (let d = parse(sem.from), end = parse(sem.to); d <= end; d = plus(d, 1)) if (c.days.includes((d.getDay() + 6) % 7)) out.add(iso(d));
    return [...out].sort();
  }
  // lectures so far that were not cancelled: how many attended, how many with notes
  function record(sem, c) {
    const now = iso(new Date()), all = lectures(sem, c).filter((s) => !c.log[s]?.x), past = all.filter((s) => s < now || c.log[s]?.a || c.log[s]?.n);
    return { all, past, went: past.filter((s) => c.log[s]?.a).length, notes: past.filter((s) => c.log[s]?.n).length };
  }
  // Went, Notes and No class: the same three marks wherever a lecture is shown
  function mark3(c, s, k) { const l = (c.log[s] ||= {}); if (l[k]) delete l[k]; else l[k] = 1; if (k === 'x' && l.x) { delete l.a; delete l.n; } if (k !== 'x') delete l.x; if (!Object.keys(l).length) delete c.log[s]; }
  const marks = (l, who, fn) => [['a', 'Went'], ['n', 'Notes'], ['x', 'No class']].map(([k, name]) => btn(name, () => fn(k), { ...on(l[k]), 'aria-label': name + ': ' + who }));
  bits.lecturesOf = lectures;
  // one day's lectures, for that day's page
  bits.lecturesOn = (s, redraw) => {
    const sem = store.get('classes'), today = (sem?.list || []).map((c, i) => [c, i]).filter(([c]) => lectures(sem, c).includes(s));
    if (!today.length) return '';
    return [h('h3', {}, 'Lectures'), h('div', { class: 'lectures dense' }, today.map(([c, i]) => { const l = c.log[s] || {}; return h('div', { class: l.x ? 'off' : '', style: '--c:' + col(c.c) }, h('span', { title: c.t }, c.t), marks(l, c.t, (k) => { const now = store.get('classes'); mark3(now.list[i], s, k); store.put('classes', now); redraw(); })); }))];
  };
  fixed.classes = (p) => {
    const { v: sem, save } = p.doc('classes', structuredClone(SEM));
    const t = today(), start = parse(sem.from) > t ? parse(sem.from) : parse(sem.to) < t ? parse(sem.to) : t;
    const w = parse(p.ui.week || iso(monday(start))), move = (n) => { p.ui.week = iso(plus(w, n)); p.redraw(); };
    const week = Array.from({ length: 7 }, (_, i) => iso(plus(w, i))).flatMap((s) => sem.list.filter((c) => lectures(sem, c).includes(s)).map((c) => [s, c]));
    const flip = (c, s, k) => { mark3(c, s, k); save(); p.redraw(); BJ.book.refresh('resolutions'); };
    const date = (k, name) => h('label', {}, name, h('input', { type: 'date', class: 'in', value: sem[k], onchange: (e) => { if (e.target.value) { sem[k] = e.target.value; save(); p.redraw(); BJ.book.refresh('resolutions'); } } }));
    return [h('h2', {}, 'Attendance'), h('div', { class: 'term' }, date('from', 'Semester starts'), date('to', 'Ends')),
      sem.list.length ? [h('div', { class: 'steps mid' }, btn('Earlier', () => move(-7)), h('b', {}, 'Week of ' + short(w)), btn('Later', () => move(7))),
        week.length ? h('div', { class: 'lectures' + (week.length > 10 ? ' dense' : '') }, week.map(([s, c], i) => { const l = c.log[s] || {}, d = parse(s), who = c.t + ', ' + short(d); return h('div', { class: (l.x ? 'off ' : '') + (i && week[i - 1][0] !== s ? 'newday' : '') }, h('b', { style: '--c:' + col(c.c) }, DAYS[(d.getDay() + 6) % 7].slice(0, 3) + ' ' + d.getDate()), h('span', { title: c.t }, c.t), marks(l, who, (k) => flip(c, s, k))); })) : h('p', {}, 'No lectures this week.')] : h('p', {}, 'Add each class, then choose the days it meets. Every lecture in the semester will appear here to tick off.'),
      h('details', { open: p.ui.edit ?? !sem.list.length, ontoggle: (e) => { p.ui.edit = e.target.open; } }, h('summary', {}, sem.list.length ? `Edit my ${sem.list.length} classes` : 'My classes'), sem.list.map((c, i) => h('div', { class: 'class' }, h('i', { style: '--c:' + col(c.c) }), input(c, 't', 'Class name', save, { onchange: () => { p.redraw(); BJ.book.refresh('resolutions'); } }), h('div', { role: 'group', 'aria-label': 'Days ' + c.t + ' meets' }, DAYS.map((x, k) => btn(x.slice(0, 2), () => { c.days = c.days.includes(k) ? c.days.filter((y) => y !== k) : [...c.days, k]; save(); p.redraw(); BJ.book.refresh('resolutions'); }, { ...on(c.days.includes(k)), 'aria-label': x }))), cross('Remove ' + c.t, () => drop(sem.list, i, { save, redraw: () => { p.redraw(); BJ.book.refresh('resolutions'); } }, c.t)))),
      adder('Add a class', (x) => { sem.list.push({ t: x, c: sem.list.length, days: [], log: {} }); save(); p.redraw(); BJ.book.refresh('resolutions'); }))].flat();
  };

  // ---- books finished, gathered from everywhere they can be recorded ----
  function finished() {
    const seen = new Map(), add = (t, s, x) => { const k = String(t || '').trim().toLowerCase(); if (k && s && parse(s).getFullYear() === YEAR && !seen.has(k)) seen.set(k, { ...x, t: String(t).trim(), on: s }); };
    BJ.book.list().filter((x) => x.id).forEach((x) => { if (x.kind === 'book') add(x.d.title, x.d.on, { stars: x.d.stars, page: x.id, by: x.d.by, pic: x.d.pic }); if (x.kind === 'shelf' || x.kind === 'dice') (x.d.list || []).forEach((b) => b?.done && add(b.t, b.on, { page: x.id, pic: b.pic })); });
    (store.get('reads')?.list || []).forEach((b) => add(b.t, b.on, b));
    return MONTHS.map((_, m) => [...seen.values()].filter((b) => parse(b.on).getMonth() === m));
  }
  const AIM = 5;
  fixed.resolutions = (p) => {
    const sem = { ...structuredClone(SEM), ...store.get('classes') }, recs = sem.list.map((c) => [c, record(sem, c)]), sum = (k) => recs.reduce((n, [, r]) => n + (k === 'past' ? r.past.length : r[k]), 0);
    const past = sum('past'), pct = (n) => (past ? Math.round((100 * n) / past) + '%' : 'None yet'), books = finished(), m = p.ui.m ?? today().getMonth(), reads = p.doc('reads', { list: [] });
    const met = books.filter((b) => b.length >= AIM).length;
    return [h('h2', {}, 'Resolutions'), h('h3', {}, 'Go to every lecture, take notes in every one'),
      h('div', { class: 'big two' }, h('div', {}, h('b', { style: 'color:' + C.green }, pct(sum('went'))), past ? `went to ${sum('went')} of ${past}` : 'lectures attended'), h('div', {}, h('b', { style: 'color:' + C.yellow }, pct(sum('notes'))), past ? `notes for ${sum('notes')} of ${past}` : 'lectures with notes')),
      recs.length ? [recs.map(([c, r]) => h('div', { class: 'attend' + (recs.length > 5 ? ' dense' : '') }, h('b', {}, c.t), h('span', {}, `${r.went} went, ${r.notes} notes, ${r.all.length - r.past.length} to come`), h('div', { role: 'img', 'aria-label': c.t + ': one square per lecture' }, r.all.map((s) => { const l = c.log[s] || {}, gone = r.past.includes(s); return h('i', { title: short(parse(s)), class: gone ? (l.a && l.n ? 'both' : l.a ? 'went' : l.n ? 'notes' : 'miss') : '' }); })))), h('p', { class: 'legend' }, [['both', 'Went, with notes'], ['went', 'Went only'], ['notes', 'Notes only'], ['miss', 'Missed']].map(([k, t]) => h('span', {}, h('i', { class: k }), t)))] : h('p', {}, 'Your classes are on the page opposite.'),
      h('h3', {}, `Read ${AIM} books every month`), h('div', { class: 'shelfyear' }, MONTHS.map((x, i) => btn([h('b', {}, x.slice(0, 3)), h('span', { class: 'pips' }, Array.from({ length: AIM }, (_, k) => h('i', { style: k < books[i].length ? '--c:' + col(k) : '' }))), h('span', {}, books[i].length)], () => { p.ui.m = i; p.redraw(); }, { ...on(i === m), 'aria-label': `${x}: ${books[i].length} of ${AIM} books` }))),
      h('p', {}, h('b', {}, MONTHS[m] + ': '), books[m].length ? books[m].map((b) => b.t).join(', ') + '.' : 'no books finished yet.', met ? ` ${met} ${met === 1 ? 'month' : 'months'} on target.` : ''),
      adder('Finished a book in ' + MONTHS[m], (t) => { reads.v.list.push({ t, on: bits.dayIn(m) }); reads.save(); p.redraw(); }),
      reads.v.list.some((b) => parse(b.on).getMonth() === m) ? h('ul', { class: 'rows tight plainrows' }, reads.v.list.map((b, i) => parse(b.on).getMonth() === m && h('li', {}, h('span', {}, b.t), cross('Remove ' + b.t, () => drop(reads.v.list, i, { save: reads.save, redraw: p.redraw }, b.t))))) : ''].flat();
  };

  // ---- pages read, one square a day ----
  const STEPS = [[1, '1 to 14', '#434f7e'], [15, '15 to 29', '#8ea5e6'], [30, '30 to 59', '#b3d3f4'], [60, '60 or more', '#f6efd8']];
  const shade = (n) => STEPS.filter(([lo]) => n >= lo).pop()?.[2];
  bits.setPages = (s, n) => { const d = parse(s), mo = month(d.getMonth()); mo.pages ||= {}; if (n > 0) mo.pages[d.getDate()] = Math.round(n); else delete mo.pages[d.getDate()]; saveMonth(d.getMonth(), mo); };
  bits.pagesOn = (s) => month(parse(s).getMonth()).pages?.[parse(s).getDate()];
  fixed.reading = (p) => {
    const sel = p.ui.day || iso(today()); let total = 0, days = 0;
    const grid = bits.pixelGrid(sel, (mo, d) => { const n = mo.pages?.[d]; if (n) { total += n; days++; } return shade(n); }, (s) => { p.ui.day = s; p.redraw(); }, 'Pages read on each day of the year');
    const n = h('input', { type: 'number', min: 0, max: 5000, inputmode: 'numeric', class: 'in', 'aria-label': 'Pages read', placeholder: 'Pages', value: bits.pagesOn(sel) ?? '', onchange: (e) => { bits.setPages(sel, +e.target.value); p.redraw(); } });
    return [h('h2', {}, 'Pages read'), h('div', { class: 'inline' }, bits.dayInput(sel, (s) => { p.ui.day = s; p.redraw(); }), n, h('span', {}, `${total.toLocaleString('en-GB')} pages over ${days} ${days === 1 ? 'day' : 'days'}`)), h('p', { class: 'legend' }, STEPS.map(([, t, c]) => h('span', {}, h('i', { style: '--c:' + c }), t))), grid];
  };

  // ---- a grid of squares you can fill in, shared by bingo and book dice ----
  function squares(p, d, save, n, o) {
    const sel = p.ui.sq, done = (i) => !!d.list[i]?.done || o.free === i, text = (i) => (o.free === i ? 'Free' : d.list[i]?.t || '');
    const set = (i, x) => { while (d.list.length <= i) d.list.push({}); Object.assign(d.list[i], x); save(); };
    const grid = h('div', { class: 'squares n' + n }, o.head ? [h('i'), ...o.head.map((x) => h('i', {}, x()))] : '', Array.from({ length: n * n }, (_, i) => [o.head && i % n === 0 ? h('i', {}, o.head[i / n]()) : '', h('button', { type: 'button', class: (done(i) ? 'got ' : '') + (o.lit === i ? 'lit' : ''), style: done(i) ? '--c:' + col(i + Math.floor(i / n)) : '', 'aria-label': `Row ${Math.floor(i / n) + 1}, column ${(i % n) + 1}: ${text(i) || 'empty'}${done(i) ? ', done' : ''}`, 'aria-pressed': String(sel === i), onclick: () => { if (o.free === i) return; if (p.ui.tick && text(i)) o.tick(i, set); else p.ui.sq = i; p.redraw(); } }, text(i))]));
    const modes = h('div', { class: 'moods' }, ['Fill in squares', 'Tick them off'].map((t, k) => btn(t, () => { p.ui.tick = !!k; p.ui.sq = null; p.redraw(); }, { style: '--c:' + [C.sky, C.green][k], ...on(!!p.ui.tick === !!k) })));
    const next = () => { for (let k = 1; k <= n * n; k++) { const i = (sel + k) % (n * n); if (i !== o.free && !text(i)) return i; } return null; };
    const edit = p.ui.tick ? '' : sel == null ? h('p', {}, 'Tap a square to write in it.') : h('form', { class: 'adder', onsubmit: (e) => { e.preventDefault(); const i = e.target.elements[0]; set(sel, { t: i.value.trim(), ...(i.value.trim() ? {} : { done: false }) }); p.ui.sq = next(); BJ.refocus = o.ask; p.redraw(); } }, h('input', { type: 'text', class: 'in', placeholder: o.ask, 'aria-label': o.ask, value: text(sel) }), h('button', { type: 'submit' }, 'Save, then next'));
    return { grid, modes, edit, set };
  }
  function linesOf(d, n = 5, free = 12) {
    const got = (i) => i === free || !!d.list[i]?.done, r = Array.from({ length: n }, (_, i) => i);
    return [...r.map((a) => r.map((b) => a * n + b)), ...r.map((a) => r.map((b) => b * n + a)), r.map((a) => a * (n + 1)), r.map((a) => (a + 1) * (n - 1))].filter((l) => l.every(got)).length;
  }
  // book bingo: every finished row, column or diagonal earns one new book
  const IDEAS = ['An author new to me', 'A book over 500 pages', 'Under 200 pages', 'In another tongue first', 'A classic', 'New in 2027', 'Science or maths', 'A book from a friend', 'Poems or a play', 'A memoir', 'Set in India', 'A prize winner', 'Finish in a weekend', 'On my shelf for a year', 'A mystery', 'Science fiction', 'A one-word title', 'From the library', 'Short stories', 'Reread a favourite', 'Read outdoors', 'Picked by its cover', 'About music', 'Became a film'];
  function bookbingo(p) {
    const { d, save } = p, earned = linesOf(d), bought = (d.bought ||= []), left = earned - bought.length, books = (n) => `${n} ${n === 1 ? 'book' : 'books'}`;
    const s = squares(p, d, save, 5, { free: 12, ask: 'A book or a reading challenge', tick: (i, set) => { set(i, { done: !d.list[i].done }); const more = linesOf(d) - earned; if (more > 0) BJ.toast(`Bingo! You earned ${more === 1 ? 'a new book' : books(more)}.`); } });
    const blank = Array.from({ length: 25 }, (_, i) => i).filter((i) => i !== 12 && !d.list[i]?.t);
    const fill = () => { const used = new Set(d.list.map((x) => x?.t)), ideas = IDEAS.filter((t) => !used.has(t)).sort(() => Math.random() - 0.5); blank.forEach((i) => { if (ideas.length) s.set(i, { t: ideas.pop() }); }); p.redraw(); };
    const year = BJ.book.list().filter((x) => x.kind === 'bookbingo' && x.id !== p.id), all = year.reduce((n, x) => n + linesOf({ list: x.d.list || [] }), earned);
    return [h('p', {}, earned ? [h('b', {}, `${books(earned)} earned, ${bought.length} bought.`), left > 0 ? ` You can buy ${left === 1 ? 'one' : left} now.` : ' Finish another line for the next one.'] : 'Finish a row, column or diagonal and buy yourself a new book.', all > earned ? ` ${all} earned this year.` : ''),
      left > 0 ? adder('The book I bought', (t) => { bought.push({ t }); save(); p.redraw(); }) : '',
      bought.length ? h('ul', { class: 'bought' }, bought.map((b, i) => h('li', {}, cover(b, 'book', { w: 30, h: 42, title: () => b.t, save }), h('span', {}, b.t), cross('Remove ' + b.t, () => drop(bought, i, p, b.t))))) : '',
      s.modes, s.grid, s.edit, blank.length && !p.ui.tick ? btn('Fill empty squares with ideas', fill, { class: 'plain' }) : ''];
  }
  function bingo(p, d, save) {
    const n = 5, free = 12;
    const lines = linesOf(d);
    const s = squares(p, d, save, n, { free, ask: 'Something to do', tick: (i, set) => set(i, { done: !d.list[i].done }) }), k = d.list.filter((x, i) => x?.done && i !== free).length;
    return [s.modes, s.grid, s.edit, h('p', { class: 'sorry' }, h('b', {}, k), 'of 24 done', lines ? [', with ', h('b', {}, ' ' + lines), lines === 1 ? 'line. Bingo!' : 'lines. Bingo!'] : '')];
  }
  fixed.bingo = (p) => { const d = p.doc('bingo', { list: [] }); return [h('h2', {}, '2027 bingo'), ...bingo(p, d.v, d.save)]; };

  const PIPS = [[4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]];
  const die = (n, c, size) => h('svg', { viewBox: '0 0 60 60', width: size, height: size, role: 'img', 'aria-label': String(n) }, art.box(2, 2, 56, 56, c, { rx: 12 }), PIPS[n - 1].map((k) => art.dot(15 + (k % 3) * 15, 15 + Math.floor(k / 3) * 15, 5.5, C.ink)));
  function dice(p, film) {
    const { d, save } = p, left = Array.from({ length: 36 }, (_, i) => i).filter((i) => d.list[i]?.t && !d.list[i].done), pick = d.pick != null && d.list[d.pick]?.t ? d.pick : null;
    const tick = (i, set) => set(i, d.list[i].done ? { done: false } : { done: true, on: bits.dayIn(p.m) });
    const s = squares(p, d, save, 6, { lit: pick, ask: film ? 'A film or show to watch' : 'A book someone recommended', head: PIPS.map((_, i) => () => die(i + 1, C.yellow, 24)), tick });
    const faces = h('div', { class: 'faces' }), show = (a, b) => faces.replaceChildren(die(a, C.red, 62), die(b, C.sky, 62)), any = () => 1 + Math.floor(Math.random() * 6);
    show(pick == null ? 1 : Math.floor(pick / 6) + 1, pick == null ? 1 : (pick % 6) + 1);
    const roll = btn('Roll the dice', async () => {
      roll.disabled = true;
      // empty and finished squares are skipped, so every roll lands on something new
      const i = left[Math.floor(Math.random() * left.length)];
      if (!still.matches) for (let k = 0; k < 9; k++) { show(any(), any()); await new Promise((r) => setTimeout(r, 70 + k * 12)); }
      d.pick = i; save(); p.redraw();
    }, { class: 'roll', disabled: !left.length });
    const b = pick != null && d.list[pick], type = film ? 'screen' : 'book', story = b ? about(b, type, () => b.t, () => '', true) : '';
    return [h('div', { class: 'rollrow' }, faces, h('div', { 'aria-live': 'polite' }, b ? [cover(b, type, { w: 44, h: 60, title: () => b.t, save, about: story }), h('b', {}, b.t), `Row ${Math.floor(pick / 6) + 1}, column ${(pick % 6) + 1}`] : left.length ? 'The red die picks the row, the blue one the column.' : film ? 'Fill some squares with films and shows to watch.' : 'Fill some squares with books people recommend.'), roll), story, b && !b.done ? btn(film ? 'I watched it' : 'I finished it', () => { tick(pick, s.set); d.pick = null; save(); p.redraw(); }, { class: 'plain' }) : '', s.modes, s.grid, s.edit];
  }

  // ---- films and shows ----
  function half(x, p) {
    const n = x.stars || 0, STAR = 'M0-20C4-8 8-6 20-5 10 3 9 7 12 19 2 12-2 12-12 19-9 7-10 3-20-5-8-6-4-8 0-20z', LEFT = 'M0-20C-4-8-8-6-20-5-10 3-9 7-12 19-2 12-2 13 0 13.5z';
    return h('div', { class: 'stars', role: 'group', 'aria-label': 'Rating, ' + n + ' out of 5' }, [1, 2, 3, 4, 5].map((k) => h('button', { type: 'button', 'aria-label': `${k} ${k === 1 ? 'star' : 'stars'}`, ...on(n >= k), onclick: () => { x.stars = n === k ? k - 0.5 : n === k - 0.5 ? 0 : k; p.save(); p.redraw(); } }, h('svg', { viewBox: '-24 -24 48 48', 'aria-hidden': 'true' }, art.path(STAR, n >= k ? C.yellow : '#3a3650'), n === k - 0.5 ? art.path(LEFT, C.yellow) : ''))));
  }
  const mark = (n) => (n ? '★'.repeat(Math.floor(n)) + (n % 1 ? '½' : '') : 'Not rated');
  // others: things recorded on monthly pages, shown on the year's page and opened there
  function films(p, others = [], book) {
    const { d, save } = p, i = p.ui.pick, x = d.list[i], rated = [...d.list, ...others].filter((f) => f.stars), type = (f) => (book ? 'book' : f.show == null ? 'screen' : f.show ? 'show' : 'film'), by = (f) => (book ? f.by : ''), story = x ? about(x, type(x), () => x.t, () => by(x), true) : '';
    const shelf = [...d.list.map((f, k) => ({ f, k })), ...others.map((f) => ({ f }))]; if (others.length || book) shelf.sort((a, b) => (b.f.on || '').localeCompare(a.f.on || ''));
    const avg = rated.reduce((s, f) => s + f.stars, 0) / rated.length;
    const count = Array.from({ length: 10 }, (_, k) => rated.filter((f) => f.stars === (k + 1) / 2).length), top = Math.max(1, ...count);
    return [adder(book ? 'Add a book I finished' : 'Add a film or show', (t) => { d.list.unshift({ t, on: bits.dayIn(p.m), stars: 0 }); p.ui.pick = 0; save(); p.redraw(); }),
      x ? h('div', { class: 'edit' }, h('div', { class: 'inline top' }, cover(x, type(x), { w: 72, h: 98, title: () => x.t, by: () => by(x), save, after: p.redraw, found: (r) => { if (!book && x.show == null) document.querySelectorAll('#book .edit [data-show]').forEach((k) => k.setAttribute('aria-pressed', String((k.dataset.show === 'show') === !!r?.tv))); } }), story), h('input', { type: 'text', class: 'in', 'aria-label': 'Title', value: x.t, onchange: (e) => { x.t = e.target.value.trim() || x.t; save(); p.redraw(); } }), h('div', { class: 'inline' }, half(x, p), h('span', {}, mark(x.stars))), h('p', { class: 'small' }, 'Tap a star twice for a half.'), h('div', { class: 'inline' }, book ? input(x, 'by', 'Author', save, { onchange: (e) => { e.target.closest('.edit').querySelector('.cov').refresh(); story.refresh(); } }) : '', h('input', { type: 'date', class: 'in', 'aria-label': book ? 'Finished on' : 'Watched on', value: x.on ?? '', onchange: (e) => { x.on = e.target.value; save(); } }), !book && ['film', 'show'].map((k) => btn(k === 'film' ? 'Film' : 'Show', () => { x.show = k === 'show'; save(); p.redraw(); }, { class: 'chip', 'data-show': k, ...on(!!x.show === (k === 'show')) })), btn('Loved it', () => { x.love = !x.love; save(); p.redraw(); }, { class: 'chip', ...on(x.love) }), btn(book ? 'Reread' : 'Rewatch', () => { x.again = !x.again; save(); p.redraw(); }, { class: 'chip', ...on(x.again) })), area(x, 'say', 'What did you think?', save, { rows: 3 }), h('div', { class: 'steps' }, btn('Done', () => { p.ui.pick = null; p.redraw(); }), btn('Remove', () => { p.ui.pick = null; drop(d.list, i, p, x.t); }))) : '',
      shelf.length ? h('div', { class: 'posters' }, shelf.map(({ f, k }) => h('button', { type: 'button', ...on(k != null && k === i), onclick: () => { if (k == null) return BJ.book.toPage(f.page); p.ui.pick = k === i ? null : k; p.redraw(); } }, cover(f, type(f), { w: 98, h: 132, title: () => f.t, by: () => by(f), tap: false, seed: book ? '' : 'film ' }), h('b', {}, f.t), h('span', {}, (book && !f.stars ? '' : mark(f.stars)) + (f.love ? ' ♥' : ''))))) : h('p', {}, book ? 'Every book you finish this year goes here, including the ones you tick off on monthly pages.' : 'Each thing you watch gets a poster, a rating out of five and room for a short review.'),
      rated.length ? h('div', { class: 'hist' }, h('div', { role: 'img', 'aria-label': 'How often you gave each rating' }, count.map((c, k) => h('i', { title: `${(k + 1) / 2} stars: ${c}`, style: `height:${6 + (44 * c) / top}px` }))), h('span', {}, h('b', {}, avg.toFixed(1)), ` average from ${rated.length}`)) : ''];
  }

  // the whole year's books and films, gathered from the monthly pages as well
  fixed.books = (p) => { const d = p.doc('reads', { list: [] }), own = new Set(d.v.list.map((b) => String(b.t).trim().toLowerCase())), all = finished().flat(); return [h('h2', {}, 'Books'), h('p', {}, `${all.length} finished in ${YEAR}.`), ...films({ ...p, d: d.v, save: d.save }, all.filter((b) => b.page && !own.has(b.t.toLowerCase())), true)]; };
  fixed.films = (p) => { const d = p.doc('films', { list: [] }), low = (t) => String(t).trim().toLowerCase(), pages = BJ.book.list(), seen = new Set(d.v.list.map((f) => low(f.t))), others = [];
    for (const kind of ['films', 'moviedice']) for (const x of pages) if (x.kind === kind) for (const f of x.d.list || []) if (f?.t && (kind === 'films' || (f.done && !seen.has(low(f.t))))) { others.push({ ...f, page: x.id }); seen.add(low(f.t)); }
    return [h('h2', {}, 'Films and shows'), ...films({ ...p, d: d.v, save: d.save }, others)]; };

  const add = { bingo: { group: 'daily', name: 'Bingo', hint: 'A bucket list for the month', fresh: () => ({ list: [] }), draw: (p) => bingo(p, p.d, p.save) }, dice: { group: 'books', name: 'Book dice', hint: 'Roll for your next read', fresh: () => ({ list: [] }), draw: (p) => dice(p) }, bookbingo: { group: 'books', name: 'Book bingo', hint: 'A line earns a new book', fresh: () => ({ list: [], bought: [] }), draw: bookbingo }, moviedice: { group: 'screen', name: 'Movie dice', hint: 'Roll for what to watch', fresh: () => ({ list: [] }), draw: (p) => dice(p, true) }, films: { group: 'screen', name: 'Films and shows', hint: 'Rated out of five', fresh: () => ({ list: [] }), draw: (p) => films(p) } };
  Object.assign(kinds, add);
})();
