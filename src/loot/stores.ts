// The hero's two stores of items, the inventory he carries (I, anywhere) and the stash in the village's chest, as plain
// rules on lists: where a save from before the stash was split puts its items, where banked loot goes, and which cell
// of its store's grid each item stands in. Pure (no storage, no game state), so `stores.test.ts` runs them under Node:
// `npm run loot:test`.
import type { Item } from '../types';

/** the two stores: what the hero carries, and the chest's */
export type StoreId = 'inventory' | 'stash';

/** how many items each store holds */
export type StoreSizes = Record<StoreId, number>;

/** An order of items, the best first (`byValue` in `items.ts`: rarity, then power). */
export type ItemOrder = (a: Item, b: Item) => number;

/** A profile's two stores. */
export interface Stores { inventory: Item[]; stash: Item[] }

/**
 * A save from before the split, its one store of up to 60 (`stash`) shared out once: the most valuable `inventory`
 * items (the bank summary's order) into the inventory, the rest into the stash's first slots. A full old store of 60
 * leaves the stash 20 free. The profile loader caps the result after checking the saved items.
 */
export function splitOldStore(old: Item[], order: ItemOrder, sizes: StoreSizes): Stores {
  const sorted = old.slice().sort(order);
  return { inventory: sorted.slice(0, sizes.inventory), stash: sorted.slice(sizes.inventory) };
}

/** The final stores, the items displaced past both of their capacities, and which item took which one's place: an
 *  item new to a store's id to the id of an item that left that store (its cell is the newcomer's: `arrangeCells`). */
export interface Banked extends Stores { overflow: Item[]; took: Map<string, string> }

/**
 * Spoils (`loot`) banked into the two stores, moving as little as it can: the rank (`order`, rarity then power) only
 * decides what goes, never where the rest stand (from the owner: "if some items need to go, other items stay in the
 * same order they were placed"). Past both stores' room the weakest of everything goes (`overflow`), never an item a
 * trade holds (`locked`); stored items win ties over spoils. The spoils go into the inventory; past its room the best
 * of the carried and the spoils are carried and the rest stashed. A stash over its size (an older build's bank) sends
 * its best up into the inventory's room. With no spoils and both stores within their sizes, nothing moves.
 */
export function placeBanked(stores: Stores, loot: Item[], order: ItemOrder, sizes: StoreSizes,
  locked?: ReadonlySet<string>): Banked {
  const held = (it: Item): number => Number(locked?.has(it.id) ?? false);
  const rank: ItemOrder = (a, b) => held(b) - held(a) || order(a, b);
  // (a stable sort: on a tie the stored item, listed first, stays above the spoil)
  const ranked = [...stores.inventory, ...stores.stash, ...loot].sort(rank);
  const overflow = ranked.slice(sizes.inventory + sizes.stash);
  const gone = new Set(overflow);
  const stays = (it: Item): boolean => !gone.has(it);
  const carried = [...stores.inventory.filter(stays), ...loot.filter(stays).sort(rank)];
  const carriedBest = bestOf(carried, sizes.inventory, rank);
  let inventory = carried.filter((it) => carriedBest.has(it));
  let stash = [...stores.stash.filter(stays), ...carried.filter((it) => !carriedBest.has(it))];
  const over = stash.length - sizes.stash;
  if (over > 0) {
    const up = bestOf(stash, Math.min(over, sizes.inventory - inventory.length), rank);
    inventory = [...inventory, ...stash.filter((it) => up.has(it))];
    stash = stash.filter((it) => !up.has(it));
  }
  const took = new Map<string, string>();
  pairPlaces(stores.inventory, inventory, took);
  pairPlaces(stores.stash, stash, took);
  return { inventory, stash, overflow, took };
}

/** The best `count` of `items` by `rank` (all of them when they're no more). */
function bestOf(items: Item[], count: number, rank: ItemOrder): Set<Item> {
  if (items.length <= count) return new Set(items);
  return new Set(items.slice().sort(rank).slice(0, Math.max(0, count)));
}

/** Each item new to a store (`after`, not in `before`) paired with one that left it, in order, into `took`. */
function pairPlaces(before: Item[], after: Item[], took: Map<string, string>): void {
  const now = new Set(after);
  const was = new Set(before);
  const left = before.filter((it) => !now.has(it));
  const came = after.filter((it) => !was.has(it));
  came.forEach((it, i) => {
    if (i < left.length) took.set(it.id, left[i].id);
  });
}

/** A store's grid: each cell the id of the item standing there, or null (empty). Kept in the profile
 *  (`Profile.cells`), so the player's arrangement stays as he left it. */
export type Cells = (string | null)[];

/**
 * The cells of a store holding `items`, from its cells before (`cells`): an item still there keeps its cell, an item
 * that left leaves its cell empty, and an item new to the store takes the cell of the item it took the place of
 * (`took`, `placeBanked`'s) where that's free, else the first free cell. At least `size` cells, more where the store
 * is over its size; nothing ever moves an item already placed.
 */
export function arrangeCells(items: readonly Item[], cells: readonly (string | null)[] | undefined, size: number,
  took?: ReadonlyMap<string, string>): Cells {
  const present = new Set(items.map((it) => it.id));
  const cellBefore = new Map<string, number>();
  (cells ?? []).forEach((id, at) => {
    if (id !== null && !cellBefore.has(id)) cellBefore.set(id, at);
  });
  const next: Cells = Array.from({ length: Math.max(size, cells?.length ?? 0) }, () => null);
  const placed = new Set<string>();
  for (const [id, at] of cellBefore) {
    if (!present.has(id)) continue;
    next[at] = id;
    placed.add(id);
  }
  const rest: Item[] = [];
  for (const it of items) {
    if (placed.has(it.id)) continue;
    const at = cellBefore.get(took?.get(it.id) ?? '');
    if (at === undefined || next[at] !== null) {
      rest.push(it);
      continue;
    }
    next[at] = it.id;
    placed.add(it.id);
  }
  let free = 0;
  for (const it of rest) {
    if (placed.has(it.id)) continue;
    while (free < next.length && next[free] !== null) free++;
    next[free] = it.id;
    placed.add(it.id);
  }
  while (next.length > size && next[next.length - 1] === null) next.pop();
  return next;
}

/** `cells` with the item `id` put in cell `at` where that's empty (a drop on an empty cell), else as they were. */
export function putInCell(cells: Cells, id: string, at: number): Cells {
  if (at < 0 || at >= cells.length || cells[at] !== null || cells.includes(id)) return cells;
  const next = cells.slice();
  next[at] = id;
  return next;
}

/** `cells` with the item in cell `from` put in cell `to` (a drag within the grid): onto an item, the two swap cells;
 *  onto an empty cell, it goes there and leaves its own empty. Every other cell as it was; out of range, or `from`
 *  empty, nothing changes. */
export function swapCells(cells: Cells, from: number, to: number): Cells {
  const inRange = (at: number): boolean => at >= 0 && at < cells.length;
  if (!inRange(from) || !inRange(to) || from === to || cells[from] === null) return cells;
  const next = cells.slice();
  next[to] = cells[from];
  next[from] = cells[to];
  return next;
}

/** Each cell's item (null: empty), as the store's grid draws it. */
export function itemsByCell(items: readonly Item[], cells: Cells): (Item | null)[] {
  const byId = new Map(items.map((it) => [it.id, it]));
  return cells.map((id) => (id === null ? null : byId.get(id) ?? null));
}

/** `items` as their grid (`cells`) lists them, any without a cell of its own last: none is ever left out. */
function asShown(items: readonly Item[], cells: Cells): Item[] {
  const cellOf = new Map(cells.map((id, at) => [id, at]));
  const at = (it: Item): number => cellOf.get(it.id) ?? cells.length;
  return items.slice().sort((a, b) => at(a) - at(b));
}

/**
 * The stores sorted by `order`, as the player asks for it with the sort button (never by itself: a move, a bank or a
 * load leaves every other item where it stands). The inventory alone, the stash untouched; or `together`, at the
 * chest, as one list, the best in the inventory and the rest in the stash, each store holding as many as it did (an
 * inventory filled first would have no cell left for a pickup). An item a trade or a stake holds (`locked`) is sorted
 * within its own store and never leaves it. Items that rank the same keep the order they stood in, so sorting again
 * changes nothing.
 */
export function sortStores(stores: Stores, cells: Record<StoreId, Cells>, order: ItemOrder, together: boolean,
  locked?: ReadonlySet<string>): Stores {
  const inventory = asShown(stores.inventory, cells.inventory);
  if (!together) return { inventory: inventory.sort(order), stash: stores.stash };
  const stash = asShown(stores.stash, cells.stash);
  const held = (it: Item): boolean => locked?.has(it.id) ?? false;
  const free = (it: Item): boolean => !held(it);
  const ranked = [...inventory, ...stash].filter(free).sort(order);
  const carried = inventory.filter(free).length;
  return {
    inventory: [...inventory.filter(held), ...ranked.slice(0, carried)].sort(order),
    stash: [...stash.filter(held), ...ranked.slice(carried)].sort(order),
  };
}

/** Items over what the inventory holds (a trade that came in with an item picked up meanwhile): the first `over`
 *  (the newest) moved from its front to the stash's, over its size if need be. Never to the floor. */
export function keepOverInventory(stores: Stores, size: number): number {
  const over = stores.inventory.length - size;
  if (over <= 0) return 0;
  stores.stash.unshift(...stores.inventory.splice(0, over));
  return over;
}

/** Items won with maybe no room for them (a chess prize): carried as the newest, and what's over the inventory's size is
 *  theirs to go to the stash. Put last, a prize over a full inventory sent its first item there instead, once sorted
 *  the best one. */
export function takeWon(stores: Stores, won: readonly Item[], size: number): number {
  stores.inventory.unshift(...won);
  return keepOverInventory(stores, size);
}

/** The other store: an item moved at the chest goes there. */
export const otherStore = (store: StoreId): StoreId => (store === 'inventory' ? 'stash' : 'inventory');
