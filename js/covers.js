// Real covers for songs, albums, books, films and shows, and synopses for the last three. Only the
// title and author or artist you typed is looked up, at Apple Music, Open Library, Wikipedia or TVmaze. Nothing found: the drawn plate stays.
(() => {
  const { h, art, store, dialog } = BJ, SCREEN = ['film', 'show', 'screen'];
  const $ = (id) => document.getElementById(id);
  const tidy = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const keyOf = (kind, t, by) => kind + '|' + tidy(t) + '|' + tidy(by);
  const secure = (u) => (/^https:\/\//.test(u || '') ? u : null);

  // Each catalogue has its own queue, newest request first so the page in view fills in before
  // pages left behind. Two requests at a time each, with a short gap for Wikipedia.
  const lanes = {}, rest = (ms) => new Promise((ok) => setTimeout(ok, ms));
  function queue(url, job) {
    const host = new URL(url).host, lane = (lanes[host] ||= { busy: 0, jobs: [], slow: host.endsWith('wikipedia.org') });
    const next = () => { while (lane.jobs.length && lane.busy < 2) { lane.busy++; lane.jobs.pop()(); } };
    return new Promise((ok, no) => { lane.jobs.push(() => job().then(ok, no).then(() => rest(lane.slow ? 400 : 0)).then(() => { lane.busy--; next(); })); next(); });
  }

  // a few tries, waiting as long as the catalogue asks, because it can refuse a request in a burst
  async function load(url, tries = 4) {
    let wait = 2;
    try {
      // Wikipedia allows 200 requests a minute from a page it can recognise, 10 otherwise
      const r = await fetch(url, { referrerPolicy: url.startsWith('https://en.wikipedia.org/') ? 'strict-origin' : 'no-referrer', credentials: 'omit' });
      if (!r.ok) { wait = Math.min(20, +r.headers.get('retry-after') || 2); throw new Error('catalogue ' + r.status); }
      const j = await r.json(); if (j.error) throw new Error('catalogue said no');
      return j;
    } catch (e) { if (tries < 2) throw e; await rest(wait * 1000 + 300); return load(url, tries - 1); }
  }
  const get = (url) => queue(url, () => load(url));
  const WIKI = 'https://en.wikipedia.org/w/api.php?action=query&format=json&origin=*&redirects=1&', page = (t) => 'https://en.wikipedia.org/wiki/' + encodeURIComponent(t.replace(/ /g, '_'));
  const wiki = async (words, n) => Object.values((await get(WIKI + `generator=search&gsrlimit=${n}&prop=pageimages%7Cdescription&piprop=thumbnail&pithumbsize=300&pilicense=any&gsrsearch=` + encodeURIComponent(words))).query?.pages || {}).sort((x, y) => x.index - y.index);
  const plain = (html) => new DOMParser().parseFromString(html || '', 'text/html').body.textContent.trim();
  const bracket = / \([^)]*\)$/;

  const films = async (words) => (await wiki(words + ' film', 15))
    .filter((x) => x.thumbnail && !/^(List|Music) of /.test(x.title) && (/^(\d{4}\b.*|upcoming )?\b(film|movie|documentary)\b/i.test(x.description || '') || /\([^)]*film\)$/.test(x.title)))
    .map((x) => ({ name: x.title.replace(bracket, ''), by: (x.description || '').match(/ by (.+)$/)?.[1] || '', year: `${x.title.match(/\(.*\)$/) || ''} ${x.description}`.match(/\b(18|19|20)\d{2}\b/)?.[0] || '', img: x.thumbnail.source, url: page(x.title) }));
  const shows = async (words) => (await get('https://api.tvmaze.com/search/shows?q=' + encodeURIComponent(words)))
    .map(({ show: x }) => x).filter((x) => x.image?.medium).map((x) => ({ name: x.name, by: (x.network || x.webChannel)?.name || '', year: (x.premiered || '').slice(0, 4), img: x.image.medium.replace('http:', 'https:'), url: x.url.replace('http:', 'https:'), tv: true, known: x.weight || 0, about: trim(plain(x.summary), 600) }));

  // kinds: song, album, any (either), book, film, show, screen (film or show)
  async function search(kind, words) {
    const q = encodeURIComponent(words);
    if (kind === 'film') return films(words);
    if (kind === 'show') return shows(words);
    if (kind === 'screen') {
      const [f, s] = await Promise.allSettled([films(words), shows(words)]);
      if (f.status === 'rejected' || s.status === 'rejected') { if (f.status === s.status) throw f.reason; const some = [...(f.value || []), ...(s.value || [])]; some.partial = true; return some; }
      return [...f.value, ...s.value];
    }
    if (kind === 'book') return (await get(`https://openlibrary.org/search.json?limit=12&fields=key,title,author_name,cover_i&q=${q}`)).docs.filter((x) => x.cover_i).map((x) => ({ name: x.title, by: x.author_name?.[0] || '', img: `https://covers.openlibrary.org/b/id/${x.cover_i}-M.jpg`, url: 'https://openlibrary.org' + x.key }));
    return (await get(`https://itunes.apple.com/search?media=music&entity=${kind === 'album' ? 'album' : 'song'}&limit=12&term=${q}`)).results.filter((x) => x.artworkUrl100).map((x) => ({ name: x.trackName || x.collectionName, by: x.artistName || '', on: x.collectionName || '', img: x.artworkUrl100.replace('100x100', '300x300'), url: x.trackViewUrl || x.collectionViewUrl }));
  }

  // ---- synopses ----
  // cut at the end of a sentence
  function trim(t, max) {
    t = String(t || '').replace(/\s+/g, ' ').trim(); if (t.length <= max) return t;
    const cut = t.slice(0, max), end = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('? '), cut.lastIndexOf('! '));
    return end > max * 0.35 ? cut.slice(0, end + 1) : cut.slice(0, cut.lastIndexOf(' ')) + '…';
  }
  // the premise when an article has one, else only how the plot begins, so the ending is not given away
  async function article(title) {
    const t = Object.values((await get(WIKI + 'prop=extracts&explaintext=1&titles=' + encodeURIComponent(title))).query?.pages || {})[0]?.extract || '';
    const part = (re) => { const m = t.match(new RegExp(`\\n== (?:${re}) ==\\n+([\\s\\S]*?)(?=\\n== |$)`, 'i')); return m && m[1].replace(/^=+.*=+$/gm, '').split('\n').filter((l) => l.length > 40 || /[.?!]\W*$/.test(l)).join(' ').trim(); };
    const premise = part('Premise|Synopsis|Overview'), plot = part('Plot|Plot summary|Plot synopsis|Story|Summary');
    return premise ? trim(premise, 480) : plot ? trim(plot, 340) : trim(t.split('\n==')[0], 480);
  }
  const unmark = (t) => t.split(/\r?\n-{3,}|\(\[source\]|\[source\]/i)[0].replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/\[([^\]]*)\]\[\d+\]/g, '$1').replace(/^\s*\[\d+\]:.*$/gm, '').replace(/[*_]{1,3}|<[^>]+>/g, '').trim();
  async function bookAbout(r) {
    const w = await get(r.url + '.json'), t = unmark(w.description?.value || (typeof w.description === 'string' ? w.description : ''));
    if (t.length > 60) return { text: trim(t, 600), from: 'Open Library', url: r.url };
    const hit = (await wiki(`${r.name} ${r.by} book`, 8)).find((x) => bare(x.title) === bare(r.name) && /\b(novel|novella|book|memoir|play|poem|collection|essay|textbook|comic|manga|autobiography)\b/i.test(x.description || ''));
    return hit ? { text: await article(hit.title), from: 'Wikipedia', url: page(hit.title) } : null;
  }
  const telling = new Map();
  // the synopsis of a match: { text, from, url }, or null
  function synopsis(r) {
    if (!r?.url || !/^https:\/\/(openlibrary\.org\/works|en\.wikipedia\.org\/wiki|www\.tvmaze\.com)\//.test(r.url)) return Promise.resolve(null);
    if (r.tv) return Promise.resolve(r.about ? { text: r.about, from: 'TVmaze', url: r.url } : null);
    const shelf = (store.uid || 'local') + ':s:' + r.url, kept = store.ls.get(shelf);
    if (kept) return Promise.resolve(kept.r);
    if (!telling.has(r.url)) telling.set(r.url, (r.url.includes('openlibrary') ? bookAbout(r) : article(decodeURIComponent(r.url.split('/wiki/')[1])).then((text) => (text ? { text, from: 'Wikipedia', url: r.url } : null))).then((x) => { store.ls.set(shelf, { r: x }); return x; }).finally(() => telling.delete(r.url)));
    return telling.get(r.url);
  }

  // the best match, or nothing when no result really contains the words that were typed
  // 'any' is a song or an album: the first result where either name fits wins
  const bare = (s) => tidy(String(s || '').replace(/\s*[([].*$/, '').replace(/ - (single|ep)$/i, ''));
  function best(list, t, by, kind) {
    const want = tidy(t).split(' '), who = tidy(by), score = (x) => {
      const name = tidy(x.name), all = tidy(`${x.name} ${x.on || ''} ${x.by} ${x.year || ''}`).split(' '), hit = want.filter((w) => all.includes(w)).length / want.length;
      return hit < 0.7 ? 0 : hit + (name === tidy(t) || bare(x.name) === tidy(t) || (kind === 'any' && bare(x.on) === tidy(t)) ? 1 : 0) + (who && tidy(x.by).includes(who) ? 1 : 0) + (kind === 'screen' && x.tv ? (x.known >= 85 ? 0.3 : -0.3) : 0);
    };
    return list.map((x, i) => [score(x) - i * 0.01, x]).filter(([s]) => s > 0.5).sort((a, b) => b[0] - a[0])[0]?.[1] || null;
  }
  const asked = new Map();
  function find(kind, t, by) {
    const key = keyOf(kind, t, by), shelf = (store.uid || 'local') + ':c:' + key, kept = store.ls.get(shelf);
    if (kept) return Promise.resolve(kept.r);
    if (!asked.has(key)) asked.set(key, search(kind, `${t} ${by || ''}`.trim()).then((list) => { const m = best(list, t, by, kind), r = m && kind === 'any' && bare(m.name) !== tidy(t) && bare(m.on) === tidy(t) ? { ...m, name: m.on } : m; if (!list.partial) store.ls.set(shelf, { r }); return r; }).catch(() => { asked.delete(key); return null; }));
    return asked.get(key);
  }
  // what to show for an entry: the cover chosen by hand for this title, or the best match
  const pictureOf = (o, kind, t, by) => (!tidy(t) ? Promise.resolve(null) : o.pic?.for === keyOf(kind, t, by) ? Promise.resolve(o.pic.none ? null : o.pic) : find(kind, t, by));

  // A cover for entry o. opt: title() and by() read the entry, w and h are the size, save() keeps a
  // choice, tap false makes it a plain picture, spare is shown when there is nothing to show.
  function cover(o, kind, opt) {
    const { w, h: H, title, by = () => '', save, after, tap = true, seed = '' } = opt;
    const box = h(tap ? 'button' : 'span', { class: 'cov', style: `width:${w}px;height:${H}px`, ...(tap ? { type: 'button', onclick: () => choose(o, kind, opt, box) } : {}) });
    const drawn = () => art.plate(seed + (String(title() || '').trim() || 'untitled'), w, H);
    const name = (t) => { if (tap) { box.setAttribute('aria-label', t); box.title = t; } };
    box.refresh = () => {
      const t = title(), a = by(), key = keyOf(kind, t, a);
      box.hidden = !!opt.quiet && !tidy(t);
      if (box.dataset.key === key && !box.dataset.stale) return;
      box.dataset.key = key; delete box.dataset.stale;
      box.replaceChildren(drawn()); name(SCREEN.includes(kind) ? 'Choose a poster' : 'Choose a cover');
      pictureOf(o, kind, t, a).then((r) => {
        if (box.dataset.key === key) opt.found?.(r);
        if (box.dataset.key !== key || !secure(r?.img)) return;
        const img = h('img', { alt: tap ? '' : `${r.name}, ${r.by}`, referrerpolicy: 'no-referrer', src: r.img });
        img.addEventListener('load', () => { if (box.dataset.key === key) { box.replaceChildren(img); name(`${[r.name, r.by].filter(Boolean).join(', ')}. Change ${SCREEN.includes(kind) ? 'poster' : 'cover'}`); } });
      });
    };
    box.refresh();
    return box;
  }

  // pick a different match, search again, or go back to the drawing
  function choose(o, kind, opt, box) {
    const t = String(opt.title() || '').trim(), a = String(opt.by?.() || '').trim(), key = keyOf(kind, t, a);
    if (!t) return BJ.toast('Write a title first.');
    const done = (pic) => { o.pic = { for: key, ...pic }; opt.save(); $('dialog').close(); box.dataset.stale = '1'; box.refresh(); opt.about?.refresh(); opt.after?.(); };
    const out = h('div', { class: 'covers', 'aria-live': 'polite' }), now = h('p', {});
    const q = h('input', { type: 'text', class: 'in', 'aria-label': 'Search for a cover', value: `${t} ${a}`.trim() });
    const run = async () => {
      out.replaceChildren(h('p', {}, 'Searching…'));
      try {
        const list = await search(kind, q.value);
        out.replaceChildren(...(list.length ? list.map((r) => h('button', { type: 'button', onclick: () => done({ img: r.img, name: r.name, by: r.by, url: r.url, ...(r.tv ? { tv: true, about: r.about } : {}) }) }, h('img', { src: r.img, alt: '', referrerpolicy: 'no-referrer' }), h('b', {}, r.name), h('span', {}, [r.by, r.year].filter(Boolean).join(', ')))) : [h('p', {}, 'Nothing found. Try adding the ' + (kind === 'book' ? 'author.' : SCREEN.includes(kind) ? 'year.' : 'artist.'))]));
      } catch { out.replaceChildren(h('p', {}, 'Could not reach the catalogue. Try again in a minute.')); }
    };
    pictureOf(o, kind, t, a).then((r) => { if (secure(r?.url)) now.append(`Showing ${[r.name, r.by].filter(Boolean).join(', ')}. `, h('a', { href: r.url, target: '_blank', rel: 'noopener noreferrer' }, kind === 'book' ? 'See it on Open Library' : r.tv ? 'See it on TVmaze' : SCREEN.includes(kind) ? 'Read about it on Wikipedia' : 'Listen on Apple Music')); });
    dialog(SCREEN.includes(kind) ? 'Choose a poster' : 'Choose a cover', about(o, kind, () => t, () => a), now, h('form', { class: 'adder', onsubmit: (e) => { e.preventDefault(); run(); } }, q, h('button', { type: 'submit' }, 'Search')), out, h('button', { type: 'button', onclick: () => done({ none: true }) }, 'Use the drawing instead'));
    run();
  }
  // The synopsis for an entry, filled in when it arrives. Shows nothing when there is none.
  function about(o, kind, title, by = () => '', short) {
    const box = h('div', { class: 'about' + (short ? ' short' : ''), hidden: true });
    box.refresh = () => {
      const t = title(), a = by(), key = keyOf(kind, t, a) + '|' + (o.pic?.url || ''); if (box.dataset.key === key) return;
      box.dataset.key = key; box.hidden = true;
      if (kind !== 'book' && !SCREEN.includes(kind)) return;
      pictureOf(o, kind, t, a).then(synopsis).then((s) => {
        if (box.dataset.key !== key || !s?.text) return;
        const p = h('p', {}, s.text), more = h('button', { type: 'button', class: 'link', 'aria-expanded': 'false', onclick: () => { const on = box.classList.toggle('open'); more.textContent = on ? 'Less' : 'More'; more.setAttribute('aria-expanded', String(on)); } }, 'More');
        box.replaceChildren(p, h('div', {}, short ? more : '', h('a', { href: s.url, target: '_blank', rel: 'noopener noreferrer' }, 'From ' + s.from)));
        box.hidden = false; more.hidden = p.scrollHeight <= p.clientHeight + 2;
      }).catch(() => { delete box.dataset.key; });
    };
    box.refresh();
    return box;
  }
  BJ.covers = { about, synopsis, cover, pictureOf, secure, search, best };
})();
