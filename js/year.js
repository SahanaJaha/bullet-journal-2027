// The year-long pages at the front: the letter, the 27 goals, class notes and papers.
(() => {
  const { h, C, MONTHS, YEAR, iso, parse, today, art, store, hash, dialog, toast } = BJ;
  const { fixed, bits } = BJ.pages, { input, area, field, btn, cross, col, short } = bits;
  const $ = (id) => document.getElementById(id);
  const on = (x) => ({ 'aria-pressed': String(!!x) });

  // only ordinary web addresses become links
  function address(s) {
    const t = String(s || '').trim(); if (!t) return null;
    try { const u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(t) ? t : 'https://' + t); return /^https?:$/.test(u.protocol) && u.hostname.includes('.') ? u.href : null; } catch { return null; }
  }
  // a box for a web address, with an Open link beside it once there is one
  function linkBox(o, k, label, save, after) {
    const open = h('a', { target: '_blank', rel: 'noopener noreferrer', 'aria-label': 'Open: ' + label }, 'Open');
    const show = () => { const u = address(o[k]); open.hidden = !u; if (u) open.href = u; else open.removeAttribute('href'); };
    show();
    return h('div', { class: 'linkbox' }, h('input', { type: 'url', inputmode: 'url', class: 'in', 'aria-label': label, placeholder: label, value: o[k] ?? '', oninput: (e) => { o[k] = e.target.value.trim(); save(); show(); }, onchange: () => after?.() }), open);
  }

  // ---- letter to myself ----
  // Sealed text is stored scrambled, so a backup file or the database does not give it away at a glance.
  const OPENS = new Date(YEAR, 11, 31);
  const hide = (s) => btoa(String.fromCharCode(...new TextEncoder().encode(s))), reveal = (s) => new TextDecoder().decode(Uint8Array.from(atob(s), (c) => c.charCodeAt(0)));
  const envelope = () => h('svg', { viewBox: '0 0 456 300', class: 'wide', 'aria-hidden': 'true' }, h('g', { fill: C.page, stroke: C.yellow, 'stroke-width': 3, 'stroke-linejoin': 'round' }, h('path', { d: 'M48 50H408V270H48z' }), h('path', { d: 'M48 270L190 150M408 270L266 150', fill: 'none' }), h('path', { d: 'M48 50L228 186 408 50z' })), h('circle', { cx: 228, cy: 182, r: 30, fill: '#7a58a0', stroke: C.yellow, 'stroke-width': 3 }), h('text', { x: 228, y: 188, 'text-anchor': 'middle', fill: C.text }, '2027'));
  fixed.letter = (p) => {
    const d = p.doc('letter', { text: '' }), v = d.v, now = new Date();
    if (v.sealed && now < OPENS) {
      const n = Math.ceil((OPENS - now) / 864e5);
      return [h('h2', {}, 'A letter to myself'), envelope(), h('div', { class: 'big' }, h('div', {}, h('b', { style: 'color:' + C.yellow }, n), n === 1 ? 'day until it opens' : 'days until it opens')), h('p', {}, `Sealed on ${short(parse(v.sealed))} ${parse(v.sealed).getFullYear()}. It opens on 31 December ${YEAR}.`)];
    }
    if (v.sealed) return [h('h2', {}, 'A letter to myself'), h('p', {}, `You sealed this on ${short(parse(v.sealed))} ${parse(v.sealed).getFullYear()}.`), h('div', { class: 'letter' }, reveal(v.text))];
    const seal = () => dialog('Seal your letter?', h('p', {}, `You will not be able to read or change it until 31 December ${YEAR}.`), h('button', { type: 'button', onclick: () => { v.text = hide(v.text); v.sealed = iso(new Date()); d.save(); $('dialog').close(); p.redraw(); } }, 'Seal it'));
    return [h('h2', {}, 'A letter to myself'), h('p', {}, `Write to the you of 31 December ${YEAR}. Once you seal it, it stays shut until then.`), area(v, 'text', 'Dear me,', d.save, { class: 'in grow' }), btn('Seal the letter', () => (String(v.text).trim() ? seal() : toast('Write something first.')), { class: 'roll' })];
  };

  // ---- 27 goals ----
  const padlock = (shut) => h('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, h('path', { d: shut ? 'M7 11V7a5 5 0 0 1 10 0v4' : 'M7 11V7a5 5 0 0 1 9.6-2', fill: 'none', stroke: 'currentColor', 'stroke-width': 2.2 }), h('rect', { x: 4.5, y: 11, width: 15, height: 10, fill: shut ? 'currentColor' : 'none', stroke: 'currentColor', 'stroke-width': 2.2 }));
  fixed.goals = (p) => {
    const d = p.doc('goals', { list: [] }), list = d.v.list; while (list.length < 27) list.push({});
    const written = (g) => String(g.t || '').trim(), loose = list.filter((g) => written(g) && !g.fixed).length;
    const freeze = (i) => { const g = list[i]; if (!written(g)) return; g.t = written(g); g.fixed = true; d.save(); const next = list.findIndex((x, k) => k > i && !x.fixed); BJ.refocus = next < 0 ? null : 'Goal ' + (next + 1); p.redraw(); };
    return [h('h2', {}, '27 goals for 2027'), h('div', { class: 'dayhead' }, h('p', {}, `${list.filter((g) => g.done).length} of 27 done`), btn('Freeze all', () => { list.forEach((g) => { if (written(g)) { g.t = written(g); g.fixed = true; } }); d.save(); p.redraw(); }, { class: 'link', disabled: !loose })),
      h('ol', { class: 'goals' }, list.map((g, i) => h('li', { class: g.done ? 'done' : '', style: '--c:' + col(i) }, btn(g.done ? '✓' : i + 1, () => { if (!written(g)) return toast('Write this goal first.'); g.done = !g.done; d.save(); p.redraw(); }, { ...on(g.done), 'aria-label': `Goal ${i + 1} done` }),
        g.fixed ? h('span', {}, g.t) : h('textarea', { rows: 1, class: 'in', placeholder: 'Goal ' + (i + 1), 'aria-label': 'Goal ' + (i + 1), value: g.t ?? '', oninput: (e) => { g.t = e.target.value; d.save(); }, onkeydown: (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); freeze(i); } } }),
        btn(padlock(g.fixed), () => { if (g.fixed) { g.fixed = false; d.save(); BJ.refocus = 'Goal ' + (i + 1); p.redraw(); } else if (written(g)) freeze(i); else toast('Write this goal first.'); }, { class: 'lock', title: g.fixed ? 'Unfreeze to edit' : 'Freeze', 'aria-label': (g.fixed ? 'Unfreeze goal ' : 'Freeze goal ') + (i + 1) }))))];
  };

  // ---- academic page 1: classes and class notes ----
  // Notes live in a document per class, apart from attendance. The id comes from the class's first name
  // and stays with it, so renaming a class keeps its notes.
  const classId = (c) => c.id || 'n-' + (hash(c.t) >>> 0).toString(36);
  function keepId(i) { const all = store.get('classes'); if (all?.list[i] && !all.list[i].id) { all.list[i].id = classId(all.list[i]); store.put('classes', all); } }
  bits.classId = classId;
  fixed.academic = (p) => {
    const sem = store.get('classes'), list = sem?.list || [], i = p.ui.cls, c = list[i];
    if (!c) return [h('h2', {}, 'Classes and notes'), h('p', {}, list.length ? 'Choose a class to open its notes.' : 'Add your classes on the Attendance page and they will appear here.'), list.length ? h('div', { class: 'classlist' }, list.map((x, k) => {
      const n = store.get(classId(x)) || {}, count = Object.values(n.list || {}).filter((y) => y.trim()).length, u = address(n.link);
      return h('div', { style: '--c:' + col(x.c) }, btn([h('b', {}, x.t), h('span', {}, count === 1 ? '1 lecture with notes' : count + ' lectures with notes')], () => { p.ui.cls = k; p.ui.day = null; p.redraw(); }), u ? h('a', { href: u, target: '_blank', rel: 'noopener noreferrer', 'aria-label': 'Open notes for ' + x.t }, 'Open') : '');
    })) : btn('Go to Attendance', () => BJ.book.toPage('classes'), { class: 'plain' })];
    const doc = p.doc(classId(c), { link: '', about: '', list: {} }), v = doc.v, save = () => { keepId(i); doc.save(); };
    const days = bits.lecturesOf(sem, c), now = iso(new Date()), sel = days.includes(p.ui.day) ? p.ui.day : days.filter((s) => s <= now).pop() || days[0];
    const has = Object.keys(v.list).filter((s) => v.list[s].trim()).sort().reverse();
    return [h('div', { class: 'dayhead' }, h('h2', { class: 'classname' }, c.t), btn('All classes', () => { p.ui.cls = null; p.redraw(); }, { class: 'link' })),
      field('Where my notes are kept', linkBox(v, 'link', 'Link to a folder or document', save)), field('About this class', area(v, 'about', 'Grading, books, office hours', save, { rows: 3 })),
      sel ? [h('label', { class: 'inline' }, h('b', {}, 'Lecture'), h('select', { class: 'in', onchange: (e) => { p.ui.day = e.target.value; p.redraw(); } }, days.map((s) => h('option', { value: s, selected: s === sel }, short(parse(s)) + (v.list[s]?.trim() ? ' (has notes)' : ''))))), h('textarea', { class: 'in grow', 'aria-label': 'Notes for ' + short(parse(sel)), placeholder: 'Notes from this lecture', value: v.list[sel] ?? '', oninput: (e) => { v.list[sel] = e.target.value; save(); }, onchange: () => { if (!v.list[sel].trim()) { delete v.list[sel]; save(); } } })] : h('p', {}, 'Choose the days this class meets on the Attendance page to write notes for each lecture.'),
      has.length ? h('div', { class: 'notelist' }, has.map((s) => btn([h('b', {}, short(parse(s))), h('span', {}, v.list[s].trim().split('\n')[0])], () => { p.ui.day = s; p.redraw(); }, on(s === sel)))) : ''].flat();
  };

  // ---- academic page 2: four papers a month, each with a blog post ----
  const PAPERS = 4;
  fixed.paperyear = (p) => {
    const d = p.doc('paperyear', { months: {} }), all = d.v.months, m = p.ui.m ?? today().getMonth(), mine = (all[m] ||= []); while (mine.length < PAPERS) mine.push({});
    const real = (k) => (all[k] || []).filter((x) => x.t?.trim() || x.read || address(x.post)), total = MONTHS.flatMap((_, k) => real(k)), posts = total.filter((x) => address(x.post)).length;
    return [h('h2', {}, 'Papers'), h('p', {}, `${PAPERS} papers a month, and a blog post about each. ${total.filter((x) => x.read).length} read, ${posts} written up.`),
      h('div', { class: 'shelfyear' }, MONTHS.map((x, k) => { const r = real(k), n = r.filter((y) => address(y.post)).length; return btn([h('b', {}, x.slice(0, 3)), h('span', { class: 'pips' }, Array.from({ length: PAPERS }, (_, j) => { const y = r[j]; return h('i', { style: y && address(y.post) ? '--c:' + C.green : y?.read ? '--c:' + C.yellow : null }); }))], () => { p.ui.m = k; p.redraw(); }, { ...on(k === m), 'aria-label': `${x}: ${r.filter((y) => y.read).length} read, ${n} with a blog post` }); })),
      h('p', { class: 'legend' }, [[C.yellow, 'Read'], [C.green, 'Blog post linked']].map(([c, t]) => h('span', {}, h('i', { style: '--c:' + c }), t))),
      h('h3', {}, MONTHS[m]), mine.map((x, i) => h('div', { class: 'slot' }, h('b', {}, i + 1), input(x, 't', 'Paper ' + (i + 1), d.save), btn('Read', () => { x.read = !x.read; d.save(); p.redraw(); }, { ...on(x.read), 'aria-label': `Paper ${i + 1} read` }), i >= PAPERS ? cross('Remove paper ' + (i + 1), () => bits.drop(mine, i, { save: d.save, redraw: p.redraw }, x.t || 'that paper')) : h('span'),
        linkBox(x, 'url', 'Link to the paper', d.save), linkBox(x, 'post', 'Link to my blog post', d.save, p.redraw))), btn('Add another paper', () => { mine.push({}); d.save(); p.redraw(); }, { class: 'plain' })];
  };
})();
