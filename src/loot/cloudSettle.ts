// What a cloud save's sync does with a hero changed both here and in the cloud since they last agreed (cloud.ts):
// told by progress, never by the bytes alone. Every save stamps the profile with when it was written (`saved`, the
// conflict dialog's "last played") and signs it again (`sum`), so a hero reloaded, or saved with nothing new, differs
// from his last synced copy by those two fields alone (and loading him shares his gear out between his two stores
// again, written at once: `gearOf`). Told by bytes, that was a change on both sides: a part sent as
// the page left (`sendOnLeave`, its answer never heard) moved the cloud's version, the next boot's save stamped the
// copy here, and the player was asked to throw one of two copies of the same hero away (from the owner, of a Mage the
// same on both sides, 0 runs and 0 items since the last sync: "this is a bug, it should not show"). Pure, so
// `npm run loot:test` holds it (`cloudSettle.test.ts`).
import type { Profile } from '../types';
import { shortIds, slimProfile } from './slim.ts';

/** a part's entries: entry name (slot 1's) -> its value as stored (slotData.ts's `Entries`) */
export type Entries = Record<string, string>;

/** a hero's profile entry, whose JSON carries the stamp and the checksum */
const PROFILE = /^last-stand\.profile\.[^.]+\.v1$/;
/** what a save rewrites with no play: when it was written, and its checksum (which covers that stamp) */
const STAMPS = ['saved', 'sum'];

/** A value with every object's keys in order: two builds may write a profile's keys in different orders. */
function ordered(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(ordered);
  if (value === null || typeof value !== 'object') return value;
  const record = value as Record<string, unknown>;
  const keys = Object.keys(record).sort();
  return Object.fromEntries(keys.map((key) => [key, ordered(record[key])]));
}

/** A hero's gear in both stores as one set: loading him trims his stores and writes him at once
 *  (src/loot/stores.ts; a save from before the split has no inventory), so which store holds a piece, in what order
 *  and in which cell (`Profile.cells`), is no progress. */
function gearOf(profile: Record<string, unknown>): string[] {
  const store = (key: string): unknown[] => (Array.isArray(profile[key]) ? profile[key] as unknown[] : []);
  return [...store('inventory'), ...store('stash')].map((item) => JSON.stringify(ordered(item))).sort();
}

/** An entry as progress: a profile without its stamps and what a save leaves out (slim.ts: a copy from before it still
 *  has that, and its items' long ids), its gear as one set, its keys in order (one that won't parse, as stored). */
function progressOf(name: string, value: string, others: readonly Profile[]): string {
  if (!PROFILE.test(name)) return value;
  try {
    const stored = JSON.parse(value) as Profile;
    shortIds(stored);
    const profile = slimProfile(stored, others) as unknown as Record<string, unknown>;
    for (const stamp of STAMPS) delete profile[stamp];
    profile.gear = gearOf(profile);
    delete profile.inventory;
    delete profile.stash;
    delete profile.cells;
    return JSON.stringify(ordered(profile));
  } catch {
    return value;
  }
}

/** Whether two copies of a part hold the same progress: every entry alike but for a profile's stamps. `others`: the
 *  slot's other heroes here (a house one of them has arranged since is no progress). */
export function sameProgress(a: Entries, b: Entries, others: readonly Profile[] = []): boolean {
  const names = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const name of names) {
    const left = a[name];
    const right = b[name];
    if (left === undefined || right === undefined) {
      if (left !== right) return false;
      continue;
    }
    if (left !== right && progressOf(name, left, others) !== progressOf(name, right, others)) return false;
  }
  return true;
}

/** What to do with a part whose bytes changed here and whose version changed in the cloud:
 *  - `same`: both hold the same progress: nothing to ask, this device's copy kept (it goes up as a change here);
 *  - `download`: this device moved on by its stamps alone: the cloud's is taken, as if changed there only;
 *  - `upload`: the cloud moved on by its stamps alone: this device's goes up over it, as if changed here only;
 *  - `conflict`: both moved on: the player chooses. */
export type Settled = 'same' | 'download' | 'upload' | 'conflict';

export function settleBoth(here: Entries, base: Entries, cloud: Entries, others: readonly Profile[] = []): Settled {
  if (sameProgress(here, cloud, others)) return 'same';
  if (sameProgress(here, base, others)) return 'download';
  if (sameProgress(cloud, base, others)) return 'upload';
  return 'conflict';
}
