// The heroes' saves as read: each read from storage, parsed and checked once (`peekProfile` in profile.ts), and read
// again only once it's written (`saveProfile`, `eraseProfiles`), or something else writes storage under it (a cloud
// download or slots moved, `slotData.ts`; another tab, its `storage` event). A read was a `localStorage.getItem`, a
// parse, the sum check and the legal-gear pass of a whole save, and the curio spots' labels asked for every other
// hero's several times a frame (#1076): 150 ms of every village frame with a player's real saves (#1203). Nothing per
// frame reads storage (`lab perf` fails a phase that does).

import { saveSettled } from './unstored';

/** what each storage key's save read as (a profile, or null for none), by key */
const kept = new Map<string, unknown>();

/** The save under storage key `key`, read by `read` the first time it's asked for and kept until it's let go. */
export function keptSave<T>(key: string, read: () => T): T {
  if (kept.has(key)) return kept.get(key) as T;
  const value = read();
  kept.set(key, value);
  return value;
}

/** The save under `key` let go, or every save without one: written, it's read again when next asked for, and one this
 *  browser refused before is no longer waiting to be (unstored.ts). */
export function forgetSaves(key?: string): void {
  saveSettled(key);
  if (key === undefined) kept.clear();
  else kept.delete(key);
}

// (another tab of the game wrote storage: what it wrote is read again; a whole clear says no key)
if (typeof addEventListener === 'function') {
  addEventListener('storage', (event: StorageEvent) => forgetSaves(event.key ?? undefined));
}
