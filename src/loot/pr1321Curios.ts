// PR 1321's test curios (a curio turned on its spot, the spot's card eased as it steps and closes). On that PR's
// preview the save slot owns a few curios already, some set out in the player's house (the Homestead, every hero's)
// and some in storage, so one can be turned, stepped to and closed at once, and placed, swapped or replaced from
// storage; and every hero's bags hold gear of every rarity, enough to buy several curios from Odo at any price, so a
// new one can be bought, placed and turned too. Only on that PR's host, or in
// a dev build with `?pr1321Curios`. Bound by the lines marked "PR 1321" in `profile.ts`: to remove it, unbind those,
// as with PR 423's (`pr423Gear.ts`); once the PR is merged this code is dormant everywhere.
import { CLASSES } from '../data/classes/index';
import { RUN } from '../data/balance';
import { DECOR_IDS, SPOT_IDS, type DecorId } from '../data/decor';
import { saveKey } from './saveSlots';
import { makeItem } from './items';
import type { Profile, RarityId } from '../types';

const HOST = 'pr-1321.ls.wellscoped.dev';
/** the curios the slot owns: the first `SHOWN` set out in the house, the rest in storage */
export const PR1321_OWNED: readonly DecorId[] = [
  DECOR_IDS[0], DECOR_IDS[3], DECOR_IDS[7], DECOR_IDS[11], DECOR_IDS[15], DECOR_IDS[20],
];
const SHOWN = 4;
/** how many pieces of each rarity each hero is given to pay Odo with: enough for several curios at any price (the
 *  dearest asks one ultimate, the ascendant pieces two or three, the legendary ones up to five; PR 1076's) */
export const PR1321_GEAR: Readonly<Partial<Record<RarityId, number>>> = {
  magic: 4, rare: 4, epic: 4, legendary: 6, ascendant: 4, ultimate: 2,
};
const ILVL = 10;

/** Whether this page is PR 1321's preview (or a dev build asked to act as it). */
export function onPr1321(): boolean {
  if (typeof location === 'undefined') return false;
  if (location.hostname === HOST) return true;
  return import.meta.env.DEV && new URLSearchParams(location.search).has('pr1321Curios');
}

/** Where it's noted that the hero of this class in this save slot was given the test curios (`what`: or the gear,
 *  given apart, so a hero seeded with the curios before the gear came gets it too), so each is given once. */
const givenKey = (classId: string, what: string): string => saveKey(`last-stand.pr1321-${what}.${classId}`);

function wasGiven(classId: string, what: string): boolean {
  try {
    return localStorage.getItem(givenKey(classId, what)) !== null;
  } catch {
    return true;
  }
}

function noteGiven(classId: string, what: string): void {
  try {
    localStorage.setItem(givenKey(classId, what), '1');
  } catch { /* storage unavailable */ }
}

/** The gear to pay Odo with, into the inventory and then the stash once it's full. True when any was given. */
function giveGear(p: Profile): boolean {
  const cls = CLASSES[p.classId];
  if (!cls) return false;
  for (const [rarity, count] of Object.entries(PR1321_GEAR) as [RarityId, number][]) {
    for (let i = 0; i < count; i++) {
      const store = p.inventory.length < RUN.stores.inventory ? p.inventory
        : p.stash.length < RUN.stores.stash ? p.stash : null;
      store?.push(makeItem({ rarity, ilvl: ILVL, cls }));
    }
  }
  return true;
}

/** Give the hero's profile the curios and the gear: a new one always (it isn't stored yet), a stored one each once.
 *  True when it did. */
export function seedPr1321Curios(p: Profile, isNew: boolean): boolean {
  if (!onPr1321()) return false;
  let gave = false;
  if ((isNew || !wasGiven(p.classId, 'gear')) && giveGear(p)) {
    noteGiven(p.classId, 'gear');
    gave = true;
  }
  if (!isNew && wasGiven(p.classId, 'curios')) return gave;
  p.decor = [...(p.decor ?? []).filter((id) => !PR1321_OWNED.includes(id as DecorId)), ...PR1321_OWNED];
  const spots = Object.fromEntries(PR1321_OWNED.slice(0, SHOWN).map((id, i) => [SPOT_IDS[i], id]));
  // (stamped long ago, so an arrangement the tester makes on any hero is the newest and wins)
  p.decorShown ??= { spots, at: 1, v: 2 };
  noteGiven(p.classId, 'curios');
  return true;
}
