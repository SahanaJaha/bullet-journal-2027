// Real covers for songs, albums and books. Only the title and author or artist you typed is
// looked up, at Apple's music catalogue or Open Library. Nothing found: the drawn plate stays.
(() => {
  const { h, art, store, dialog } = BJ;
  const $ = (id) => document.getElementById(id);
  const tidy = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const keyOf = (kind, t, by) => kind + '|' + tidy(t) + '|' + tidy(by);
  const secure = (u) => (/^https:\/\//.test(u || '') ? u : null);

  // two requests at a time, so a long list does not flood the catalogue
  let busy = 0; const line = [];
  function queue(job) { return new Promise((ok, no) => { line.push(() => job().then(ok, no).finally(() => { busy--; next(); })); next(); }); }
  function next() { while (busy < 2 && line.length) { busy++; line.shift()(); } }

  function search(kind, words) {
    const q = encodeURIComponent(words);
    const url = kind === 'book' ? `https://openlibrary.org/search.json?limit=12&fields=key,title,author_name,cover_i&q=${q}` : `https://itunes.apple.com/search?media=music&entity=${kind === 'album' ? 'album' : 'song'}&limit=12&term=${q}`;
    return queue(async () => {
      const r = await fetch(url, { referrerPolicy: 'no-referrer', credentials: 'omit' });
      if (!r.ok) throw new Error('cover search ' + r.status);
      const j = await r.json();
      return kind === 'book'
        ? j.docs.filter((x) => x.cover_i).map((x) => ({ name: x.title, by: x.author_name?.[0] || '', img: `https://covers.openlibrary.org/b/id/${x.cover_i}-M.jpg`, url: 'https://openlibrary.org' + x.key }))
        : j.results.filter((x) => x.artworkUrl100).map((x) => ({ name: x.trackName || x.collectionName, by: x.artistName || '', on: x.collectionName || '', img: x.artworkUrl100.replace('100x100', '300x300'), url: x.trackViewUrl || x.collectionViewUrl }));
    });
  }
  // the best match, or nothing when no result really contains the words that were typed
  // 'any' is a song or an album: the first result where either name fits wins
  const bare = (s) => tidy(String(s || '').replace(/\s*[([].*$/, '').replace(/ - (single|ep)$/i, ''));
  function best(list, t, by, kind) {
    const want = tidy(t).split(' '), who = tidy(by), score = (x) => {
      const name = tidy(x.name), all = tidy(`${x.name} ${x.on || ''} ${x.by}`).split(' '), hit = want.filter((w) => all.includes(w)).length / want.length;
      return hit < 0.7 ? 0 : hit + (name === tidy(t) || bare(x.name) === tidy(t) || (kind === 'any' && bare(x.on) === tidy(t)) ? 1 : 0) + (who && tidy(x.by).includes(who) ? 1 : 0);
    };
    return list.map((x, i) => [score(x) - i * 0.01, x]).filter(([s]) => s > 0.5).sort((a, b) => b[0] - a[0])[0]?.[1] || null;
  }
  const asked = new Map();
  function find(kind, t, by) {
    const key = keyOf(kind, t, by), shelf = (store.uid || 'local') + ':c:' + key, kept = store.ls.get(shelf);
    if (kept) return Promise.resolve(kept.r);
    if (!asked.has(key)) asked.set(key, search(kind, `${t} ${by || ''}`.trim()).then((list) => { const m = best(list, t, by, kind), r = m && kind === 'any' && bare(m.name) !== tidy(t) && bare(m.on) === tidy(t) ? { ...m, name: m.on } : m; store.ls.set(shelf, { r }); return r; }).catch(() => { asked.delete(key); return null; }));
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
      box.replaceChildren(drawn()); name('Choose a cover');
      pictureOf(o, kind, t, a).then((r) => {
        if (box.dataset.key !== key || !secure(r?.img)) return;
        const img = h('img', { alt: tap ? '' : `${r.name}, ${r.by}`, referrerpolicy: 'no-referrer', src: r.img });
        img.addEventListener('load', () => { if (box.dataset.key === key) { box.replaceChildren(img); name(`${r.name}, ${r.by}. Change cover`); } });
      });
    };
    box.refresh();
    return box;
  }

  // pick a different match, search again, or go back to the drawing
  function choose(o, kind, opt, box) {
    const t = String(opt.title() || '').trim(), a = String(opt.by?.() || '').trim(), key = keyOf(kind, t, a);
    if (!t) return BJ.toast('Write a title first.');
    const done = (pic) => { o.pic = { for: key, ...pic }; opt.save(); $('dialog').close(); box.dataset.stale = '1'; box.refresh(); opt.after?.(); };
    const out = h('div', { class: 'covers', 'aria-live': 'polite' }), now = h('p', {});
    const q = h('input', { type: 'text', class: 'in', 'aria-label': 'Search for a cover', value: `${t} ${a}`.trim() });
    const run = async () => {
      out.replaceChildren(h('p', {}, 'Searching…'));
      try {
        const list = await search(kind, q.value);
        out.replaceChildren(...(list.length ? list.map((r) => h('button', { type: 'button', onclick: () => done({ img: r.img, name: r.name, by: r.by, url: r.url }) }, h('img', { src: r.img, alt: '', referrerpolicy: 'no-referrer' }), h('b', {}, r.name), h('span', {}, r.by))) : [h('p', {}, 'Nothing found. Try adding the ' + (kind === 'book' ? 'author.' : 'artist.'))]));
      } catch { out.replaceChildren(h('p', {}, 'Could not reach the catalogue. Try again in a minute.')); }
    };
    pictureOf(o, kind, t, a).then((r) => { if (secure(r?.url)) now.append(`Showing ${r.name}, ${r.by}. `, h('a', { href: r.url, target: '_blank', rel: 'noopener noreferrer' }, kind === 'book' ? 'See it on Open Library' : 'Listen on Apple Music')); });
    dialog('Choose a cover', now, h('form', { class: 'adder', onsubmit: (e) => { e.preventDefault(); run(); } }, q, h('button', { type: 'submit' }, 'Search')), out, h('button', { type: 'button', onclick: () => done({ none: true }) }, 'Use the drawing instead'));
    run();
  }
  BJ.covers = { cover, pictureOf, secure, search, best };
})();
