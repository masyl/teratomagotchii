/**
 * The state of the game, kept in the browser's database (IndexedDB), so a reload brings the player back
 * to the same desk (ARCHITECTURE §4). A package that owns state registers it: a key, a version, and how
 * to give and take plain data. Nothing here can break the boot: without a database, or with a record that
 * is old, broken or refused, the game starts as new.
 */

const DATABASE = 'ttg';
const TABLE = 'state';
/** What changed is written this often, ms; nothing is written while nothing changes. */
const EVERY = 1000;
/** A database that does not answer is left alone for the session, ms. */
const PATIENCE = 3000;

const done = (request) =>
  new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

/** The open database and its records by key. */
async function open() {
  const opening = indexedDB.open(DATABASE, 1);
  opening.onupgradeneeded = () => opening.result.createObjectStore(TABLE, { keyPath: 'key' });
  const db = await done(opening);
  // Another tab wants to change the database: do not stand in its way.
  db.onversionchange = () => db.close();
  const list = await done(db.transaction(TABLE).objectStore(TABLE).getAll());
  return { db, records: new Map(list.map((record) => [record.key, record])) };
}

export function createStore({ settings }) {
  const parts = new Map();
  let db = null;
  let records = new Map();
  let restored = false;
  let restoring = null;
  let pending = Promise.resolve();

  const late = new Promise((_, reject) => setTimeout(() => reject(new Error('the database does not answer')), PATIENCE));
  late.catch(() => {});
  const opened = Promise.race([open(), late]).then(
    (found) => ({ db, records } = found),
    (err) => console.warn('[ttg] the game state is not kept:', err),
  );

  function take(key) {
    const part = parts.get(key);
    const record = records.get(key);
    if (!record || record.version !== part.version) return;
    try {
      part.load(record.data);
    } catch (err) {
      console.warn(`[ttg] saved state "${key}" ignored:`, err);
    }
  }

  function write(changed) {
    const forget = (err) => {
      for (const { key } of changed) parts.get(key).written = null; // tried again at the next save
      console.warn('[ttg] the game state could not be saved:', err);
    };
    try {
      const work = db.transaction(TABLE, 'readwrite', { durability: 'relaxed' });
      for (const record of changed) work.objectStore(TABLE).put(record);
      pending = new Promise((resolve) => {
        work.oncomplete = () => resolve();
        work.onabort = () => (forget(work.error), resolve());
      });
      // Now, not when the page is idle: it may be closing.
      work.commit?.();
    } catch (err) {
      forget(err);
    }
  }

  async function start() {
    await opened;
    if (settings.get('fresh')) {
      records.clear();
      // Once: the next reload finds what was played since.
      const url = new URL(location.href);
      url.searchParams.delete('fresh');
      history.replaceState(history.state, '', url);
    }
    for (const key of parts.keys()) take(key);
    restored = true;
    if (!db) return;
    setInterval(store.save, EVERY);
    addEventListener('pagehide', store.save);
    document.addEventListener('visibilitychange', () => document.hidden && store.save());
  }

  const store = {
    /**
     * part: { version, save() → plain data, load(data) }. `save` changes nothing in the game (it runs
     * while the player plays); `load` throws on data it does not know, before it changes anything.
     */
    register(key, part) {
      if (parts.has(key)) throw new Error(`store: "${key}" is already registered`);
      parts.set(key, { ...part, written: null });
      if (restored) take(key);
    },
    /** What was saved under a key, before the packages are built: its data, or null when there is none of this version, or with `fresh`. */
    async peek(key, version) {
      await opened;
      const record = settings.get('fresh') ? null : records.get(key);
      return record?.version === version ? record.data : null;
    },
    /** The one that starts the game only, after every package is built and before the first frame. It happens once, whoever asks. */
    restore: () => (restoring ??= start()),
    /** Write what changed now; resolves once it, and what was being written, is in the database. */
    save() {
      if (!restored || !db) return Promise.resolve();
      const changed = [];
      for (const [key, part] of parts) {
        const data = part.save();
        const text = JSON.stringify(data);
        if (text === part.written) continue;
        part.written = text;
        changed.push({ key, version: part.version, data });
      }
      if (changed.length) write(changed);
      return pending;
    },
  };
  return store;
}
