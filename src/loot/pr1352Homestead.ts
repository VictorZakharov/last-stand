// PR 1352's Homestead seed (the circlet shown as a blob on the reading desk, the Ossuary Twins' trophy card). On that
// PR's preview every hero starts inside the Homestead with the hunt done (Hollis's Circlet given), the circlet set out
// on the reading desk, every boss beaten once (the Ossuary Twins' skulls in the cabinet) and the game opening in the
// room, so both fixes can be looked at in one load. Only on that PR's host, or in a dev build with `?pr1352Homestead`.
// Bound by the lines marked "PR 1352" in `profile.ts` and `main.ts`: to remove it, unbind those, as with PR 423's
// (`pr423Gear.ts`); once the PR is merged this code is dormant everywhere.
import { TROPHIES } from '../data/houses';
import { PARCHMENTS } from '../data/quests/hollis';
import { saveKey } from './saveSlots';
import type { ChronicleRecords, Profile } from '../types';

const HOST = 'pr-1352.ls.wellscoped.dev';
/** the display spot the circlet stands on: the reading desk by the candle, where a player saw the green blob */
const SPOT = 'desk';

/** Whether this page is PR 1352's preview (or a dev build asked to act as it). */
export function onPr1352(): boolean {
  if (typeof location === 'undefined') return false;
  if (location.hostname === HOST) return true;
  return import.meta.env.DEV && new URLSearchParams(location.search).has('pr1352Homestead');
}

/** Where it's noted that the hero of this class in this save slot had the circlet set out, so it's set out once. */
const givenKey = (classId: string): string => saveKey(`last-stand.pr1352-homestead.${classId}`);

function wasGiven(classId: string): boolean {
  try {
    return localStorage.getItem(givenKey(classId)) !== null;
  } catch {
    return true;
  }
}

function noteGiven(classId: string): void {
  try {
    localStorage.setItem(givenKey(classId), '1');
  } catch { /* storage unavailable */ }
}

/** Give the profile the hunt done, every boss beaten once and the circlet out on the reading desk (once). True when it
 *  changed the profile. */
export function seedPr1352Homestead(p: Profile): boolean {
  if (!onPr1352()) return false;
  let changed = false;
  const chronicle = (p.records.chronicle ??= {} as ChronicleRecords);
  const bosses = (chronicle.bosses ??= {});
  for (const id of Object.keys(TROPHIES) as (keyof typeof bosses)[]) {
    if (bosses[id]) continue;
    bosses[id] = 1;
    changed = true;
  }
  const kept = p as unknown as { questHollis?: { started: boolean; collected: string[]; done: boolean } };
  if (!kept.questHollis?.done) {
    kept.questHollis = { started: true, collected: PARCHMENTS.map((s) => s.id), done: true };
    changed = true;
  }
  if (!wasGiven(p.classId)) {
    // (stamped long ago, so an arrangement the tester makes on any hero is the newest and wins)
    p.decorShown = { spots: { [SPOT]: 'circlet' }, at: 1, v: 2 };
    noteGiven(p.classId);
    changed = true;
  }
  return changed;
}
