// PR 1025's test gear (Odo trades higher-value items, #985). On that PR's preview every class's hero has banked gear
// of the rarities the PR lets Odo trade, so a trade either way is a visit to his counter away: his legendary bought
// with epics or with an ascendant, and an ultimate offered for anything. From the owner: "I dont own ascendant gear on
// PR, so you seed all characters with ascendant only for this PR, once PR is merged, that code is dormant". Each
// hero gets `STASHED` (ilvl `ILVL`) in his inventory, which Odo is paid from (#1116), the dearest first and what
// it can't hold in the stash, his best Crypt wave is raised to `REACHED` if it's lower (Odo sells legendaries from
// wave 8: `STOCKED_FROM`), and his stock is made afresh to meet the new gear. Only on that PR's host,
// or in a dev build with `?pr1025Gear`. Bound by the lines marked "PR 1025" in `profile.ts` (and its entry in
// `slotData.ts`): to remove it, unbind those, as with PR 423's (`pr423Gear.ts`), and ask the owner first.
import { CLASSES } from '../data/classes/index';
import { RUN } from '../data/balance';
import { saveKey } from './saveSlots';
import { makeItem } from './items';
import type { Profile, RarityId } from '../types';

const HOST = 'pr-1025.ls.wellscoped.dev';
/** the dev build's address asks for it with this (`?pr1025Gear`) */
const ASKED = 'pr1025Gear';
/** what each hero is given: how many of each rarity, the dearest first */
export const STASHED: readonly { rarity: RarityId; count: number }[] = [
  { rarity: 'ultimate', count: 1 },
  { rarity: 'ascendant', count: 2 },
  { rarity: 'legendary', count: 4 },
  { rarity: 'epic', count: 10 },
];
export const ILVL = 10;
/** the best Crypt wave a hero is raised to: past Odo's legendary's (8), so his stock holds legendaries */
export const REACHED = 10;

/** Whether a page at `hostname` with the address's `search` seeds the gear: PR 1025's preview, or a dev build
 *  (`dev`) asked to act as it. Pure, so the lab holds it to every host. */
export function pr1025Here(hostname: string, search: string, dev: boolean): boolean {
  if (hostname === HOST) return true;
  return dev && new URLSearchParams(search).has(ASKED);
}

/** Whether this page seeds the gear. */
function onPr1025(): boolean {
  if (typeof location === 'undefined') return false;
  return pr1025Here(location.hostname, location.search, import.meta.env.DEV);
}

/** Where it's noted that a class's hero in this save slot was given the gear, so it is given once. */
const givenKey = (classId: string): string => saveKey(`last-stand.pr1025-gear.${classId}`);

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

/** The gear given to `p` whatever the host (the lab's check calls it so): its inventory (then its stash, once the
 *  inventory is full), its best Crypt wave and a fresh stock from Odo. Returns how many pieces went in (as many as the
 *  two stores hold). */
export function givePr1025Gear(p: Profile): number {
  const cls = CLASSES[p.classId];
  if (!cls) return 0;
  let given = 0;
  for (const { rarity, count } of STASHED) {
    for (let i = 0; i < count; i++) {
      const into = p.inventory.length < RUN.stores.inventory ? p.inventory
        : p.stash.length < RUN.stores.stash ? p.stash : null;
      if (!into) break;
      into.push(makeItem({ rarity, ilvl: ILVL, cls }));
      given++;
    }
  }
  p.records.bestReached.crypt = Math.max(p.records.bestReached.crypt ?? 0, REACHED);
  delete p.merchant;
  return given;
}

/** Give a profile the gear: a new one always (it isn't stored yet), a stored one once. True when it did. */
export function seedPr1025Gear(p: Profile, isNew: boolean): boolean {
  if (!onPr1025()) return false;
  if (!isNew && wasGiven(p.classId)) return false;
  if (!CLASSES[p.classId]) return false;
  givePr1025Gear(p);
  noteGiven(p.classId);
  return true;
}
