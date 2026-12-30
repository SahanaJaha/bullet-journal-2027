// The book itself: which pages exist, in what order, and how they turn.
(() => {
  const { h, MONTHS, YEAR, today, iso, store, toast, dialog, pages } = BJ;
  const { fixed, kinds, uid, missing } = pages;
  const $ = (id) => document.getElementById(id);
  const stage = $('stage'), book = $('book');
  const narrow = matchMedia('(max-width: 1000px)'), still = matchMedia('(prefers-reduced-motion: reduce)');
  const SECTIONS = [['year', 'The year'], ['academic', 'Academic'], ['daily', 'Daily life'], ['books', 'Books'], ['music', 'Music'], ['screen', 'Films'], ['maths', 'Maths']];
  const ACADEMIC = new Set(['academic', 'paperyear', 'classes', 'resolutions']);
  const PARTS = ['daily', 'books', 'music', 'screen', 'maths'];
  const KINDS = ['week', 'habits', 'joys', 'bingo', 'blank', 'shelf', 'dice', 'bookbingo', 'book', 'lines', 'repeat', 'mixtape', 'album', 'films', 'moviedice', 'proofmap', 'proof', 'papers', 'chain', 'walk'];
  const ui = {};       // things a page remembers while the journal is open
  let at = 0;          // index of the page being looked at
  let flying = null;   // the turn in progress
  let stale = false;   // something arrived from another device while typing

  // January starts with these. They are only saved once you write on them.
  const STARTERS = {};
  ['week', 'habits', 'shelf', 'lines', 'repeat', 'mixtape', 'films', 'proofmap', 'papers', 'chain', 'walk', 'dice', 'bingo', 'moviedice', 'bookbingo'].forEach((kind, o) => { STARTERS['p-start-' + kind] = { kind, m: 0, o, title: '' }; });

  // Every date has one page, 'p-day-<date>'. It is saved once you write on it, so two
  // devices opening the same morning never make two pages or overwrite a finished plan.
  const opened = new Set(), DAY = 'p-day-';
  const blankDay = (id) => (id.startsWith(DAY) ? { kind: 'day', m: +id.slice(11, 13) - 1, o: 0, title: '', d: { date: id.slice(6) } } : undefined);
  const readPage = (id) => { const p = store.get(id) || structuredClone(STARTERS[id]) || blankDay(id); if (p && !p.d) p.d = kinds[p.kind].fresh(p.m, []); return p; };
  const nameOf = (p) => p.title || kinds[p.kind].title?.(p.d) || kinds[p.kind].name;

  function extras() {
    const out = [];
    for (const id of new Set([...Object.keys(STARTERS), ...opened, ...store.ids().filter((x) => x.startsWith('p-'))])) {
      const p = readPage(id);
      if (p && !p.gone && kinds[p.kind]) out.push({ ...p, id, t: 'extra', key: id, section: kinds[p.kind].group, title: nameOf(p) });
    }
    // within a month: section by section, day pages by date, and pages that belong together side by
    // side (dice after the shelf or films). 'at' is a place chosen with Move earlier or Move later.
    const day = (p) => (p.kind === 'day' ? p.d.date : ''), part = (p) => PARTS.indexOf(p.section), place = (p) => p.at ?? KINDS.indexOf(p.kind);
    return out.sort((a, b) => a.m - b.m || part(a) - part(b) || day(a).localeCompare(day(b)) || place(a) - place(b) || a.o - b.o || (a.id < b.id ? -1 : 1));
  }
  // Even numbers are right-hand pages, odd numbers are left-hand pages.
  function list() {
    const out = [{ t: 'cover' }, ...['letter', 'index', 'contents', 'goals', 'academic', 'paperyear', 'classes', 'resolutions', 'books', 'films', 'pixels', 'reading', 'bingo', 'key'].map((t) => ({ t, section: ACADEMIC.has(t) ? 'academic' : 'year' }))], all = extras();
    MONTHS.forEach((_, m) => {
      const mine = all.filter((x) => x.m === m);
      out.push({ t: 'opener', m, section: 'daily' }, { t: 'calendar', m, section: 'daily' }, ...mine);
      if (mine.length % 2 === 0) out.push({ t: 'room', m });
      out.push({ t: 'picker', m });
    });
    out.push({ t: 'back' });
    out.forEach((p) => { p.key ||= p.t + (p.m ?? ''); });
    return out;
  }
  const LABEL = { cover: 'Front cover', back: 'Back cover', index: 'The year', pixels: 'Year in pixels', goals: '27 goals for 2027', letter: 'A letter to myself', academic: 'Classes and notes', paperyear: 'Papers', books: 'Books', films: 'Films and shows', key: 'My key', contents: 'Contents', classes: 'Attendance', resolutions: 'Resolutions', reading: 'Pages read', bingo: '2027 bingo' };
  const label = (p) => LABEL[p.t] || (p.t === 'extra' ? MONTHS[p.m] + ', ' + p.title : p.t === 'picker' || p.t === 'room' ? MONTHS[p.m] + ', add a page' : MONTHS[p.m]);

  // ---- drawing one page ----
  function draw(info) {
    const sec = h('section', { class: 'page t-' + info.t + (info.kind ? ' k-' + info.kind : ''), 'aria-label': label(info), 'data-key': info.key }), body = h('div', { class: 'body' });
    sec.append(body);
    const page = info.id ? readPage(info.id) : null;
    const ctx = {
      id: info.id, m: info.m, d: page?.d, ui: (ui[info.key] ||= {}),
      save: () => { if (page) store.put(info.id, page); },
      doc: (id, def) => { const v = { ...def, ...store.get(id) }; return { v, save: () => store.put(id, v) }; },
      redraw: () => {
        const mine = body.contains(document.activeElement), items = () => [...body.querySelectorAll('button,input,textarea,summary,[tabindex]')];
        const spot = items().indexOf(document.activeElement), top = body.scrollTop;
        fill();
        body.scrollTop = top;
        const next = BJ.refocus ? items().find((x) => x.placeholder === BJ.refocus) : items()[spot];
        if (mine) { BJ.refocus = null; next?.focus({ preventScroll: true }); }
      },
    };
    function fill() {
      if (!page) return body.replaceChildren(...fixed[info.t](ctx, info.m).flat(Infinity).filter(Boolean));
      const title = h('input', { type: 'text', class: 'title', 'aria-label': 'Page title', value: page.title || nameOf({ ...page, title: '' }), onchange: (e) => { const auto = nameOf({ ...page, title: '' }), v = e.target.value.trim(); page.title = v === auto ? '' : v; ctx.save(); fill(); } });
      body.replaceChildren(h('header', {}, title, h('button', { type: 'button', class: 'more', 'aria-label': 'Page options', onclick: () => options(info.id) }, '•••')), ...kinds[page.kind].draw(ctx).flat(Infinity).filter(Boolean));
    }
    fill();
    sec.redraw = ctx.redraw;
    return sec;
  }

  const showing = (key) => [...book.children].some((x) => x.dataset.key === key);

  // ---- layout ----
  const spreadOf = (i) => Math.ceil(i / 2);
  const facing = (i, all) => (narrow.matches ? [null, all[i]] : [all[spreadOf(i) * 2 - 1], all[spreadOf(i) * 2]]);
  const slot = (p, side) => { if (!p) return null; const el = draw(p); el.classList.add(narrow.matches ? 'single' : side || 'turning'); return el; };

  function settle() {
    flying = null;
    const all = list(); at = Math.min(at, all.length - 1);
    const [l, r] = facing(at, all);
    book.replaceChildren(...[slot(l, 'left'), slot(r, 'right')].filter(Boolean));
    chrome(all);
  }

  function chrome(all) {
    const shown = facing(at, all).filter(Boolean), p = shown.find((x) => x.key === all[at].key) || shown[0], ends = p.t === 'cover' ? 'front' : p.t === 'back' ? 'end' : '';
    const locked = store.locked;
    stage.dataset.end = ends; stage.classList.toggle('locked', locked);
    const names = shown.map(label);
    $('where').textContent = locked ? 'This journal is private' : ends || names.length < 2 ? names[0] : p.t === 'extra' || names[0] === names[1] ? label(p) : names[0];
    $('toggle').textContent = locked ? (store.state === 'loading' ? 'One moment…' : 'Sign in with Google') : ends ? 'Open the book' : 'Close the book';
    $('toggle').disabled = locked && store.state === 'loading';
    $('prev').disabled = at === 0; $('next').disabled = at >= all.length - 1;
    const m = p.m ?? -1, sec = shown.find((x) => x.key === all[at].key)?.section || p.section;
    $('months').replaceChildren(...MONTHS.map((x, i) => h('button', { type: 'button', 'aria-label': x, 'aria-current': i === m ? 'true' : null, onclick: () => toMonth(i) }, x.slice(0, 3))));
    $('sections').replaceChildren(...SECTIONS.map(([id, x]) => h('button', { type: 'button', 'aria-current': id === sec ? 'true' : null, onclick: () => toSection(id) }, x)));
    if (narrow.matches) document.querySelectorAll('nav [aria-current]').forEach((b) => { b.parentNode.scrollLeft = b.offsetLeft - b.parentNode.clientWidth / 2 + b.offsetWidth / 2; });
    const st = store.state;
    $('settings').textContent = { ok: 'Saved', syncing: 'Saving…', offline: 'Offline', error: 'Not synced' }[st] || 'Settings';
    if (!locked && p.t !== 'cover' && p.t !== 'back') store.ls.set('at', all[at].key);
  }

  // ---- turning pages ----
  function go(target, all = list()) {
    if (store.locked && target !== 0) return toast('Sign in to open the journal.');
    if (flying) flying.finish();
    if (target > 0 && due()) {
      const id = dayPage(iso(new Date())); all = list();
      const i = find(id, all), here = (x) => (narrow.matches ? x === i : spreadOf(x) === spreadOf(i));
      if (!here(target)) { toast('Plan today first. Still to add: ' + missing(readPage(id).d).join(', ') + '.'); if (showing(id)) return; target = i; }
    }
    target = Math.max(0, Math.min(all.length - 1, target));
    const one = narrow.matches, a = one ? at : spreadOf(at), b = one ? target : spreadOf(target);
    if (document.activeElement && book.contains(document.activeElement)) document.activeElement.blur();
    if (a === b || still.matches) { at = target; return settle(); }
    const fwd = b > a, n = Math.min(3, Math.abs(b - a)), [l0, r0] = facing(at, all), [l1, r1] = facing(target, all);
    const blank = () => h('section', { class: 'page blank ' + (one ? 'single' : '') });
    const face = (p) => (p ? slot(p, '') : null);
    const under = one ? [fwd ? slot(r1, 'right') : slot(r0, 'right')] : [slot(fwd ? l0 : l1, 'left'), slot(fwd ? r1 : r0, 'right')];
    const leaves = Array.from({ length: n }, (_, i) => {
      const leaf = h('div', { class: 'leaf' + (one ? ' one' : '') });
      // a leaf's front is a right-hand page, its back is the left-hand page behind it
      const front = i === (fwd ? 0 : n - 1) ? face(fwd ? r0 : r1) : blank(), rear = one ? blank() : i === (fwd ? n - 1 : 0) ? face(fwd ? l1 : l0) : blank();
      (front || blank()).classList.add('front'); if (front) leaf.append(front);
      if (rear) { rear.classList.add('rear'); leaf.append(rear); }
      return leaf;
    });
    at = target;
    book.replaceChildren(...under.filter(Boolean), ...leaves);
    chrome(all);
    const turn = (x) => `perspective(2600px) rotateY(${x}deg)`;
    const anims = leaves.map((leaf, i) => leaf.animate([
      { transform: turn(fwd ? 0 : -180), zIndex: 20 - i }, { transform: turn(-90), zIndex: 20 - i, offset: 0.5 }, { transform: turn(-90), zIndex: 20 + i, offset: 0.5 }, { transform: turn(fwd ? -180 : 0), zIndex: 20 + i },
    ], { duration: one ? 420 : 700, delay: i * 110, easing: 'ease-in-out', fill: 'both' }));
    let over = false;
    const me = { finish() { if (over) return; over = true; anims.forEach((x) => x.cancel()); settle(); } };
    flying = me;
    Promise.all(anims.map((x) => x.finished)).then(me.finish, () => {});
  }
  const step = (n) => (narrow.matches ? at + n : (spreadOf(at) + n) * 2);
  const find = (key, all = list()) => all.findIndex((p) => p.key === key);
  const toPage = (id) => go(find(id));
  const toMonth = (m) => go(find('opener' + m));
  const month = () => { const all = list(), p = facing(at, all).find((x) => x?.m != null); return p ? p.m : today().getMonth(); };
  function toSection(id) {
    if (id === 'year') return go(1);
    if (id === 'academic') return toPage('academic');
    const all = list(), m = month();
    if (id === 'daily') return go(find('calendar' + m, all));
    const i = all.findIndex((p) => p.t === 'extra' && p.m === m && p.section === id);
    if (i < 0) toast('No ' + SECTIONS.find((s) => s[0] === id)[1].toLowerCase() + ' pages in ' + MONTHS[m] + ' yet. Add one here.');
    go(i < 0 ? find('picker' + m, all) : i, all);
  }

  // ---- the morning plan ----
  // the id of a date's page, bringing it back if it had been removed
  function dayPage(date) {
    const mine = extras().find((x) => x.kind === 'day' && x.d.date === date);
    if (mine) return mine.id;
    const id = DAY + date, old = store.get(id);
    if (old?.gone) { delete old.gone; store.put(id, old); }
    opened.add(id);
    return id;
  }
  const openDay = (date) => toPage(dayPage(date));
  // In 2027 nothing else opens until today's plan has something in all four areas.
  function due() {
    if (store.locked || !store.ready || new Date().getFullYear() !== YEAR) return false;
    const date = iso(new Date()), mine = extras().find((x) => x.kind === 'day' && x.d.date === date);
    return missing(mine?.d).length > 0;
  }
  const planned = (held) => { if (held && !due()) toast('Today is planned. The rest of the journal is open.'); };
  let arrived = false;
  function morning() {
    if (store.locked || !store.ready || flying || typing()) return;
    const first = !arrived; arrived = true;
    if (first && location.hash === '#today') return goToday();
    if (due() && (first || at)) { const id = dayPage(iso(new Date())); if (!showing(id)) toPage(id); }
  }

  // ---- adding, moving and removing pages ----
  // if pages in this section were moved by hand, a new one goes after them
  const placed = (kind, m) => { const at = extras().filter((x) => x.m === m && x.section === kinds[kind].group && x.at != null).map((x) => x.at); return at.length ? { at: Math.max(...at) + 1 } : {}; };
  const last = (m) => Math.max(-1, ...extras().filter((x) => x.m === m).map((x) => x.o)) + 1;
  function addPage(kind, m, d) {
    if (kind === 'day') {
      const used = extras().filter((x) => x.kind === 'day').map((x) => x.d.date), t = today(), days = Array.from({ length: BJ.daysIn(m) }, (_, i) => iso(new Date(YEAR, m, i + 1)));
      const free = (t.getMonth() === m ? days.slice(t.getDate() - 1) : days).find((x) => !used.includes(x)) || days.find((x) => !used.includes(x));
      return free ? openDay(free) : toast('Every day in ' + MONTHS[m] + ' has its page.');
    }
    const used = extras().filter((x) => x.kind === kind).map((x) => x.d.date || x.d.start), id = 'p-' + uid();
    store.put(id, { kind, m, o: last(m), ...placed(kind, m), title: '', d: d || kinds[kind].fresh(m, used) });
    toPage(id);
    const el = book.querySelector('.k-' + kind);
    if (el && !flying && !still.matches) el.animate([{ transform: 'translateY(-26px) rotate(-1.5deg)', opacity: 0.3 }, { transform: 'none', opacity: 1 }], { duration: 320, easing: 'ease-out' });
  }
  function options(id) {
    const p = readPage(id), sibs = extras().filter((x) => x.m === p.m && x.kind !== 'day' && x.section === kinds[p.kind].group), i = sibs.findIndex((x) => x.id === id);
    const swap = (n) => { const order = sibs.map((x) => x.id); order.splice(i + n, 0, order.splice(i, 1)[0]); order.forEach((x, o) => { const q = readPage(x); if (q.at !== o) { q.at = o; store.put(x, q); } }); $('dialog').close(); toPage(id); };
    const act = (t, fn, off) => h('button', { type: 'button', disabled: off, onclick: fn }, t);
    const move = p.kind === 'day' ? [] : [act('Move earlier', () => swap(-1), i === 0), act('Move later', () => swap(1), i === sibs.length - 1),
      h('label', { class: 'field' }, h('b', {}, 'Month'), h('select', { onchange: (e) => { p.m = +e.target.value; p.o = last(p.m); delete p.at; Object.assign(p, placed(p.kind, p.m)); store.put(id, p); $('dialog').close(); toPage(id); } }, MONTHS.map((m, k) => h('option', { value: k, selected: k === p.m }, m))))];
    dialog(nameOf(p), ...move,
      act('Remove this page', () => { store.put(id, { ...p, gone: true }); $('dialog').close(); opened.delete(id); settle(); toast('Removed ' + nameOf(p) + '.', 'Undo', () => { store.put(id, p); toPage(id); }); morning(); }));
  }
  function goToday() {
    const t = today(), real = new Date();
    if (real.getFullYear() !== YEAR) { go(find('calendar' + t.getMonth())); return toast(real.getFullYear() < YEAR ? '2027 has not started yet, so here is January.' : '2027 is over, so here is December.'); }
    openDay(iso(t));
  }

  function settings() {
    const act = (t, fn) => h('button', { type: 'button', onclick: fn }, t), out = [], st = store.state;
    const file = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: async () => { try { const n = store.restore(await file.files[0].text()); $('dialog').close(); settle(); toast('Restored ' + n + (n === 1 ? ' saved piece.' : ' saved pieces.')); } catch { toast('That file is not a journal backup, so nothing was changed.'); } } });
    if (st === 'device') out.push(h('p', {}, 'Your journal is saved in this browser only. Follow README.md to turn on sign-in and syncing.'));
    else if (store.email) {
      out.push(h('p', {}, 'Signed in as ' + store.email + '. ' + (store.waiting ? store.waiting + ' changes are waiting to sync.' : st === 'ok' ? 'Everything is synced.' : st === 'offline' ? 'You are offline. Changes are kept here until you reconnect.' : st === 'error' ? 'Syncing is not working. Changes are kept in this browser; check the Firebase rules in README.md.' : 'Syncing.')));
      if (!window.JOURNAL_CONFIG.ownerUid) out.push(h('p', {}, 'To lock the journal to you, copy this account ID into ownerUid in config.js:'), h('code', {}, store.uid), act('Copy account ID', () => navigator.clipboard.writeText(store.uid).then(() => toast('Copied.'), () => toast('Could not copy. Select the ID and copy it by hand.'))));
      out.push(act('Sign out', () => { $('dialog').close(); store.signOut(); }));
    } else out.push(h('p', {}, 'Could not reach Google. Changes are kept in this browser until you reconnect.'));
    out.push(act('Download a backup', () => { const a = h('a', { href: URL.createObjectURL(new Blob([store.backup()], { type: 'application/json' })), download: 'journal-2027-' + iso(new Date()) + '.json' }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }),
      h('p', {}, 'Restoring replaces any page that is also in the backup.'), act('Restore from a backup', () => file.click()), file);
    dialog('Settings', ...out);
  }

  // ---- controls ----
  function toggle() {
    if (store.locked) return store.signIn();
    const p = list()[at];
    if (p.t !== 'cover' && p.t !== 'back') return go(0);
    const i = find(store.ls.get('at')); go(i > 0 ? i : 1);
  }
  $('toggle').onclick = toggle; $('settings').onclick = settings; $('today').onclick = goToday;
  $('prev').onclick = () => go(step(-1)); $('next').onclick = () => go(step(1));
  $('add').onclick = () => go(find('picker' + month()));
  addEventListener('keydown', (e) => {
    if (e.target.closest?.('input,textarea,select,dialog') || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'ArrowRight') go(step(1)); if (e.key === 'ArrowLeft') go(step(-1));
  });
  book.addEventListener('click', (e) => { if (e.target.closest('.t-cover,.t-back') && !store.locked) toggle(); });
  let touch = null;
  book.addEventListener('touchstart', (e) => { touch = e.touches.length === 1 && !e.target.closest('input,textarea') ? e.touches[0] : null; }, { passive: true });
  book.addEventListener('touchend', (e) => { if (!touch) return; const x = e.changedTouches[0].clientX - touch.clientX, y = e.changedTouches[0].clientY - touch.clientY; touch = null; if (Math.abs(x) > 60 && Math.abs(x) > 2 * Math.abs(y)) go(step(x < 0 ? 1 : -1)); }, { passive: true });

  function fit() { stage.style.setProperty('--k', narrow.matches ? 1 : Math.min(innerWidth / 1250, innerHeight / 832, 1.6)); }
  addEventListener('resize', fit);
  narrow.addEventListener('change', () => { fit(); if (flying) flying.finish(); else settle(); });

  const typing = () => book.contains(document.activeElement) && /INPUT|TEXTAREA/.test(document.activeElement.tagName);
  store.onChange((ids) => {
    if (flying) flying.finish();
    if (ids === null || (store.locked && at)) { at = 0; return settle(); }
    if (ids.length) { if (typing()) stale = true; else { settle(); return morning(); } }
    chrome(list()); morning();
  });
  // a journal left open overnight asks for the new day's plan
  document.addEventListener('visibilitychange', () => { if (!document.hidden) morning(); });
  setInterval(morning, 60000);
  addEventListener('hashchange', () => { if (location.hash === '#today' && !store.locked) goToday(); });
  book.addEventListener('focusout', () => setTimeout(() => { if (stale && !typing() && !flying) { stale = false; settle(); } }));

  // redraw another page if it is on show, without touching the one being used
  const refresh = (t) => book.querySelector(':scope > .t-' + t)?.redraw();
  BJ.book = { label, list, go, toMonth, toPage, addPage, refresh, openDay, due, planned };
  fit(); store.start(); settle(); morning();
})();
