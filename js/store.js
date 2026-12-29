// Saving. Every page is one small document. Each is written to this browser at once,
// and copied to Firestore when you are signed in. The newest version of a document wins.
(() => {
  const ROOT = 'bj27:';
  const docs = new Map();   // id -> { v: value, u: time of last change }
  const dirty = new Set();  // ids not yet confirmed by the server
  const subs = [];
  let space = 'local';      // 'local', or the account id once signed in
  let FB, fs, auth, user = null, stop = null, ready = false, leaving = false;
  let state = 'device';     // device | loading | signedout | syncing | ok | offline | error
  const timers = {};

  const ls = {
    get(k) { try { return JSON.parse(localStorage.getItem(ROOT + k)); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(ROOT + k, JSON.stringify(v)); return true; } catch { return false; } },
    del(k) { try { localStorage.removeItem(ROOT + k); } catch { /* nothing to remove */ } },
    keys(p) { const out = []; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith(ROOT + p)) out.push(k.slice(ROOT.length)); } } catch { /* storage blocked */ } return out; },
  };
  const tell = (ids) => subs.forEach((f) => f(ids));
  const setState = (s) => { state = s; tell([]); };
  const saveDirty = () => ls.set(space + ':dirty', [...dirty]);

  function read(sp) {
    const out = new Map();
    for (const k of ls.keys(sp + ':d:')) { const d = ls.get(k); if (d && typeof d.u === 'number') out.set(k.slice(sp.length + 3), d); }
    return out;
  }
  function open(sp) {
    space = sp; docs.clear(); dirty.clear();
    for (const [k, d] of read(sp)) docs.set(k, d);
    for (const id of ls.get(sp + ':dirty') || []) dirty.add(id);
  }
  function keep(id, d) {
    docs.set(id, d);
    if (!ls.set(space + ':d:' + id, d)) BJ.toast('This browser is not letting the journal save. Download a backup from Settings.');
  }

  const get = (id) => { const d = docs.get(id); return d ? structuredClone(d.v) : null; };
  const ids = () => [...docs.keys()];
  function put(id, value) {
    const old = docs.get(id);
    keep(id, { v: structuredClone(value), u: Math.max(Date.now(), old ? old.u + 1 : 0) });
    dirty.add(id); saveDirty();
    clearTimeout(timers[id]);
    timers[id] = setTimeout(() => push(id), 700);
  }

  // ---- Firestore ----
  const path = () => 'users/' + user.uid + '/journal2027';
  async function push(id) {
    clearTimeout(timers[id]);
    if (!user || !ready || !docs.has(id)) return;
    const { v, u } = docs.get(id), uid = user.uid;
    try {
      await FB.setDoc(FB.doc(fs, path(), id), { json: JSON.stringify(v), updated: u });
      if (user && user.uid === uid && docs.get(id)?.u === u) { dirty.delete(id); saveDirty(); if (!dirty.size && state !== 'ok') setState('ok'); }
    } catch (e) { console.error(e); setState('error'); }
  }
  function listen() {
    ready = false; setState('syncing');
    stop = FB.onSnapshot(FB.collection(fs, path()), { includeMetadataChanges: true }, (snap) => {
      const changed = [];
      const seen = new Map();
      snap.forEach((s) => seen.set(s.id, s.data()));
      for (const [id, r] of seen) {
        const mine = docs.get(id);
        if (mine && mine.u >= r.updated) continue;
        try { keep(id, { v: JSON.parse(r.json), u: r.updated }); dirty.delete(id); changed.push(id); } catch (e) { console.error('Skipped a damaged document', id, e); }
      }
      if (snap.metadata.fromCache) { if (ready) setState('offline'); }
      else {
        const first = !ready; ready = true;
        // the first full answer from the server: send up anything newer that is only here
        if (first) for (const [id, d] of docs) { const r = seen.get(id); if (!r || r.updated < d.u) { dirty.add(id); push(id); } }
        saveDirty(); setState(dirty.size ? 'syncing' : 'ok');
      }
      if (changed.length) tell(changed);
    }, (e) => { console.error(e); setState('error'); });
  }
  function signedIn(u) {
    if (stop) { stop(); stop = null; }
    user = u;
    if (space !== u.uid) {
      // carry over what was written on this device before signing in
      const before = space === 'local' ? new Map(docs) : new Map();
      open(u.uid);
      for (const [id, d] of before) { const mine = docs.get(id); if (!mine || mine.u < d.u) { keep(id, d); dirty.add(id); } }
      saveDirty();
      if (before.size) wipe('local');
      ls.set('uid', u.uid);
      tell(ids());
    }
    listen();
  }
  function wipe(sp) { ls.keys(sp + ':').forEach(ls.del); }

  async function start() {
    const uid = ls.get('uid');
    open(uid || 'local');
    const cfg = window.JOURNAL_CONFIG?.firebase;
    if (!cfg?.apiKey) return;
    setState('loading');
    try {
      const base = 'https://www.gstatic.com/firebasejs/10.12.2/';
      const mods = await Promise.all(['app', 'auth', 'firestore'].map((m) => import(base + 'firebase-' + m + '.js')));
      FB = Object.assign({}, ...mods);
      const app = FB.initializeApp(cfg);
      fs = FB.getFirestore(app); auth = FB.getAuth(app);
      FB.onAuthStateChanged(auth, (u) => {
        const owner = window.JOURNAL_CONFIG.ownerUid;
        if (u && owner && u.uid !== owner) { FB.signOut(auth); setState('signedout'); return BJ.toast('This journal is private, and that account is not its owner.'); }
        if (u) return signedIn(u);
        if (stop) { stop(); stop = null; }
        user = null; ready = false;
        if (!leaving) setState('signedout');
      });
    } catch (e) { console.error(e); setState('offline'); }
  }
  async function signIn() {
    if (!FB) return BJ.toast('Could not reach Google. Check your connection and reload.');
    try { await FB.signInWithPopup(auth, new FB.GoogleAuthProvider()); }
    catch (e) { if (!/closed|cancelled/.test(e.code || '')) BJ.toast('Sign-in did not work: ' + (e.code || e.message)); }
  }
  // Signing out also removes this device's copy, so it refuses while anything is unsent.
  async function signOut() {
    [...dirty].forEach(push);
    for (let i = 0; i < 20 && dirty.size; i++) await new Promise((r) => setTimeout(r, 250));
    if (dirty.size) return BJ.toast('Some changes have not reached the cloud yet, so you are still signed in. Try again when you are online.');
    leaving = true;
    const old = space;
    try { await FB.signOut(auth); } finally { leaving = false; }
    wipe(old); ls.del('uid'); open('local'); setState('signedout'); tell(null);
  }

  function backup() { return JSON.stringify({ app: 'bullet-journal-2027', saved: new Date().toISOString(), docs: Object.fromEntries([...docs].map(([id, d]) => [id, d.v])) }, null, 1); }
  function restore(text) {
    const b = JSON.parse(text);
    if (b?.app !== 'bullet-journal-2027' || typeof b.docs !== 'object') throw new Error('not a journal backup');
    const list = Object.entries(b.docs);
    for (const [id, v] of list) put(id, v);
    tell(list.map(([id]) => id));
    return list.length;
  }
  addEventListener('online', () => [...dirty].forEach(push));
  addEventListener('pagehide', () => [...dirty].forEach(push));
  // another tab of the journal changed something
  addEventListener('storage', (e) => {
    const p = ROOT + space + ':d:';
    if (!e.key?.startsWith(p) || !e.newValue) return;
    const id = e.key.slice(p.length), d = JSON.parse(e.newValue);
    if ((docs.get(id)?.u ?? -1) < d.u) { docs.set(id, d); tell([id]); }
  });

  BJ.store = { start, get, put, ids, signIn, signOut, backup, restore, ls, onChange: (f) => subs.push(f), get state() { return state; }, get uid() { return user?.uid; }, get ready() { return !window.JOURNAL_CONFIG?.firebase?.apiKey || ready || state === 'offline' || state === 'error'; }, get locked() { return !!window.JOURNAL_CONFIG?.firebase?.apiKey && (state === 'signedout' || space === 'local'); }, get email() { return user?.email; }, get waiting() { return dirty.size; } };
})();
