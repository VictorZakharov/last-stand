// PR 1339's test state (a floor pickup with the bag full goes to the stash). On that PR's preview every hero loads with
// the inventory full of plain gear (40/40) and the stash with room (38/40), and a legendary Hollow Crown is thrown on
// the floor in the village whenever none lies there (`pr1339Floor`), so the fix is one click from being tried. With
// `?stash=full` the stash is full too (40/40), where the pickup must refuse and the item stay on the floor. Every load
// sets the stores afresh, so a reload is a clean start. Only on that PR's host, or in a dev build with `?pr1339Gear`.
// Bound by the lines marked "PR 1339" in `profile.ts` and `main.ts`: to remove it, unbind those; once the PR is
// merged this code is dormant everywhere.
import { CLASSES } from '../data/classes/index';
import { RUN } from '../data/balance';
import { makeItem } from './items';
import type { Item, Profile } from '../types';

const HOST = 'pr-1339.ls.wellscoped.dev';
const ILVL = 10;
/** how often (ms) the floor is looked at: a legendary is thrown whenever none lies there */
const LOOK_EVERY = 1500;

/** Whether this page is PR 1339's preview (or a dev build asked to act as it). */
function onPr1339(): boolean {
  if (typeof location === 'undefined') return false;
  if (location.hostname === HOST) return true;
  return import.meta.env.DEV && new URLSearchParams(location.search).has('pr1339Gear');
}

/** Both stores full (`?stash=full`), else the stash with two places left. */
const stashFull = (): boolean => new URLSearchParams(location.search).get('stash') === 'full';

/** Fill the hero's stores for the test: the inventory full of plain gear, the stash 38 of 40 (or 40 of 40). True when it did. */
export function seedPr1339Gear(p: Profile): boolean {
  if (!onPr1339()) return false;
  const cls = CLASSES[p.classId];
  if (!cls) return false;
  const plain = (n: number): Item[] => Array.from({ length: n }, () => makeItem({ rarity: 'common', ilvl: ILVL, cls }));
  p.inventory = plain(RUN.stores.inventory);
  p.stash = plain(stashFull() ? RUN.stores.stash : RUN.stores.stash - 2);
  return true;
}

/** Keep a legendary lying on the floor of the village for the pick-up to be tried on: `lying` says how many drops lie
 *  there, `throwOne` throws one. Looked at on a timer, never per frame. */
export function pr1339Floor(classId: () => string | undefined, lying: () => number, throwOne: (item: Item) => void): void {
  if (!onPr1339()) return;
  setInterval(() => {
    const cls = CLASSES[classId() ?? ''];
    if (!cls || lying() > 0) return;
    throwOne(makeItem({ rarity: 'legendary', ilvl: ILVL, cls }));
  }, LOOK_EVERY);
}
