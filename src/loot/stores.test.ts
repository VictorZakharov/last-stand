// The stores' rules (stores.ts): an old save's one store shared out once, a bank's loot placed, each item's cell. Items here carry
// their value in their id's number, the higher the better, so an order is easy to read off the result.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { arrangeCells, itemsByCell, keepOverInventory, otherStore, placeBanked, putInCell, sortStores, splitOldStore, swapCells, takeWon,
  type Cells, type ItemOrder, type Stores } from './stores.ts';
import type { Item } from '../types';

/** the game's sizes: 40 carried, 40 in the chest */
const SIZES = { inventory: 40, stash: 40 };

/** An item worth `value` (only its id is read by the order). */
const item = (value: number): Item => ({ id: `v${value}` }) as Item;
/** the value an item was made with */
const valueOf = (it: Item): number => Number(it.id.slice(1));
/** the best first, as `byValue` orders */
const best: ItemOrder = (a, b) => valueOf(b) - valueOf(a);
/** `count` items worth 1 to `count`, shuffled so the order isn't the input's */
function store(count: number): Item[] {
  const items = Array.from({ length: count }, (_, i) => item(i + 1));
  return items.sort((a, b) => (valueOf(a) * 7919) % 101 - (valueOf(b) * 7919) % 101);
}
const values = (items: Item[]): number[] => items.map(valueOf);
/** the values `from` down to `to`, the best first */
const range = (from: number, to: number): number[] => Array.from({ length: from - to + 1 }, (_, i) => from - i);

test('an empty old store leaves both stores empty', () => {
  assert.deepEqual(splitOldStore([], best, SIZES), { inventory: [], stash: [] });
});

test('39 old items all go to the inventory, the stash empty', () => {
  const split = splitOldStore(store(39), best, SIZES);
  assert.deepEqual(values(split.inventory), range(39, 1));
  assert.deepEqual(split.stash, []);
});

test('40 old items fill the inventory exactly', () => {
  const split = splitOldStore(store(40), best, SIZES);
  assert.deepEqual(values(split.inventory), range(40, 1));
  assert.deepEqual(split.stash, []);
});

test('a full old store of 60: the best 40 carried, the next 20 in the stash, 20 of its slots free', () => {
  const split = splitOldStore(store(60), best, SIZES);
  assert.deepEqual(values(split.inventory), range(60, 21));
  assert.deepEqual(values(split.stash), range(20, 1));
  assert.equal(SIZES.stash - split.stash.length, 20);
});

test('past 60 (an edited save) the stash takes the rest, up to its 40, and over it nothing is dropped', () => {
  const seventy = splitOldStore(store(70), best, SIZES);
  assert.deepEqual(values(seventy.inventory), range(70, 31));
  assert.deepEqual(values(seventy.stash), range(30, 1));
  const ninety = splitOldStore(store(90), best, SIZES);
  assert.equal(ninety.inventory.length, 40);
  assert.equal(ninety.stash.length, 50);
  assert.deepEqual(values(ninety.stash).slice(0, 2), [50, 49]);
});

test('the split keeps every item once, whatever the count', () => {
  for (const count of [0, 1, 39, 40, 41, 60, 61, 80, 81, 200]) {
    const old = store(count);
    const split = splitOldStore(old, best, SIZES);
    const ids = [...split.inventory, ...split.stash].map((it) => it.id).sort();
    assert.deepEqual(ids, old.map((it) => it.id).sort(), `${count} items`);
  }
});

test('the split leaves the old list as it was', () => {
  const old = store(60);
  const before = values(old);
  splitOldStore(old, best, SIZES);
  assert.deepEqual(values(old), before);
});

// --- a bank: the rank decides what goes, never where the rest stand ---------------------------------------------
// From the owner: "very important users dont lose high value items... and keep their preferred ordering within a
// container as much as possible", "if some items need to go, other items stay in the same order they were placed".

/** `worths` as items, in that order (the player's own arrangement, not the rank's). */
const items = (...worths: number[]): Item[] => worths.map(item);

test('with no spoils and both stores within their sizes nothing moves, whatever the stash holds', () => {
  const inventory = items(1, 50, 3);
  const stash = items(900, 2, 800);
  const placed = placeBanked({ inventory, stash }, [], best, SIZES);
  assert.deepEqual(placed.inventory, inventory);
  assert.deepEqual(placed.stash, stash);
  assert.deepEqual(placed.overflow, []);
  assert.equal(placed.took.size, 0);
});

test('two full stores in any order load as they are (no spoils, nothing over)', () => {
  const inventory = store(40);
  const stash = range(80, 41).reverse().map(item);
  const placed = placeBanked({ inventory, stash }, [], best, SIZES);
  assert.deepEqual(placed.inventory, inventory);
  assert.deepEqual(placed.stash, stash);
  assert.deepEqual(placed.overflow, []);
});

test('spoils that fit go into the inventory after what it holds, nothing else moving', () => {
  const inventory = items(5, 1, 9);
  const stash = items(900);
  const placed = placeBanked({ inventory, stash }, items(10, 20), best, SIZES);
  assert.deepEqual(values(placed.inventory), [5, 1, 9, 20, 10]);
  assert.deepEqual(placed.stash, stash);
  assert.deepEqual(placed.overflow, []);
});

test('spoils all worse than a full inventory leave it untouched and go to the stash', () => {
  const inventory = store(40).map((it) => item(valueOf(it) + 100));
  const placed = placeBanked({ inventory, stash: items(7) }, items(3, 50, 1), best, SIZES);
  assert.deepEqual(placed.inventory, inventory);
  assert.deepEqual(values(placed.stash), [7, 50, 3, 1]);
  assert.deepEqual(placed.overflow, []);
});

test('better spoils bump only the weakest carried items to the stash, the rest carried in their order', () => {
  const inventory = store(40);
  const placed = placeBanked({ inventory, stash: [] }, items(100, 300, 200), best, SIZES);
  assert.deepEqual(values(placed.inventory), [...values(inventory).filter((v) => v > 3), 300, 200, 100]);
  assert.deepEqual(values(placed.stash).sort((a, b) => a - b), [1, 2, 3]);
  assert.deepEqual(placed.overflow, []);
});

test('both stores full: only the weakest of everything goes, and no better item is ever lost', () => {
  const stash = range(80, 41).map(item);
  const placed = placeBanked({ inventory: store(40), stash }, items(99, 0, 45.5), best, SIZES);
  assert.deepEqual(values(placed.overflow), [2, 1, 0]);
  assert.ok(values(placed.inventory).includes(99));
  assert.ok(values(placed.inventory).includes(45.5));
  // the stash, full of better gear, is left as it was
  assert.deepEqual(placed.stash, stash);
});

test('a spoil takes the cell of the grey it pushed out, every other item in its cell', () => {
  // (the owner's: "if player moved a grey low value item first... it goes... and another item replaces it in the
  // same spot")
  const inventory = items(1, 60, 70, 80);
  const cells: Cells = ['v60', null, 'v1', 'v70', 'v80'];
  const placed = placeBanked({ inventory, stash: [] }, items(500), best, { inventory: 4, stash: 0 });
  assert.deepEqual(values(placed.overflow), [1]);
  assert.deepEqual(arrangeCells(placed.inventory, cells, 5, placed.took), ['v60', null, 'v500', 'v70', 'v80']);
});

test('a carried item bumped to the stash takes the cell of a stashed item let go, never an earlier hole', () => {
  const sizes = { inventory: 2, stash: 2 };
  const placed = placeBanked({ inventory: items(10, 50), stash: items(1, 40) }, items(90), best, sizes);
  assert.deepEqual(values(placed.overflow), [1]);
  assert.deepEqual(values(placed.inventory), [50, 90]);
  assert.deepEqual(values(placed.stash), [40, 10]);
  assert.deepEqual(arrangeCells(placed.inventory, ['v10', 'v50'], 2, placed.took), ['v90', 'v50']);
  assert.deepEqual(arrangeCells(placed.stash, [null, 'v40', 'v1'], 2, placed.took), [null, 'v40', 'v10']);
});

test('equal gear keeps the stored item, and an item a trade holds is never let go', () => {
  const locked = item(0);
  const storedTie = item(10);
  const newTie = item(10);
  const sizes = { inventory: 2, stash: 1 };
  const placed = placeBanked({ inventory: [locked, storedTie], stash: [item(1)] },
    [newTie, item(-1)], best, sizes, new Set([locked.id]));
  assert.equal(placed.inventory[0], locked);
  assert.equal(placed.inventory[1], storedTie);
  assert.equal(placed.stash[0], newTie);
  assert.deepEqual(values(placed.overflow), [1, -1]);
});

test('an overfull stash (an older build) sends its best up into the inventory\'s room before letting any go', () => {
  const stash = store(53);
  const placed = placeBanked({ inventory: [], stash }, [], best, SIZES);
  assert.deepEqual(values(placed.inventory).sort((a, b) => b - a), range(53, 41));
  assert.deepEqual(placed.stash, stash.filter((it) => valueOf(it) <= 40));
  assert.deepEqual(placed.overflow, []);
});

test('both stores over capacity: the best 80 are kept, the carried ones that stay in their cells', () => {
  const inventory = store(40);
  const stash = range(93, 41).map(item);
  const placed = placeBanked({ inventory, stash }, [], best, SIZES);
  assert.deepEqual(values(placed.overflow), range(13, 1));
  assert.equal(placed.inventory.length, 40);
  assert.equal(placed.stash.length, 40);
  const cells = arrangeCells(placed.inventory, inventory.map((it) => it.id), 40, placed.took);
  inventory.forEach((it, at) => {
    if (valueOf(it) > 13) assert.equal(cells[at], it.id, `${it.id} kept its cell`);
  });
});

/** Every mix of carried, stashed and banked counts the stores meet. */
function* banks(): Generator<{ inventory: Item[]; stash: Item[]; bag: Item[]; label: string }> {
  for (const carried of [0, 1, 39, 40, 41]) {
    for (const chest of [0, 1, 39, 40, 53]) {
      for (const count of [0, 1, 2, 39, 40, 41, 80, 100]) {
        // (apart: the carried worth 1 up, the stashed 101 up, the spoils 201 up; mixed: their worths interleaved, so
        // the rank crosses the stores)
        for (const mixed of [false, true]) {
          const shift = (base: number) => (it: Item) =>
            item(mixed ? valueOf(it) * 3 + base / 100 : valueOf(it) + base);
          yield {
            inventory: store(carried).map(shift(0)),
            stash: store(chest).map(shift(100)),
            bag: store(count).map(shift(200)),
            label: `${carried}+${chest}, ${count} banked${mixed ? ', mixed' : ''}`,
          };
        }
      }
    }
  }
}

test('every bank keeps each item once, lets go only the weakest, and never a better item than one kept', () => {
  for (const { inventory, stash, bag, label } of banks()) {
    const placed = placeBanked({ inventory, stash }, bag, best, SIZES);
    const kept = [...placed.inventory, ...placed.stash];
    const all = [...inventory, ...stash, ...bag];
    assert.equal(kept.length + placed.overflow.length, all.length, label);
    assert.equal(new Set([...kept, ...placed.overflow]).size, all.length, label);
    assert.equal(placed.overflow.length, Math.max(0, all.length - 80), label);
    const worstKept = Math.min(...values(kept));
    for (const gone of values(placed.overflow)) assert.ok(gone <= worstKept, `${label}: ${gone} let go over ${worstKept}`);
    if (all.length <= 80) {
      assert.ok(placed.inventory.length <= SIZES.inventory, label);
      assert.ok(placed.stash.length <= SIZES.stash, label);
    }
  }
});

test('every bank leaves the items that stay in a store in their order there', () => {
  for (const { inventory, stash, bag, label } of banks()) {
    const placed = placeBanked({ inventory, stash }, bag, best, SIZES);
    for (const [before, after] of [[inventory, placed.inventory], [stash, placed.stash]] as const) {
      const stayed = before.filter((it) => after.includes(it));
      assert.deepEqual(after.filter((it) => before.includes(it)), stayed, label);
    }
  }
});

test('every bank leaves the items that stay in a store in their cells, newcomers in freed or free cells', () => {
  for (const { inventory, stash, bag, label } of banks()) {
    // (cells as a player might have left them: a hole after every third item)
    const holed = (list: Item[]): Cells => list.flatMap((it, i) => (i % 3 === 2 ? [it.id, null] : [it.id]));
    const cellsBefore = { inventory: holed(inventory), stash: holed(stash) };
    const placed = placeBanked({ inventory, stash }, bag, best, SIZES);
    for (const name of ['inventory', 'stash'] as const) {
      const cells = arrangeCells(placed[name], cellsBefore[name], SIZES[name], placed.took);
      cellsBefore[name].forEach((id, at) => {
        if (id !== null && placed[name].some((it) => it.id === id)) assert.equal(cells[at], id, `${label}: ${id}`);
      });
      const placedIds = cells.filter((id) => id !== null).sort();
      assert.deepEqual(placedIds, placed[name].map((it) => it.id).sort(), label);
    }
  }
});

test('a bank, then a load with nothing to bank, moves nothing more', () => {
  for (const { inventory, stash, bag, label } of banks()) {
    const once = placeBanked({ inventory, stash }, bag, best, SIZES);
    const twice = placeBanked(once, [], best, SIZES);
    assert.deepEqual(twice.inventory, once.inventory, label);
    assert.deepEqual(twice.stash, once.stash, label);
    assert.deepEqual(twice.overflow, [], label);
  }
});

// --- cells: where each item stands in its store's grid ------------------------------------------------------------

test('a store with no cells yet lays its items out in its order, then empty cells up to its size', () => {
  assert.deepEqual(arrangeCells(items(5, 1, 9), undefined, 5), ['v5', 'v1', 'v9', null, null]);
});

test('an item that leaves leaves a hole, every other item in its cell', () => {
  assert.deepEqual(arrangeCells(items(5, 9), ['v5', 'v1', 'v9', null], 4), ['v5', null, 'v9', null]);
});

test('an item come in takes the first free cell, a hole before the end first', () => {
  assert.deepEqual(arrangeCells(items(5, 9, 7), ['v5', null, 'v9', null], 4), ['v5', 'v7', 'v9', null]);
});

test('items come in fill the free cells in their order', () => {
  assert.deepEqual(arrangeCells(items(5, 7, 8), [null, 'v5', null], 3), ['v7', 'v5', 'v8']);
});

test('an item come in takes the freed cell of the item it took the place of, over an earlier hole', () => {
  const took = new Map([['v7', 'v1']]);
  assert.deepEqual(arrangeCells(items(5, 7), [null, 'v5', 'v1'], 3, took), [null, 'v5', 'v7']);
});

test('a freed cell already taken sends the next newcomer to the first free one', () => {
  const took = new Map([['v7', 'v1'], ['v8', 'v1']]);
  assert.deepEqual(arrangeCells(items(5, 7, 8), [null, 'v5', 'v1'], 3, took), ['v8', 'v5', 'v7']);
});

test('a store over its size grows cells past it, and trims empty ones back down to it', () => {
  assert.deepEqual(arrangeCells(items(1, 2, 3), ['v1', 'v2'], 2), ['v1', 'v2', 'v3']);
  assert.deepEqual(arrangeCells(items(1), ['v1', null, null, 'v4'], 2), ['v1', null]);
});

test('an id twice in the cells keeps the first, and an item twice in the store takes one cell', () => {
  assert.deepEqual(arrangeCells(items(1), ['v1', 'v1'], 2), ['v1', null]);
  const twice = item(1);
  assert.deepEqual(arrangeCells([twice, twice], [], 2), ['v1', null]);
});

test('arranging cells again changes nothing', () => {
  const cells = arrangeCells(items(4, 8, 2), [null, 'v8', null, 'v3'], 5);
  assert.deepEqual(arrangeCells(items(4, 8, 2), cells, 5), cells);
});

test('a drop on an empty cell puts the item there; on a taken or a missing cell it changes nothing', () => {
  const cells: Cells = ['v1', null, 'v3'];
  assert.deepEqual(putInCell(cells, 'v9', 1), ['v1', 'v9', 'v3']);
  assert.equal(putInCell(cells, 'v9', 0), cells);
  assert.equal(putInCell(cells, 'v9', 7), cells);
  assert.equal(putInCell(cells, 'v1', 1), cells);
  assert.deepEqual(cells, ['v1', null, 'v3']);
});

test('a move each way: the item goes where it is dropped or to the first free cell, the rest where they stood', () => {
  // (as profile.ts's moveItem does it: out of one store's list, into the other's, cells arranged as it's saved)
  const inventory = items(10, 20, 30, 40);
  const stash = items(50, 60);
  const cells = { inventory: ['v10', 'v20', 'v30', 'v40'] as Cells, stash: ['v50', null, 'v60', null] as Cells };
  const moved = inventory[1];
  const nextInventory = inventory.filter((it) => it !== moved);
  const nextStash = [moved, ...stash];
  assert.deepEqual(arrangeCells(nextInventory, cells.inventory, 4), ['v10', null, 'v30', 'v40']);
  assert.deepEqual(arrangeCells(nextStash, cells.stash, 4), ['v50', 'v20', 'v60', null]);
  assert.deepEqual(arrangeCells(nextStash, putInCell(cells.stash, 'v20', 3), 4), ['v50', null, 'v60', 'v20']);
  // and back: into the hole it left, the first free
  const back = arrangeCells([...nextInventory, moved], ['v10', null, 'v30', 'v40'], 4);
  assert.deepEqual(back, ['v10', 'v20', 'v30', 'v40']);
});

test('a drag within a grid onto an item swaps the two cells, every other cell as it was', () => {
  assert.deepEqual(swapCells(['v1', 'v2', null, 'v4'], 0, 3), ['v4', 'v2', null, 'v1']);
});

test('a drag within a grid onto an empty cell moves the item there and leaves its own cell empty', () => {
  assert.deepEqual(swapCells(['v1', 'v2', null, 'v4'], 1, 2), ['v1', null, 'v2', 'v4']);
});

test('a drag from an empty cell, onto its own cell or out of the grid changes nothing', () => {
  const cells: Cells = ['v1', null, 'v3'];
  assert.equal(swapCells(cells, 1, 0), cells);
  assert.equal(swapCells(cells, 0, 0), cells);
  assert.equal(swapCells(cells, 0, 3), cells);
  assert.equal(swapCells(cells, -1, 2), cells);
  assert.deepEqual(cells, ['v1', null, 'v3']);
});

test('swapped cells arrange as they are: the swap holds through a save', () => {
  const list = items(1, 2, 3);
  const swapped = swapCells(arrangeCells(list, undefined, 4), 0, 2);
  assert.deepEqual(arrangeCells(list, swapped, 4), ['v3', 'v2', 'v1', null]);
});

test('what cells draw: each cell its item, or empty', () => {
  const list = items(1, 2);
  assert.deepEqual(itemsByCell(list, [null, 'v2', 'v1', 'v9']), [null, list[1], list[0], null]);
});

// --- the sort button ----------------------------------------------------------------------------------------------

/** the grids of two stores laid out with no holes, each item in its list's order */
const gridsOf = (stores: Stores) => ({
  inventory: arrangeCells(stores.inventory, undefined, SIZES.inventory),
  stash: arrangeCells(stores.stash, undefined, SIZES.stash),
});
/** `stores` sorted, and sorted once more as the first sort left them */
function sortTwice(stores: Stores, order: ItemOrder, together: boolean, locked?: ReadonlySet<string>): [Stores, Stores] {
  const once = sortStores(stores, gridsOf(stores), order, together, locked);
  return [once, sortStores(once, gridsOf(once), order, together, locked)];
}
const idsOf = (stores: Stores): string[] => [...stores.inventory, ...stores.stash].map((it) => it.id).sort();

test('sorting the inventory alone puts its best first and leaves the stash as it was, the very same list', () => {
  const stores = { inventory: items(3, 9, 1), stash: items(50, 2, 70) };
  const sorted = sortStores(stores, gridsOf(stores), best, false);
  assert.deepEqual(values(sorted.inventory), [9, 3, 1]);
  assert.equal(sorted.stash, stores.stash);
  assert.deepEqual(values(stores.inventory), [3, 9, 1], 'the lists given are left as they were');
});

test('sorted items close up from the first cell, the empty cells after them', () => {
  const inventory = items(3, 9, 1);
  const grid: Cells = [null, 'v3', null, 'v9', null, 'v1'];
  const sorted = sortStores({ inventory, stash: [] }, { inventory: grid, stash: [] }, best, false);
  assert.deepEqual(arrangeCells(sorted.inventory, undefined, 6), ['v9', 'v3', 'v1', null, null, null]);
});

test('sorted together, the best stand in the inventory and the rest in the stash, each holding as many as it did', () => {
  const all = store(40);
  const stores = { inventory: all.slice(0, 10), stash: all.slice(10) };
  const sorted = sortStores(stores, gridsOf(stores), best, true);
  assert.deepEqual(values(sorted.inventory), range(40, 31));
  assert.deepEqual(values(sorted.stash), range(30, 1));
});

test('sorted together with one store empty, it stays empty', () => {
  const carried = { inventory: items(1, 5), stash: [] };
  assert.deepEqual(sortStores(carried, gridsOf(carried), best, true), { inventory: items(5, 1), stash: [] });
  const kept = { inventory: [], stash: items(1, 5) };
  assert.deepEqual(sortStores(kept, gridsOf(kept), best, true), { inventory: [], stash: items(5, 1) });
});

test('no item is lost or doubled at any fill of the two stores, and sorting again changes nothing', () => {
  for (const carried of [0, 1, 7, 39, 40]) {
    for (const kept of [0, 1, 20, 40]) {
      const all = store(carried + kept);
      const stores = { inventory: all.slice(0, carried), stash: all.slice(carried) };
      for (const together of [false, true]) {
        const label = `${carried} carried, ${kept} kept, together ${together}`;
        const [once, twice] = sortTwice(stores, best, together);
        assert.deepEqual(idsOf(once), idsOf(stores), label);
        assert.equal(once.inventory.length, carried, label);
        assert.deepEqual(twice, once, label);
      }
    }
  }
});

test('items that rank the same keep the order they stood in on the grid, not the order they were got', () => {
  const none: ItemOrder = () => 0;
  const stores = { inventory: items(1, 2, 3), stash: items(4, 5) };
  const grids = { inventory: ['v3', null, 'v1', 'v2'] as Cells, stash: ['v5', 'v4'] as Cells };
  const alone = sortStores(stores, grids, none, false);
  assert.deepEqual(values(alone.inventory), [3, 1, 2]);
  // (together too: an item carried stays carried over one of the stash's worth the same)
  const both = sortStores(stores, grids, none, true);
  assert.deepEqual([values(both.inventory), values(both.stash)], [[3, 1, 2], [5, 4]]);
});

test('an item in a trade is sorted within its own store and never leaves it, however weak or strong', () => {
  const stores = { inventory: items(2, 60, 1), stash: items(90, 50, 80) };
  const [once, twice] = sortTwice(stores, best, true, new Set(['v1', 'v90']));
  assert.deepEqual(values(once.inventory), [80, 60, 1]);
  assert.deepEqual(values(once.stash), [90, 50, 2]);
  assert.deepEqual(twice, once);
});

test('every item of the inventory in a trade: the two stores are each sorted, nothing crosses', () => {
  const stores = { inventory: items(1, 2), stash: items(8, 9) };
  const sorted = sortStores(stores, gridsOf(stores), best, true, new Set(['v1', 'v2']));
  assert.deepEqual([values(sorted.inventory), values(sorted.stash)], [[2, 1], [9, 8]]);
});

test('two items of one id, as an old save may hold, are both kept', () => {
  const stores = { inventory: [item(4), item(7)], stash: [item(4)] };
  const sorted = sortStores(stores, gridsOf(stores), best, true);
  assert.deepEqual([values(sorted.inventory), values(sorted.stash)], [[7, 4], [4]]);
});

test('manual transfers go to the other store in both directions', () => {
  assert.equal(otherStore('inventory'), 'stash');
  assert.equal(otherStore('stash'), 'inventory');
});

test('a trade over the inventory moves its newest into the stash, over its size if need be, none lost', () => {
  const stores = { inventory: [item(900), item(901), ...store(40)], stash: store(40) };
  assert.equal(keepOverInventory(stores, SIZES.inventory), 2);
  assert.equal(stores.inventory.length, 40);
  assert.deepEqual(values(stores.stash).slice(0, 2), [900, 901]);
  assert.equal(stores.stash.length, 42);
  assert.equal(keepOverInventory(stores, SIZES.inventory), 0);
});

test('a prize won over a full, sorted inventory goes to the stash itself, and the best item carried stays', () => {
  const full = { inventory: store(40), stash: items(500) };
  const sorted = sortStores(full, gridsOf(full), best, false);
  assert.equal(takeWon(sorted, items(7000), SIZES.inventory), 1);
  assert.deepEqual(values(sorted.inventory), range(40, 1));
  assert.deepEqual(values(sorted.stash), [7000, 500]);
  const room = { inventory: items(9, 8), stash: [] };
  assert.equal(takeWon(room, items(1), SIZES.inventory), 0);
  assert.deepEqual(values(room.inventory), [1, 9, 8]);
});
