// `lab ui`'s `stores` state (`../uiKit.ts` `Steps`): the inventory and the stash at the village's chest, both nearly
// full (40 carried, 39 in the chest: the most a layout holds), as the owner asked for them: "lets have inventory AND
// stash, 40 slots each". Both grids must be drawn inside the bag's panel at every screen, neither on the other, each
// at least a row of cells tall; by I alone the stash must not show. Shift-right-click transfers between the stores;
// right-click swaps an item with equipped gear even when the source store is full. Its canary
// pushes the stash's grid down out of the panel, which must be
// found. Every box is read where it's drawn (`boxOf`, `seenOf`): the engine draws the panel, the page's out of sight.
import { readCookie } from '../../../../src/core/cookies';
import { G } from '../../../../src/state';
import { RUN } from '../../../../src/data/balance';
import { RARITIES, SLOTS } from '../../../../src/data/items';
import { makeItem } from '../../../../src/loot/items';
import { renderMenu } from '../../../../src/ui/menus';
import { showPanels, panelsBack } from '../lobbyPanels';
import { plantLayout } from '../kitPlant';
import { boxOf, elementUnder, middleOf, revealOf, seenOf, type Lab } from '../lab';
import { caught, type Found, type Steps } from '../uiKit';
import { loadProfile, saveProfile } from '../../../../src/loot/profile';
import { tradeLocked } from '../../../../src/loot/trade';
import type { Item, Profile, RarityId } from '../../../../src/types';

/** the canary's plant, named in the problem it must cause */
const PLANT = { name: 'lab-canary-stash-out', what: 'the stash pushed down out of the panel' };
/** how far the canary pushes the stash's grid down (css px): past any screen's panel */
const PLANT_DOWN = 4000;
/** the least a cell may be drawn at (css px): collapsed, a grid laid out with no room shows none */
const CELL_LEAST = 16;
/** how far a drawn box may stand past its panel's (css px): a rounding of the zoomed panel */
const SLACK = 1.5;

/** the hero's own stores, kept while the state's are shown */
let kept: Pick<Profile, 'inventory' | 'stash' | 'equipped'> | null = null;
/** whether the lobby's rail was turned to the gear (a short screen shows one panel at a time) */
let railTurned = false;
/** the canary's plant taken away, while it's planted */
let unplant: (() => Promise<void>) | null = null;

/** `count` items, every slot and rarity among them, ids marked as the state's. */
function stocked(count: number, tag: string, rarity?: RarityId): Item[] {
  return Array.from({ length: count }, (_, index) => ({
    ...makeItem({
      slot: SLOTS[index % SLOTS.length],
      rarity: rarity ?? RARITIES[index % RARITIES.length].id,
      cls: G.player.cls,
    }),
    id: `lab-${tag}-${index}`,
  }));
}

const element = (selector: string): HTMLElement => {
  const found = document.querySelector<HTMLElement>(selector);
  if (!found) throw new Error(`lab: ui: stores: no ${selector}`);
  return found;
};

/** Whether `inner` is drawn within `outer`, up to `SLACK`. */
const within = (inner: DOMRect, outer: DOMRect): boolean => inner.left >= outer.left - SLACK
  && inner.right <= outer.right + SLACK && inner.top >= outer.top - SLACK && inner.bottom <= outer.bottom + SLACK;

/** A grid's problems where it's drawn: shown, inside the panel, its cells not collapsed and a row of them in view. */
function gridProblems(store: string, panel: DOMRect): string[] {
  const grid = element(`#${store}`);
  if (!seenOf(grid)) return [`${store}: its grid isn't drawn at the chest`];
  const box = boxOf(grid);
  const problems: string[] = [];
  if (!within(box, panel)) problems.push(`${store}: its grid is drawn outside the panel (${box.top.toFixed(0)} to `
    + `${box.bottom.toFixed(0)} px down, the panel ${panel.top.toFixed(0)} to ${panel.bottom.toFixed(0)})`);
  const first = grid.firstElementChild;
  const cell = first ? boxOf(first) : null;
  if (!cell || cell.width < CELL_LEAST || cell.height < CELL_LEAST) {
    problems.push(`${store}: its cells are drawn ${cell?.width.toFixed(0) ?? 0} px wide, under ${CELL_LEAST}`);
  } else if (box.height + SLACK < cell.height) {
    problems.push(`${store}: ${box.height.toFixed(0)} px tall, not a row of its ${cell.height.toFixed(0)} px cells`);
  }
  return problems;
}

/** Exercise the same context-menu action the browser dispatches for a mouse right-click. */
async function rightClick(lab: Lab, item: Item, shiftKey = false): Promise<void> {
  const cell = element(`.sitem[data-item="${item.id}"]`);
  if (shiftKey) {
    cell.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, shiftKey }));
  } else {
    await lab.step(3);
    revealOf(cell, 'start');
    await lab.step(3);
    const at = middleOf(cell);
    const point = { x: Math.round(at.x), y: Math.round(at.y) };
    if (!cell.contains(elementUnder(point.x, point.y))) {
      throw new Error(
        `stores: ${item.id} cannot receive a right-click at ${point.x},${point.y} in ${innerWidth}×${innerHeight}`
      );
    }
    await lab.clickWith(point, 'right');
  }
  await lab.step(3);
}

async function swapsAtCapacity(lab: Lab, problems: string[]): Promise<void> {
  const p = G.profile;
  const ring = (id: string) => ({ ...makeItem({ slot: 'ring', rarity: 'epic', cls: G.player.cls }), id });
  const worn = ring('lab-worn-ring');
  p.equipped = { ...p.equipped, ring: worn };
  for (const store of ['inventory', 'stash'] as const) {
    const item = ring(`lab-${store}-ring`);
    p[store] = [item, ...stocked(RUN.stores[store] - 1, store, 'common')];
    renderMenu();
    tradeLocked.add(item.id);
    try {
      await rightClick(lab, item);
      if (p[store][0]?.id !== item.id) problems.push(`right-click moved a trade-locked item out of ${store}`);
    } finally {
      tradeLocked.delete(item.id);
    }

    await rightClick(lab, item);
    if (p.equipped.ring?.id !== item.id || p[store][0]?.id !== worn.id || p[store].length !== RUN.stores[store]) {
      problems.push(`right-click did not swap the ring with equipped gear from a full ${store}`);
      p.equipped.ring = worn;
      continue;
    }
    const saved = loadProfile(p.classId);
    if (saved.equipped.ring?.id !== item.id || saved[store][0]?.id !== worn.id) {
      problems.push(`the ${store} equipment swap did not survive reload`);
    }
    await rightClick(lab, worn);
    if (p.equipped.ring?.id !== worn.id || p[store][0]?.id !== item.id) {
      problems.push(`right-click could not swap the original ring back from ${store}`);
    }
  }
}

/** Use the actual wheel, buttons and drawn rows. A count inferred from the setting
 * alone missed cells that wrapped early or never resized on the screen. */
async function zoom(lab: Lab, lines: string[], problems: string[]) {
  const cells = (id: string) => [...element('#' + id).children].map(boxOf);
  const across = (id: string) => {
    const boxes = cells(id);
    return boxes.filter(r => Math.abs(r.y - boxes[0].y) < 1).length;
  };
  const columns = across('inventory');
  const first = cells('inventory');
  const before = first[0].width;
  const wrapping = columns - 1;
  const count = element('#inventory-count');
  const buttons = ['#store-smaller', '#store-larger', '#stash-filter-btn'].map(id => boxOf(element(id)));
  if (buttons.some(b => Math.max(Math.abs(b.width - b.height), Math.abs(b.y - buttons[0].y),
    Math.abs(b.width - buttons[0].width)) > 0.5)) problems.push('stores: misaligned header buttons');
  const full = count.textContent;
  count.textContent = '(9/40)';
  await lab.step(2);
  if (Math.abs(cells('inventory')[0].y - first[0].y) > 0.5) problems.push('stores: count moves the grid');
  count.textContent = full;
  await lab.step(2);
  const path: typeof first = [];
  const sizes: number[] = [];
  const counts = (expected: number) => {
    for (const id of ['inventory', 'stash']) {
      const actual = across(id);
      if (actual !== expected) problems.push(id + ': expected ' + expected + ' columns, got ' + actual);
    }
  };
  const wheel = async (id: string, delta: number) => {
    await lab.wheel(middleOf(element('#' + id + ' .sitem')), delta, true);
    for (let i = 0; i < 18; i++) {
      await lab.step(1);
      if (delta < 0) {
        const row = cells('inventory');
        sizes.push(row[0].width);
        path.push(row[wrapping]);
      }
    }
  };
  await wheel('inventory', -100);
  counts(columns - 1);
  const large = sizes[sizes.length - 1];
  const moving = sizes.filter(n => n > before + 0.1 && n < large - 0.1).length;
  const from = first[wrapping], to = path[path.length - 1];
  if (!path.some(r => r.x > to.x + 1 && r.x < from.x - 1 && r.y > from.y + 1 && r.y < to.y - 1)) {
    problems.push('stores: the wrapping slot jumped between rows');
  }
  if (moving < 4 || large <= before) problems.push('stores: no animated resize ' + sizes.map(n => n.toFixed(1)));
  if (readCookie('last-stand-store-zoom') !== '-1') problems.push('stores: zoom not saved');
  await wheel('stash', 100);
  counts(columns);
  await lab.clickOn(element('#store-smaller'));
  await lab.step(18);
  counts(columns + 1);
  await lab.clickOn(element('#store-larger'));
  await lab.step(18);
  counts(columns);
  lines.push('  stores: ' + columns + ' columns, ' + moving + ' intermediate widths, Ctrl+wheel and both buttons');
}

const STATE: Steps = {
  order: 31,
  async open(lab) {
    const p = G.profile;
    kept = { inventory: p.inventory, stash: p.stash, equipped: p.equipped };
    p.inventory = stocked(RUN.stores.inventory, 'carried');
    p.stash = stocked(RUN.stores.stash - 1, 'kept');
    const cls = G.player.cls;
    if (cls.id === 'ranger') {
      for (const [i, base] of (cls.bases?.weapon ?? []).entries()) {
        p.inventory[i] = makeItem({ slot: 'weapon', rarity: 'rare', cls, base });
      }
    }
    renderMenu();
    await showPanels(lab, 'chest');
    railTurned = !element('#inventory').checkVisibility();
    const gearTab = document.querySelector('#lobby-rail [data-lt="gear"]');
    if (railTurned && gearTab) await lab.clickOn(gearTab);
    await lab.step(3);
  },
  async close(lab) {
    await unplant?.();
    unplant = null;
    if (kept) {
      Object.assign(G.profile, kept);
      saveProfile(G.profile);
    }
    kept = null;
    renderMenu();
    if (railTurned) document.querySelector<HTMLElement>('#lobby-rail [data-lt="hero"]')?.click();
    railTurned = false;
    panelsBack();
    await lab.step(3);
  },
  async check(canary, lab): Promise<Found> {
    if (canary) unplant = await plantLayout(lab, element('#stash'), { down: PLANT_DOWN });
    const lines: string[] = [];
    const problems: string[] = [];
    const art = Object.values(import.meta.glob<{ loadedItemSheets?(): string[] }>(
      '../../../../src/ui/gearArt.ts', { eager: true }))[0];
    const loaded = art?.loadedItemSheets?.();
    if (loaded) {
      lines.push('  item sheets decoded: ' + loaded.join(', '));
      if (!loaded.includes(G.player.cls.id) || !loaded.includes('shared')) problems.push('stores: missing item art');
      if (G.player.cls.id === 'ranger') {
        const bases = G.player.cls.bases?.weapon ?? [];
        const tiles = new Set<string>();
        for (const base of bases) {
          const item = G.profile.inventory.find(it => it.base === base);
          const tile =
            item &&
            document.querySelector(`#inventory [data-item="${item.id}"] svg[data-art]`)?.getAttribute('data-art');
          if (tile) tiles.add(tile);
        }
        lines.push(`  painted bow tiles: ${tiles.size} of ${bases.length}`);
        if (!bases.length || tiles.size !== bases.length) problems.push('stores: missing or repeated bow art');
      }
    }
    const panel = boxOf(element('.menu-right'));
    const drawn = [...gridProblems('inventory', panel), ...gridProblems('stash', panel)];
    const carried = boxOf(element('#inventory')), chest = boxOf(element('#stash'));
    if (carried.bottom > chest.top + SLACK && chest.bottom > carried.top + SLACK) {
      drawn.push('the inventory\'s grid and the stash\'s are drawn over each other');
    }
    problems.push(...drawn.map((problem) => `stores: ${problem}${canary ? ` (${PLANT.name})` : ''}`));
    lines.push(`  stores: the inventory ${carried.height.toFixed(0)} px tall, the stash ${chest.height.toFixed(0)}, `
      + `in a panel of ${panel.height.toFixed(0)}`);
    await unplant?.();
    unplant = null;
    if (!canary && document.getElementById('store-smaller')) {
      const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
      await lab.reduceMotion(false);
      try { await zoom(lab, lines, problems); }
      finally { await lab.reduceMotion(reduced); }
    }
    // Shift-right-click moves the same item across and back.
    const p = G.profile;
    const transferred = p.inventory[0];
    await rightClick(lab, transferred, true);
    const there = [p.inventory.length, p.stash.length];
    await rightClick(lab, transferred, true);
    const back = [p.inventory.length, p.stash.length];
    const carriedAtFirst = RUN.stores.inventory;
    const keptAtFirst = RUN.stores.stash - 1;
    lines.push(`  stores: Shift-right-clicked across ${there.join('/')}, and back ${back.join('/')}`);
    if (there[0] !== carriedAtFirst - 1 || there[1] !== keptAtFirst + 1) {
      problems.push(
        `stores: Shift-right-click at the chest didn't move an item to the stash (${there.join('/')} after, ` +
          `${carriedAtFirst}/${keptAtFirst} before)`
      );
    }
    if (back[0] !== carriedAtFirst || back[1] !== keptAtFirst) {
      problems.push(`stores: Shift-right-click didn't move it back (${back.join('/')})`);
    }
    await swapsAtCapacity(lab, problems);
    lines.push('  stores: right-click equipment swaps from full inventory and full stash, including locks and reload');
    // by I alone: the inventory, no stash
    await showPanels(lab, 'inventory');
    await lab.step(3);
    if (seenOf(element('#stash'))) problems.push('stores: the stash shows by I, away from the chest');
    if (!seenOf(element('#inventory'))) problems.push('stores: the inventory doesn\'t show by I');
    await showPanels(lab, 'chest');
    await lab.step(3);
    return { lines, problems };
  },
  canary: caught(PLANT),
};
export default STATE;
