// PR 1376's test bows (#749: every ranger bow base its own shape and icon). On that PR's preview a ranger's
// inventory (then his stash, once it's full) holds one bow of every base, so each shape can be equipped and looked at
// without hunting for drops (from review: "you forgot to seed the data"). Only on that PR's host, or in a dev build
// with `?pr1376Bows`. Bound by the lines marked "PR 1376" in `profile.ts`: to remove it, unbind those, as with PR
// 423's (`pr423Gear.ts`); once the PR is merged this code is dormant everywhere.
import { CLASSES } from '../data/classes/index';
import { RUN } from '../data/balance';
import { saveKey } from './saveSlots';
import { makeItem } from './items';
import type { Profile, RarityId } from '../types';

const HOST = 'pr-1376.ls.wellscoped.dev';
const RARITY: RarityId = 'rare';
const ILVL = 5;

/** Whether this page is PR 1376's preview (or a dev build asked to act as it). */
function onPr1376(): boolean {
  if (typeof location === 'undefined') return false;
  if (location.hostname === HOST) return true;
  return import.meta.env.DEV && new URLSearchParams(location.search).has('pr1376Bows');
}

/** Where it's noted that the hero of this class in this save slot was given the bows, so they are given once. */
const givenKey = (classId: string): string => saveKey(`last-stand.pr1376-bows.${classId}`);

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

/** Give a ranger's profile a bow of every base: a new one always (it isn't stored yet), a stored one once. True
 *  when it did. */
export function seedPr1376Bows(p: Profile, isNew: boolean): boolean {
  if (!onPr1376() || p.classId !== 'ranger') return false;
  if (!isNew && wasGiven(p.classId)) return false;
  const cls = CLASSES[p.classId];
  if (!cls) return false;
  for (const base of cls.bases?.weapon ?? []) {
    const store = p.inventory.length < RUN.stores.inventory ? p.inventory
      : p.stash.length < RUN.stores.stash ? p.stash : null;
    store?.push(makeItem({ slot: 'weapon', rarity: RARITY, ilvl: ILVL, cls, base }));
  }
  noteGiven(p.classId);
  return true;
}
