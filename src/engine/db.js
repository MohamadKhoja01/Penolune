const DB_NAME = 'PenoluneDB';
const DB_VERSION = 3;
const STORE_NAME = 'Projects';
const INDEX_STORE = 'IconIndex'; // cached library indexes (collections list + per-set icon names)
const META_STORE = 'Meta';       // small app metadata: the project index + the current project id

// Single opener for the whole app: every read/write goes through here so the schema is created
// exactly once and version bumps never race. onupgradeneeded creates any store that's missing,
// so upgrading from v1 (Projects only) to v2 just adds IconIndex without touching saved projects.
let _dbPromise = null;
function openDB() {
  if (_dbPromise) return _dbPromise;
  _dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) db.createObjectStore(STORE_NAME);
      if (!db.objectStoreNames.contains(INDEX_STORE)) db.createObjectStore(INDEX_STORE);
      if (!db.objectStoreNames.contains(META_STORE)) db.createObjectStore(META_STORE);
    };
    request.onsuccess = (e) => resolve(e.target.result);
    request.onerror = () => reject(request.error);
  });
  _dbPromise.catch(() => { _dbPromise = null; }); // let a failed open be retried
  return _dbPromise;
}

function tx(store, mode, run) {
  return openDB().then((db) => new Promise((resolve, reject) => {
    const t = db.transaction(store, mode);
    const req = run(t.objectStore(store));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  }));
}

export function saveProjectDB(key, data) {
  return tx(STORE_NAME, 'readwrite', (s) => s.put(data, key)).then(() => {});
}

export function loadProjectDB(key) {
  return tx(STORE_NAME, 'readonly', (s) => s.get(key));
}

export function deleteProjectDB(key) {
  return tx(STORE_NAME, 'readwrite', (s) => s.delete(key)).then(() => {});
}

// ── App metadata (project index + current project pointer) ───────────────────────────────────────
export function saveMeta(key, value) {
  return tx(META_STORE, 'readwrite', (s) => s.put(value, key)).then(() => {});
}

export function loadMeta(key) {
  return tx(META_STORE, 'readonly', (s) => s.get(key));
}

// ── Icon-index cache ───────────────────────────────────────────────────────────────────────────
// The library downloads ~230 set indexes (a few hundred KB) every session. Persisting them here
// with a TTL turns the second session into an instant, offline-capable open (zero /collection
// requests). Entries are versioned so a schema change silently invalidates the whole cache.
const INDEX_SCHEMA = 1;
const INDEX_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

export function saveIndex(key, data) {
  return tx(INDEX_STORE, 'readwrite',
    (s) => s.put({ v: INDEX_SCHEMA, ts: Date.now(), data }, key)).then(() => {}).catch(() => {});
}

export function loadIndex(key) {
  return tx(INDEX_STORE, 'readonly', (s) => s.get(key)).then((rec) => {
    if (!rec || rec.v !== INDEX_SCHEMA) return null;
    if (Date.now() - rec.ts > INDEX_TTL_MS) return null; // stale → refetch
    return rec.data;
  }).catch(() => null);
}
