// PR 1321's test curios (a curio turned on its spot). On that PR's preview the save slot owns a few curios already,
// some set out in the player's house and some in storage, so one can be turned at once. Only on that PR's host, or in
// a dev build with `?pr1321Curios`. Bound by the lines marked "PR 1321" in `profile.ts`: to remove it, unbind those,
// as with PR 423's (`pr423Gear.ts`); once the PR is merged this code is dormant everywhere.
import { DECOR_IDS, SPOT_IDS, type DecorId } from '../data/decor';
import { saveKey } from './saveSlots';
import type { Profile } from '../types';

const HOST = 'pr-1321.ls.wellscoped.dev';
/** the curios the slot owns: the first `SHOWN` set out in the house, the rest in storage */
export const PR1321_OWNED: readonly DecorId[] = [
  DECOR_IDS[0], DECOR_IDS[3], DECOR_IDS[7], DECOR_IDS[11], DECOR_IDS[15], DECOR_IDS[20],
];
const SHOWN = 4;

/** Whether this page is PR 1321's preview (or a dev build asked to act as it). */
export function onPr1321(): boolean {
  if (typeof location === 'undefined') return false;
  if (location.hostname === HOST) return true;
  return import.meta.env.DEV && new URLSearchParams(location.search).has('pr1321Curios');
}

/** Where it's noted that the hero of this class in this save slot was given the test curios, so it is given once. */
const givenKey = (classId: string): string => saveKey(`last-stand.pr1321-curios.${classId}`);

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

/** Give the hero's profile the curios: a new one always (it isn't stored yet), a stored one once. True when it did. */
export function seedPr1321Curios(p: Profile, isNew: boolean): boolean {
  if (!onPr1321()) return false;
  if (!isNew && wasGiven(p.classId)) return false;
  p.decor = [...(p.decor ?? []).filter((id) => !PR1321_OWNED.includes(id as DecorId)), ...PR1321_OWNED];
  const spots = Object.fromEntries(PR1321_OWNED.slice(0, SHOWN).map((id, i) => [SPOT_IDS[i], id]));
  // (stamped long ago, so an arrangement the tester makes on any hero is the newest and wins)
  p.decorShown ??= { spots, at: 1, v: 2 };
  noteGiven(p.classId);
  return true;
}
