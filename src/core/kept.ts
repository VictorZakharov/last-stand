// What the loading workers make, kept across visits in IndexedDB (a production build's): a return reads in a few
// ms what took the workers seconds (core/pbr.worker.ts). Each entry holds the build that made it (the worker's
// script by its name, which carries a hash of its code), so a new build makes it again; one entry a key keeps the
// store to one build's worth (~90 MB). Dev builds keep nothing: their scripts' names don't change with their code;
// but the lab's pages keep theirs under a name it gives for the maps' code (`keepAs`), as each boot made them anew.

const DB = 'last-stand-kept';
const DB_VERSION = 3;
const STORES = ['made', 'maps', 'hands', 'heads', 'fire', 'sculpts', 'furniture', 'bar', 'stumps'] as const;
export type KeptStore = (typeof STORES)[number];
let activeStore: KeptStore = 'made';
/** the build reading and keeping: the worker's script, or the name the lab keeps a dev build's under (`keepAs`) */
let build = self.location.pathname;
let keeps = !import.meta.env.DEV && typeof indexedDB !== 'undefined';

/** Isolate this worker's reads and writes onto its own object store so cold `keepAll` writes from
 *  hands/heads/fire/sculpts never serialize `pbr.worker` reads behind unrelated readwrite transactions. */
export function useStore(store: KeptStore): void {
  activeStore = store;
}

/**
 * Kept under `name`, a dev build's too: the lab's pages (tools/lab), which name the maps' code (a hash of the worker's
 * modules and the photos), so a recipe changed makes them again. Each of its boots made every map anew, 10 s of the
 * workers' time, and a check booted a hundred pages, eight at once.
 */
export function keepAs(name: string): void {
  build = name;
  keeps = typeof indexedDB !== 'undefined';
}

/** the store, once open (null where it can't be: a private window, storage blocked) */
let db: IDBDatabase | null = null;
let opening: Promise<void> | null = null;
const open = (): Promise<void> => (opening ??= new Promise((resolve) => {
  try {
    const request = indexedDB.open(DB, DB_VERSION);
    request.onupgradeneeded = () => {
      const upgraded = request.result;
      for (const name of STORES) {
        if (!upgraded.objectStoreNames.contains(name)) upgraded.createObjectStore(name);
      }
    };
    request.onsuccess = () => { db = request.result; resolve(); };
    request.onerror = () => resolve();
  } catch { resolve(); }
}));

/** A worker writing after the page has checked the cache can open it without a second read. */
export const openKept = async (): Promise<void> => { if (keeps) await open(); };

/** Snapshot just the names before painting a batch. A cold worker can skip
 *  absent maps without queuing a read behind each model or fire write.
 *  Only kept() checks the version and returns the actual data. */
export async function keptKeys(store: KeptStore = activeStore): Promise<Set<IDBValidKey>> {
  if (!keeps) return new Set();
  await open();
  if (!db || !db.objectStoreNames.contains(store)) return new Set();
  const request = db.transaction(store).objectStore(store).getAllKeys();
  return new Promise(resolve => {
    request.onsuccess = () => resolve(new Set(request.result));
    request.onerror = () => resolve(new Set());
  });
}

/** What `key` was kept as by this build (undefined where it wasn't, or by another build). */
export async function kept<T>(key: string, store: KeptStore = activeStore, producer = build): Promise<T | undefined> {
  if (!keeps) return undefined;
  await open();
  if (!db || !db.objectStoreNames.contains(store)) return undefined;
  const request = db.transaction(store).objectStore(store).get(key);
  return new Promise((resolve) => {
    request.onsuccess = () => resolve(request.result?.build === producer ? request.result.value as T : undefined);
    request.onerror = () => resolve(undefined);
  });
}

/**
 * Keeps each value as its key's, in one transaction, resolved once written (or failed: a full disk keeps nothing).
 * They're copied at once, so their buffers may be sent on as soon as this returns; the store must be open (`kept`
 * asked first). Keep them once nothing is left to ask for: a read waits for every write asked before it, and a
 * first visit's workers, each keeping a map as it made it, spent 13.8 s of their 22 s waiting on the store.
 */
export function keepAll(entries: readonly (readonly [string, unknown])[], store: KeptStore = activeStore): Promise<void> {
  if (!keeps || !db || !entries.length || !db.objectStoreNames.contains(store)) return Promise.resolve();
  try {
    const transaction = db.transaction(store, 'readwrite');
    const objectStore = transaction.objectStore(store);
    for (const [key, value] of entries) objectStore.put({ build, value }, key);
    return new Promise((resolve) => {
      transaction.oncomplete = transaction.onerror = transaction.onabort = () => resolve();
    });
  } catch {
    return Promise.resolve();
  }
}
