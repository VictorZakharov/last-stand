// `lab floorpickup`: an item taken up off the lobby floor when the bag is full (from play: the inventory 40/40, the
// stash 38/40, "Inventory full" on the floor's Hollow Crown). Three cases, each the same item thrown and taken by its
// name's press (`pickUpDrop`): the bag with room (it goes to the bag), the bag full and the stash with room (it goes to
// the stash, its name and stats as they were), both full (it stays on the floor, nothing added). `--canary` takes the
// item out of the stash once it's there, which the check must catch.
import { G } from '../../../src/state';
import { CLASSES } from '../../../src/data/classes/index';
import { RUN } from '../../../src/data/balance';
import { toLobby } from './hallMoves';
import { clearGround, groundDrops, pickUpDrop, throwItem } from '../../../src/game/groundItems';
import { makeItem } from '../../../src/loot/items';
import type { Fixture, Lab, Pictured, Report } from './lab';
import type { Item } from '../../../src/types';

/** Bag conditions for picking up an item from the village floor. */
export interface FloorPickupOptions {
  fixture: Fixture;
  /** take the item out of the stash once it's there, which must be caught */
  canary: boolean;
}

/** frames a thrown item needs to land before its name can be taken (its toss) */
const LANDS = 90;

/** `count` items of the hero's class, level 5. */
function itemsOf(count: number): Item[] {
  const cls = CLASSES[G.profile.classId];
  return Array.from({ length: count }, () => makeItem({ cls, rarity: 'common', ilvl: 5 }));
}

/** An item without its id, which a pickup renews: what must stay the same. */
const looksOf = (it: Item): string => JSON.stringify({ ...it, id: '' });

/** Throw `item` on the floor, let it land, take it by its name; the drops there before and after. */
async function takeUp(lab: Lab, item: Item, shots?: Pictured[]): Promise<{ before: number; after: number }> {
  const before = groundDrops().length;
  throwItem(item);
  await lab.step(LANDS);
  const mine = groundDrops().find((d) => d.item.id === item.id);
  if (mine) pickUpDrop(mine.id);
  await lab.step(5);
  if (shots) shots.push(await lab.screen('bag full: the item went to the stash'));
  return { before, after: groundDrops().length };
}

/** A pickup with the bag with room, full with the stash with room, and both full (the module's header says how). */
export async function floorPickup(lab: Lab, options: FloorPickupOptions): Promise<Report> {
  await lab.setup(options.fixture);
  await toLobby(lab);
  clearGround();
  const lines: string[] = [];
  const problems: string[] = [];
  const moments: Pictured[] = [];
  const p = G.profile;
  // The full bag tries a free equipment slot before the stash.
  p.equipped.head = makeItem({ cls: CLASSES[p.classId], slot: 'head' });
  const crown = makeItem({ cls: CLASSES[p.classId], slot: 'head', rarity: 'legendary', ilvl: 23 });
  const crownLooks = looksOf(crown);
  const has = (store: Item[]): boolean => store.some((it) => looksOf(it) === crownLooks);

  // the bag with room: it goes to the bag, as it always did
  p.inventory = itemsOf(10);
  p.stash = itemsOf(10);
  let taken = await takeUp(lab, crown);
  lines.push(
    `bag with room: bag ${p.inventory.length}, stash ${p.stash.length}, floor ${taken.after} (was ${taken.before})`
  );
  if (!has(p.inventory) || has(p.stash)) problems.push('bag with room: the item did not go to the bag alone');

  // the bag full, the stash with room: it goes to the stash, said plainly
  p.inventory = itemsOf(RUN.stores.inventory);
  p.stash = itemsOf(RUN.stores.stash - 2);
  taken = await takeUp(lab, crown, moments);
  if (options.canary) p.stash = p.stash.filter((it) => looksOf(it) !== crownLooks);
  lines.push(`bag full, stash with room: bag ${p.inventory.length}, stash ${p.stash.length}, floor ${taken.after}`);
  if (!has(p.stash))
    problems.push('bag full, stash with room: the item is not in the stash, with its stats as they were');
  if (p.inventory.length !== RUN.stores.inventory) problems.push('bag full: the bag changed');
  if (taken.after !== taken.before) problems.push('bag full, stash with room: the item is still on the floor');

  // both full: it stays on the floor, nothing added
  p.inventory = itemsOf(RUN.stores.inventory);
  p.stash = itemsOf(RUN.stores.stash);
  taken = await takeUp(lab, crown);
  lines.push(
    `both full: bag ${p.inventory.length}, stash ${p.stash.length}, floor ${taken.after} (was ${taken.before})`
  );
  if (has(p.inventory) || has(p.stash)) problems.push('both full: the item was stored anyway');
  if (taken.after !== taken.before + 1) problems.push('both full: the item did not stay on the floor');

  if (!options.canary) return { text: lines.join('\n'), problems, moments };
  const caught = problems.length > 0;
  lines.push(`canary: the item taken out of the stash ${caught ? 'caught' : 'missed'}`);
  return { text: lines.join('\n'), problems: caught ? [] : ['the canary\'s lost item went unseen'] };
}
