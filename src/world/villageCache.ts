// Dedicated IndexedDB cache for village boot prebuild workers (`villagePrebuild.worker.ts`, `ruinsBuild.worker.ts`),
// separate from `core/kept.ts`'s `last-stand-kept` database so writing the village's packed geometry on a first visit
// never blocks `pbr.worker` / `head.worker` / `hands.worker` reads on `last-stand-kept`. Each object store (`village`,
// `ruins`) is its own lock scope, and every entry records `self.location.pathname` (Vite's hashed worker script URL)
// so any worker or dependency change automatically invalidates cached entries. Disabled in dev builds.

const DB = 'last-stand-village';
const STORES = ['village', 'ruins'] as const;
export type VillageStore = (typeof STORES)[number];

const build = self.location.pathname;
const enabled = !import.meta.env.DEV && typeof indexedDB !== 'undefined';

let db: IDBDatabase | null = null;
let opening: Promise<void> | null = null;

const open = (): Promise<void> => (opening ??= new Promise((resolve) => {
  try {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => {
      for (const name of STORES) {
        if (!req.result.objectStoreNames.contains(name)) req.result.createObjectStore(name);
      }
    };
    req.onsuccess = () => { db = req.result; resolve(); };
    req.onerror = () => resolve();
  } catch { resolve(); }
}));

/** Read a cached entry from `store` if written by this exact worker build; otherwise `undefined`. */
export async function readVillageCache<T>(store: VillageStore, key: string): Promise<T | undefined> {
  if (!enabled) return undefined;
  await open();
  if (!db) return undefined;
  return new Promise((resolve) => {
    try {
      const req = db!.transaction(store, 'readonly').objectStore(store).get(key);
      req.onsuccess = () => resolve(req.result?.build === build ? req.result.value as T : undefined);
      req.onerror = () => resolve(undefined);
    } catch { resolve(undefined); }
  });
}

/** Write entries into `store` in one transaction (`put` clones synchronously before any subsequent buffer transfer),
 *  and take out those kept under a name an earlier build gave (`gone`), which nothing would read or replace again. */
export function writeVillageCache(
  store: VillageStore, entries: readonly (readonly [string, unknown])[], gone: readonly string[] = [],
): Promise<void> {
  if (!enabled || !db || !entries.length) return Promise.resolve();
  try {
    const tx = db.transaction(store, 'readwrite');
    const os = tx.objectStore(store);
    for (const [key, value] of entries) os.put({ build, value }, key);
    for (const key of gone) os.delete(key);
    return new Promise((resolve) => {
      tx.oncomplete = tx.onerror = tx.onabort = () => resolve();
    });
  } catch {
    return Promise.resolve();
  }
}
