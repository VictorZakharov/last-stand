// PR 1349's test setup (the Homestead's stash chest clear of the loft's rail and posts, a second stash chest on the hall's
// porch). On that PR's preview every hero is given 70 pieces of gear of every rarity, about 30 in the bag and 40 in the stash
// (full, so the open lid shows a heaped hoard, and there is gear in the bag to move across), and the game opens with the hero standing at the Homestead's chest (its lid up);
// `?start=hall` opens him on the hall's porch before its chest instead, `?start=village` where a game opens as it does.
// Only on that PR's host, or in a dev build with `?pr1349Stash`. Bound by the lines marked "PR 1349" in `profile.ts`
// and `main.ts`: to remove it, unbind those, as with PR 423's (`pr423Gear.ts`); once the PR is merged this code is
// dormant everywhere.
import { CLASSES } from '../data/classes/index';
import { saveKey } from './saveSlots';
import { makeItem } from './items';
import type { Profile, RarityId } from '../types';

const HOST = 'pr-1349.ls.wellscoped.dev';
/** how many pieces of each rarity are given (70 in all), dealt 3 in 7 to the bag and the rest to the stash, so neither
 *  store is over its 40 (`loot/AGENTS.md`, two stores) and each rarity is in both */
const GEAR: Readonly<Partial<Record<RarityId, number>>> = { common: 10, magic: 16, rare: 16, epic: 14, legendary: 10, ascendant: 4 };
const ILVL = 10;

/** Whether this page is PR 1349's preview (or a dev build asked to act as it). */
export function onPr1349(): boolean {
  if (typeof location === 'undefined') return false;
  if (location.hostname === HOST) return true;
  return import.meta.env.DEV && new URLSearchParams(location.search).has('pr1349Stash');
}

/** Where it's noted that the hero of this class in this save slot was given the test gear, so it is given once. */
const givenKey = (classId: string): string => saveKey(`last-stand.pr1349-stash.${classId}`);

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


/** Give the hero's profile the test gear: a new one always (it isn't stored yet), a stored one once. True when it did. */
export function seedPr1349Stash(p: Profile, isNew: boolean): boolean {
  if (!onPr1349()) return false;
  if (!isNew && wasGiven(p.classId)) return false;
  if (!CLASSES[p.classId]) return false;
  const cls = CLASSES[p.classId];
  for (const [rarity, count] of Object.entries(GEAR) as [RarityId, number][]) {
    for (let i = 0; i < count; i++) (i % 7 < 3 ? p.inventory : p.stash).push(makeItem({ rarity, ilvl: ILVL, cls }));
  }
  noteGiven(p.classId);
  return true;
}

/** Where the preview opens the hero: at the Homestead's chest (the default), before the hall's, or as a game opens. */
export function pr1349Start(): 'home' | 'hall' | null {
  if (!onPr1349()) return null;
  const asked = new URLSearchParams(location.search).get('start');
  return asked === 'hall' ? 'hall' : asked === 'village' ? null : 'home';
}
