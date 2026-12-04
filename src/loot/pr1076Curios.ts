// PR 1076's test curios (Odo's curios bought through him, and placed in the player's own house). On that PR's preview
// every hero's stash holds gear of every rarity up to ultimate, enough to buy several curios at any price, and the save
// slot owns a few curios already, some set out in the house and some in storage, so the shop, the buy screen and the
// placing menu can be tried at once; from the owner's review of #1076, "he doesn't sell curios on PR... you should have
// seeded characters with some test data... otherwise cannot test anything". Only on that PR's host, or in a dev build
// with `?pr1076Curios`. Bound by the lines marked "PR 1076" in `profile.ts`: to remove it, unbind those, as with PR
// 423's (`pr423Gear.ts`); once the PR is merged this code is dormant everywhere.
import { CLASSES } from '../data/classes/index';
import { RUN } from '../data/balance';
import { DECOR_IDS, SPOT_IDS, type DecorId } from '../data/decor';
import { saveKey } from './saveSlots';
import { makeItem } from './items';
import type { Profile, RarityId } from '../types';

const HOST = 'pr-1076.ls.wellscoped.dev';
/** how many pieces of each rarity each hero is given: enough for several curios at any price (the dearest asks one
 *  ultimate, the ascendant pieces two or three, the legendary ones up to five) */
export const PR1076_GEAR: Readonly<Partial<Record<RarityId, number>>> = {
  magic: 4, rare: 4, epic: 4, legendary: 6, ascendant: 4, ultimate: 2,
};
/** the curios the slot owns already: the first `SHOWN` set out in the house, the rest in storage */
export const PR1076_OWNED: readonly DecorId[] = [
  DECOR_IDS[0], DECOR_IDS[3], DECOR_IDS[7], DECOR_IDS[11], DECOR_IDS[15], DECOR_IDS[20],
];
const SHOWN = 3;
const ILVL = 10;

/** Whether this page is PR 1076's preview (or a dev build asked to act as it). */
export function onPr1076(): boolean {
  if (typeof location === 'undefined') return false;
  if (location.hostname === HOST) return true;
  return import.meta.env.DEV && new URLSearchParams(location.search).has('pr1076Curios');
}

/** Where it's noted that the hero of this class in this save slot was given the test curios, so it is given once. */
const givenKey = (classId: string): string => saveKey(`last-stand.pr1076-curios.${classId}`);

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

/** Give the hero's profile the gear and the curios: a new one always (it isn't stored yet), a stored one once. True
 *  when it did. */
export function seedPr1076Curios(p: Profile, isNew: boolean): boolean {
  if (!onPr1076()) return false;
  if (!isNew && wasGiven(p.classId)) return false;
  const cls = CLASSES[p.classId];
  if (!cls) return false;
  for (const [rarity, count] of Object.entries(PR1076_GEAR) as [RarityId, number][]) {
    // (into the inventory, which pays Odo, then the stash once it's full)
    for (let i = 0; i < count; i++) {
      const store = p.inventory.length < RUN.stores.inventory ? p.inventory
        : p.stash.length < RUN.stores.stash ? p.stash : null;
      store?.push(makeItem({ rarity, ilvl: ILVL, cls }));
    }
  }
  p.decor = [...(p.decor ?? []).filter((id) => !PR1076_OWNED.includes(id as DecorId)), ...PR1076_OWNED];
  const spots = Object.fromEntries(PR1076_OWNED.slice(0, SHOWN).map((id, i) => [SPOT_IDS[i], id]));
  // (stamped long ago, so an arrangement the tester makes on any hero is the newest and wins)
  p.decorShown ??= { spots, at: 1, v: 2 };
  noteGiven(p.classId);
  return true;
}
