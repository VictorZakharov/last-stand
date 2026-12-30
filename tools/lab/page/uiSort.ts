// tools/lab ui `storesSort`, `storesSortTouch` and `storesFilter`: the inventory's sort button (`src/ui/storeSort.ts`;
// from the owner: "sort should resort only inventory if only inventory is open, or combined with stash if both are
// open", then "make it configurable, sort by rarity or item power"). Both stores are part full, their items of every
// rarity out of order and with empty cells among them. Pressed by I alone the button must sort the inventory and leave
// the stash as it stood; at the chest it must sort both as one list, the best in the inventory, each store holding as
// many as it did; pressed again it must move nothing; the other order picked in the cog's panel must sort at once and
// be kept; and a move after it must leave every other item in its cell. Each grid is read as drawn. The title's row is
// read too, at its longest count: every button within the panel, none over another (the row has a few px to spare at
// the chest's five columns). While the items travel the stash's title must stand still, at an even split and with the
// inventory at its least. The canary turns the press off (`STORE_SORT.on`).
import { readCookie } from '../../../src/core/cookies';
import { RUN } from '../../../src/data/balance';
import { RARITIES, SLOTS } from '../../../src/data/items';
import { itemPower, makeItem, rarityIndex } from '../../../src/loot/items';
import { loadProfile, moveItem, saveProfile } from '../../../src/loot/profile';
import { G } from '../../../src/state';
import { renderMenu } from '../../../src/ui/menus';
import { readStashFilterAgain } from '../../../src/ui/stashFilter';
import { inventoryShare, setInventoryShare } from '../../../src/ui/storeSplit';
import { hideTooltip } from '../../../src/ui/tooltip';
import { boxOf, middleOf, seenOf, type Lab, type Pictured } from './lab';
import { panelsBack, showPanels } from './lobbyPanels';
import { gridOf, gridsNow, type Grid, type StoreName } from './storeDrag';
import type { Found } from './uiKit';
import type { Item, Profile } from '../../../src/types';

/** the canary's plant, named in the problem it must cause */
export const SORT_PLANT = { name: 'lab-canary-no-sort', what: 'the sort button\'s press turned off' };
/** how many items each store holds, fewer than its cells */
const HELD = { inventory: 23, stash: 31 };
/** each store's cells left empty: every one whose place is a multiple of this */
const HOLE_EVERY = 6;
/** the inventory's count at its longest, its title at its widest */
const LONGEST_COUNT = '(40/40)';
/** how far a drawn box may stand past another's edge (css px): a rounding of the zoomed panel */
const SLACK = 1.5;
/** frames run after a press, for the page and the kit to follow it */
const FOLLOW_FRAMES = 3;
/** frames the cells take to glide to their places, and a few more (0.24 s: `storeZoom.ts`) */
const GLIDE_FRAMES = 20;
/** the inventory's share asked for to leave it its least, a row */
const LEAST_SHARE = 0.02;
/** how far from both its ends a cell is on its way (css px) */
const ON_ITS_WAY = 3;
/** the least height a finger is given for an order in the cog's panel (css px) */
const FINGER = 35;
/** where a finger taps the world to put the page in touch mode, as shares of the window (clear of the panels) */
const TAP_AT = { x: 0.62, y: 0.15 };
/** the stats the filter's picture is set to */
const FILTERED = ['life', 'armor'];
/** a row of chips this wide has room for them all (css px) */
const ROOM_FOR_ALL = 200;

type Order = 'rarity' | 'power';
type Grids = Record<StoreName, Grid>;
const rarer = (one: Item, other: Item): number => rarityIndex(other.rarity) - rarityIndex(one.rarity);
const stronger = (one: Item, other: Item): number => itemPower(other) - itemPower(one);
/** each order as the owner has it, a tie settled by the other (written here, not the game's own) */
const ORDERS = {
  rarity: (one: Item, other: Item): number => rarer(one, other) || stronger(one, other),
  power: (one: Item, other: Item): number => stronger(one, other) || rarer(one, other),
};

/** the page's part that has the sort button and its switch, where the commit has them (an A/B's other may not) */
const SORT = Object.values(import.meta.glob<{ STORE_SORT: { on: boolean } }>('../../../src/ui/storeSort.ts',
  { eager: true }))[0];

/** what keeps the stash's title still as a sort's items travel: a commit before it has none */
const GLIDE = Object.values(import.meta.glob<{ STORE_GLIDE?: { held: boolean } }>('../../../src/ui/storeZoom.ts',
  { eager: true }))[0].STORE_GLIDE;
/** The grids' heights held as a sort's items travel, or let go (the film's canary). */
export function heightsHeld(on: boolean): void {
  if (GLIDE) GLIDE.held = on;
}

/** the hero's own stores, kept while the state's are shown */
let kept: Pick<Profile, 'inventory' | 'stash' | 'cells'> | null = null;
/** whether the lobby's rail was turned to the gear (a short screen shows one panel at a time) */
let railTurned = false;

const element = (selector: string): HTMLElement => {
  const found = document.querySelector<HTMLElement>(selector);
  if (!found) throw new Error(`lab: ui: sort: no ${selector}`);
  return found;
};

/** `count` items, every slot and rarity among them in turn, ids marked as the state's. */
function stocked(count: number, tag: string): Item[] {
  return Array.from({ length: count }, (_, index) => ({
    ...makeItem({
      slot: SLOTS[index % SLOTS.length],
      rarity: RARITIES[(index * 3) % RARITIES.length].id,
      ilvl: 1 + (index * 7) % 30,
      cls: G.player.cls,
    }),
    id: `lab-${tag}-${index}`,
  }));
}

/** `items` over a grid of `size` cells, one cell in `HOLE_EVERY` left empty. */
function withHoles(items: Item[], size: number): Grid {
  const cells: Grid = Array(size).fill(null);
  let next = 0;
  for (let at = 0; at < size && next < items.length; at++) {
    if (at % HOLE_EVERY !== HOLE_EVERY - 1) cells[at] = items[next++].id;
  }
  return cells;
}

/** The state's items put in both stores, out of order and with holes among them. */
function unsort(): void {
  const profile = G.profile;
  profile.inventory = stocked(HELD.inventory, 'carried');
  profile.stash = stocked(HELD.stash, 'kept');
  profile.cells = {
    inventory: withHoles(profile.inventory, RUN.stores.inventory),
    stash: withHoles(profile.stash, RUN.stores.stash),
  };
  saveProfile(profile);
  renderMenu();
}

/** The panels shown as `open`, the lobby's rail turned to the gear where a short screen shows one at a time. */
async function shown(lab: Lab, open: 'inventory' | 'chest', touch: boolean): Promise<void> {
  await showPanels(lab, open);
  const gearTab = document.querySelector<HTMLElement>('#lobby-rail [data-lt="gear"]');
  if (gearTab && !seenOf(element('#inventory'))) {
    railTurned = true;
    if (touch) await lab.tap(middleOf(gearTab));
    else await lab.clickOn(gearTab);
  }
  await lab.step(FOLLOW_FRAMES);
}

/** The state's stores shown at the chest, a finger's tap first where `touch` (touch mode). */
export async function openSort(lab: Lab, touch = false): Promise<void> {
  const { inventory, stash, cells } = G.profile;
  kept = { inventory, stash, cells };
  unsort();
  if (touch) {
    await lab.tap({ x: innerWidth * TAP_AT.x, y: innerHeight * TAP_AT.y });
    await lab.step(FOLLOW_FRAMES);
    if (!document.body.classList.contains('touch')) throw new Error('lab: ui: the tap left the page out of touch mode');
    // (a tap on the ground walks him there, out of the chest's reach)
    G.player.walkTo = null;
  }
  await shown(lab, 'chest', touch);
}

/** The hero's own stores and the default order back, the panels as they were, the mouse moved (out of touch mode). */
export async function closeSort(lab: Lab): Promise<void> {
  if (SORT) SORT.STORE_SORT.on = true;
  document.querySelector<HTMLElement>('#stash-filter .sf-clear')?.click();
  document.querySelector<HTMLElement>('#stash-filter [data-order="rarity"]')?.click();
  hideTooltip();
  if (kept) {
    Object.assign(G.profile, kept);
    saveProfile(G.profile);
  }
  kept = null;
  renderMenu();
  if (railTurned) document.querySelector<HTMLElement>('#lobby-rail [data-lt="hero"]')?.click();
  railTurned = false;
  panelsBack();
  await lab.mouseTo({ x: innerWidth / 2, y: innerHeight / 2 });
  await lab.mouseTo({ x: innerWidth / 2 + 1, y: innerHeight / 2 });
  await lab.step(GLIDE_FRAMES);
}

/** The items of `ids`, in turn. */
function itemsOf(ids: (string | null)[]): Item[] {
  const all = new Map([...G.profile.inventory, ...G.profile.stash].map((item) => [item.id, item]));
  return ids.filter((id) => id !== null).map((id) => all.get(id)!);
}

/** What keeps `ids` from standing in `order` from their first cell on, or nothing. */
function outOfOrder(ids: Grid, order: Order): string | null {
  const held = ids.filter((id) => id !== null).length;
  if (ids.slice(0, held).includes(null)) return 'an empty cell among its items';
  const items = itemsOf(ids);
  const wrong = items.findIndex((item, at) => at > 0 && ORDERS[order](items[at - 1], item) > 0);
  if (wrong < 0) return null;
  return `its item ${wrong + 1} (${items[wrong].rarity}) better than the one before it (${items[wrong - 1].rarity})`;
}

const same = (one: Grid, other: Grid): boolean => one.every((id, at) => id === other[at]);
const heldIn = (grid: Grid): number => grid.filter((id) => id !== null).length;

/** Both grids after a sort at the chest by `order`: one list from the inventory's first cell on into the stash. */
function togetherProblems(after: Grids, order: Order): string[] {
  const problems: string[] = [];
  for (const store of ['inventory', 'stash'] as const) {
    const wrong = outOfOrder(after[store], order);
    if (wrong) problems.push(`sorted by ${order} at the chest, the ${store} has ${wrong}`);
    if (heldIn(after[store]) !== HELD[store]) {
      problems.push(`sorted at the chest, the ${store} holds ${heldIn(after[store])}, ${HELD[store]} before`);
    }
  }
  const [last] = itemsOf(after.inventory).slice(-1);
  const [first] = itemsOf(after.stash);
  if (ORDERS[order](last, first) > 0) {
    problems.push(`sorted by ${order} at the chest, the stash's best (${first.rarity}) beats the inventory's last `
      + `(${last.rarity})`);
  }
  return problems;
}

/** The title's row at its longest count: each part within the row, none over the next, its buttons one size. */
async function titleProblems(lab: Lab, lines: string[]): Promise<string[]> {
  const count = element('#inventory-count');
  const said = count.textContent;
  count.textContent = LONGEST_COUNT;
  await lab.step(FOLLOW_FRAMES);
  const row = element('.stash-head');
  const parts = [...row.children].filter((part) => part.id !== 'stash-filter' && boxOf(part).width > 0);
  const boxes = parts.map((part) => boxOf(part));
  const buttons = boxes.filter((_box, at) => parts[at].tagName === 'BUTTON');
  const edge = boxOf(row).right;
  count.textContent = said;
  await lab.step(FOLLOW_FRAMES);
  const problems: string[] = [];
  const last = boxes[boxes.length - 1];
  if (last.right > edge + SLACK) {
    problems.push(`the title's row runs ${(last.right - edge).toFixed(1)} px past its end`);
  }
  boxes.forEach((box, at) => {
    const before = boxes[at - 1];
    if (before && box.left < before.right - SLACK) problems.push(`#${parts[at].id} lies over what stands before it`);
  });
  const [model] = buttons;
  const uneven = buttons.some((box) => Math.abs(box.y - model.y) > 0.5 || Math.abs(box.width - model.width) > 0.5
    || Math.abs(box.width - box.height) > 0.5);
  if (uneven) problems.push('the title\'s buttons aren\'t one size on one line');
  const spare = buttons[0].left - boxes[0].right;
  lines.push(`  sort: the title's ${buttons.length} buttons ${model.width.toFixed(1)} px, ${spare.toFixed(1)} px `
    + `after its longest count, ${(edge - last.right).toFixed(1)} px before the row's end`);
  return problems;
}

/** A sort's items on their way: how many frames found one so, and how far the stash's title strayed meanwhile from
 *  where it stands (css px). */
interface Travel { moving: number; strayed: number }

/** Where the stash's title stands (its top, css px). */
export const stashTitleTop = (): number => boxOf(element('#menu .vault-head')).top;

/** Whether a tooltip shows. */
function tooltipShown(): boolean {
  const card = document.querySelector('#tooltip:not(.hidden)');
  return !!card && seenOf(card);
}

/** The sort button pressed, by the mouse or a finger, and the cells watched to their places. */
async function pressed(lab: Lab, button: HTMLElement, touch: boolean): Promise<Travel> {
  const at = (): DOMRect[] => [...document.querySelectorAll('#inventory .sitem[data-item]')].map((cell) => boxOf(cell));
  const drawn = (): Map<string, DOMRect> => {
    const cells = [...document.querySelectorAll<HTMLElement>('#inventory .sitem[data-item]')];
    const boxes = at();
    return new Map(cells.map((cell, index) => [cell.dataset.item!, boxes[index]]));
  };
  if (touch) await lab.tap(middleOf(button));
  else await lab.clickOn(button);
  const frames: Map<string, DOMRect>[] = [];
  const titles: number[] = [];
  for (let frame = 0; frame < GLIDE_FRAMES; frame++) {
    await lab.step(1);
    frames.push(drawn());
    titles.push(stashTitleTop());
  }
  const end = frames[frames.length - 1];
  const moving = (boxes: Map<string, DOMRect>): boolean => [...boxes].some(([id, box]) => {
    const rest = end.get(id);
    return !!rest && Math.hypot(box.x - rest.x, box.y - rest.y) > ON_ITS_WAY;
  });
  const rest = titles[titles.length - 1];
  const strayed = Math.max(...titles.map((top) => Math.abs(top - rest)));
  return { moving: frames.filter(moving).length, strayed };
}

/** The other order picked in the cog's panel, by the mouse or a finger: what's wrong with its row there. */
async function pickOrder(lab: Lab, order: Order, touch: boolean): Promise<string[]> {
  const problems: string[] = [];
  const press = (target: HTMLElement): Promise<void> => (touch ? lab.tap(middleOf(target)) : lab.clickOn(target));
  await press(element('#stash-filter-btn'));
  await lab.step(FOLLOW_FRAMES);
  const option = element(`#stash-filter [data-order="${order}"]`);
  const box = boxOf(option);
  if (!seenOf(option)) problems.push('the cog\'s panel shows no orders');
  if (box.left < 0 || box.top < 0 || box.right > innerWidth || box.bottom > innerHeight) {
    problems.push('the cog\'s orders lie off the screen');
  }
  const panel = boxOf(element('#stash-filter'));
  if (panel.left < 0 || panel.top < 0 || panel.right > innerWidth || panel.bottom > innerHeight) {
    problems.push(`the cog's panel runs off the screen (its top at ${panel.top.toFixed(0)} px, its foot at `
      + `${panel.bottom.toFixed(0)} of ${innerHeight})`);
  }
  if (touch && box.height < FINGER) problems.push(`the cog's orders are ${box.height.toFixed(0)} px tall for a finger`);
  await press(option);
  await lab.step(GLIDE_FRAMES);
  if (!element('#stash-filter').classList.contains('hidden')) {
    problems.push('the cog\'s panel stays open over the grid');
  }
  return problems;
}

/** By I alone: the inventory sorted, the stash as it stood, kept over a reload. */
async function aloneProblems(lab: Lab, lines: string[], touch: boolean): Promise<string[]> {
  const problems: string[] = [];
  unsort();
  await shown(lab, 'inventory', touch);
  const before = await gridsNow(lab);
  const { moving: gliding } = await pressed(lab, element('#store-sort'), touch);
  const after = { inventory: gridOf('inventory'), stash: gridOf('stash') };
  if (tooltipShown()) problems.push('the button\'s tooltip lies over what the press sorted');
  const wrong = outOfOrder(after.inventory, 'rarity');
  if (wrong) problems.push(`sorted by rarity by I alone, the inventory has ${wrong}`);
  if (!same(before.stash, after.stash)) problems.push('sorted by I alone, the stash moved');
  if (heldIn(after.inventory) !== HELD.inventory) {
    problems.push('sorted by I alone, the inventory lost or gained items');
  }
  if (gliding < FOLLOW_FRAMES) problems.push('the items jumped to their cells');
  const saved = loadProfile(G.profile.classId);
  if (!same(saved.inventory.map((item) => item.id), after.inventory.filter((id) => id !== null))) {
    problems.push('the sort did not survive a reload');
  }
  lines.push(`  sort: by I alone, ${heldIn(after.inventory)} items sorted over ${gliding} frames, `
    + 'the stash as it stood');
  return problems;
}

/** At the chest: both as one list, a second press moving nothing, the other order picked, a move leaving the rest. */
async function chestProblems(lab: Lab, lines: string[], touch: boolean): Promise<string[]> {
  const problems: string[] = [];
  unsort();
  await shown(lab, 'chest', touch);
  const { strayed: titleMoved } = await pressed(lab, element('#store-sort'), touch);
  if (titleMoved > SLACK) problems.push(`the stash's title moved ${titleMoved.toFixed(0)} px as the items travelled`);
  const once = await gridsNow(lab);
  problems.push(...togetherProblems(once, 'rarity'));
  await pressed(lab, element('#store-sort'), touch);
  const twice = await gridsNow(lab);
  if (!same(once.inventory, twice.inventory) || !same(once.stash, twice.stash)) {
    problems.push('a second press moved items already sorted');
  }
  problems.push(...await pickOrder(lab, 'power', touch));
  const byPowerNow = await gridsNow(lab);
  problems.push(...togetherProblems(byPowerNow, 'power'));
  const keptOrder = readCookie('last-stand-store-sort');
  if (keptOrder !== 'power') problems.push(`the order picked isn't kept (${keptOrder})`);
  const label = element('#store-sort').getAttribute('aria-label');
  if (!label?.includes('power')) problems.push(`the button says "${label}" with item power picked`);
  const moved = byPowerNow.inventory[2]!;
  moveItem(G.profile, moved, 'stash');
  const later = await gridsNow(lab);
  const strayed = byPowerNow.inventory.filter((id, at) => id !== moved && id !== later.inventory[at]).length
    + byPowerNow.stash.filter((id, at) => id !== null && id !== later.stash[at]).length;
  if (strayed) problems.push(`a move after the sort moved ${strayed} other items`);
  lines.push(`  sort: at the chest, both as one list by rarity then by item power, ${heldIn(later.inventory)}/`
    + `${heldIn(later.stash)} after a move`);
  return problems;
}

/** The inventory dragged down to its least, a row, and sorted: how far the stash's title strayed, a problem if any. */
async function leastProblems(lab: Lab, lines: string[], touch: boolean): Promise<string[]> {
  const share = inventoryShare();
  setInventoryShare(LEAST_SHARE);
  unsort();
  await lab.step(FOLLOW_FRAMES);
  const { strayed } = await pressed(lab, element('#store-sort'), touch);
  setInventoryShare(share);
  await lab.step(FOLLOW_FRAMES);
  lines.push(`  sort: the stash's title strayed ${strayed.toFixed(1)} px with the inventory at a row`);
  return strayed > SLACK ? [`with the inventory at a row the stash's title moved ${strayed.toFixed(0)} px`] : [];
}

/** The whole check, by the mouse or by a finger. */
export async function sortCheck(canary: boolean, lab: Lab, touch = false): Promise<Found> {
  if (!SORT) return { lines: ['  sort: no sort button on this commit'], problems: [] };
  SORT.STORE_SORT.on = !canary;
  const lines: string[] = [];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  await lab.reduceMotion(false);
  try {
    const problems = await titleProblems(lab, lines);
    problems.push(...await aloneProblems(lab, lines, touch));
    problems.push(...await chestProblems(lab, lines, touch));
    problems.push(...await leastProblems(lab, lines, touch));
    if (touch && tooltipShown()) problems.push('a finger\'s press left the button\'s tooltip up');
    return { lines, problems: problems.map((said) => `sort: ${said}${canary ? ` (${SORT_PLANT.name})` : ''}`) };
  } finally {
    await lab.reduceMotion(reduced);
  }
}

/** The panels before a press, after it by each order, and the cog's panel open, as the player sees each. */
export async function sortPictures(lab: Lab, touch = false): Promise<Pictured[]> {
  if (!SORT) return unsortedPictures(lab, touch);
  const pictures: Pictured[] = [];
  const press = async (selector: string): Promise<void> => {
    if (touch) await lab.tap(middleOf(element(selector)));
    else await lab.clickOn(element(selector));
    await lab.step(GLIDE_FRAMES);
  };
  // (the check before it leaves the other order picked and an item moved)
  await press('#stash-filter-btn');
  await press('#stash-filter [data-order="rarity"]');
  unsort();
  await lab.step(FOLLOW_FRAMES);
  pictures.push(await lab.screen('the chest, before'));
  if (!touch) {
    await lab.mouseTo(middleOf(element('#store-sort')));
    await lab.step(FOLLOW_FRAMES);
    pictures.push(await lab.screen('the button\'s tooltip'));
  }
  await press('#store-sort');
  pictures.push(await lab.screen('the chest sorted by rarity'));
  await press('#stash-filter-btn');
  pictures.push(await lab.screen('the cog\'s panel, its orders first'));
  await press('#stash-filter [data-order="power"]');
  pictures.push(await lab.screen('the chest sorted by item power'));
  await press('#stash-filter-btn');
  await press('#stash-filter [data-order="rarity"]');
  unsort();
  await shown(lab, 'inventory', touch);
  pictures.push(await lab.screen('the inventory alone, before'));
  await press('#store-sort');
  pictures.push(await lab.screen('the inventory alone, sorted by rarity'));
  await shown(lab, 'chest', touch);
  unsort();
  await lab.step(FOLLOW_FRAMES);
  return pictures;
}

/** The same items on a commit with no sort button (an A/B's other side): the stores and the cog's panel as there. */
async function unsortedPictures(lab: Lab, touch: boolean): Promise<Pictured[]> {
  const cog = async (): Promise<void> => {
    if (touch) await lab.tap(middleOf(element('#stash-filter-btn')));
    else await lab.clickOn(element('#stash-filter-btn'));
    await lab.step(GLIDE_FRAMES);
  };
  const pictures = [await lab.screen('the chest, before')];
  await cog();
  pictures.push(await lab.screen('the cog\'s panel, its orders first'));
  await cog();
  await shown(lab, 'inventory', touch);
  pictures.push(await lab.screen('the inventory alone, before'));
  await shown(lab, 'chest', touch);
  return pictures;
}

/** The filter set to two stats, both stores full so the title's count is at its longest. */
export async function openFilter(lab: Lab): Promise<void> {
  await openSort(lab);
  G.profile.inventory = stocked(RUN.stores.inventory, 'carried');
  G.profile.cells = undefined;
  renderMenu();
  await lab.clickOn(element('#stash-filter-btn'));
  for (const stat of FILTERED) await lab.clickOn(element(`#stash-filter [data-stat="${stat}"]`));
  await lab.clickOn(element('#stash-filter-btn'));
  await lab.mouseTo({ x: innerWidth / 3, y: innerHeight / 2 });
  await lab.step(GLIDE_FRAMES);
}

/** The title's row with a filter set, and a press under it: what matches first, in the order pressed. */
export async function filterCheck(canary: boolean, lab: Lab): Promise<Found> {
  const lines: string[] = [];
  const problems = await titleProblems(lab, lines);
  const chips = [...document.querySelectorAll<HTMLElement>('#stash-chips .sf-chip')].map((chip) => boxOf(chip));
  const room = boxOf(element('#stash-chips'));
  lines.push(`  sort: ${chips.length} chips in ${room.width.toFixed(0)} px: `
    + chips.map((box) => box.width.toFixed(0)).join(', '));
  if (room.width > ROOM_FOR_ALL && chips.length !== FILTERED.length) {
    problems.push(`${chips.length} of the filter's ${FILTERED.length} chips in a row of ${room.width.toFixed(0)} px`);
  }
  if (chips.some((box) => box.right > room.right + SLACK)) {
    problems.push('a filter\'s chip is cut by the title\'s buttons');
  }
  const badge = document.querySelector('.sf-count');
  if (badge && (!seenOf(badge) || badge.textContent !== String(FILTERED.length))) {
    problems.push(`the cog doesn't say how many stats are set ("${badge.textContent}")`);
  }
  if (SORT) {
    SORT.STORE_SORT.on = !canary;
    await lab.clickOn(element('#store-sort'));
    await lab.step(GLIDE_FRAMES);
    const cells = [...document.querySelectorAll<HTMLElement>('#inventory .sitem[data-item]')];
    const ids = cells.map((cell) => cell.dataset.item!);
    const has = (item: Item, stat: string): boolean => (item.stats as Record<string, number>)[stat] > 0;
    const matches = itemsOf(ids).map((item) => FILTERED.some((stat) => has(item, stat)));
    const count = matches.filter(Boolean).length;
    if (matches.slice(0, count).includes(false)) problems.push('pressed under a filter, a match stands after the rest');
    const wrong = outOfOrder(ids.slice(0, count), 'rarity') ?? outOfOrder(ids.slice(count), 'rarity');
    if (wrong) problems.push(`pressed under a filter, the inventory has ${wrong}`);
    lines.push(`  sort: pressed under the filter, ${count} matches first, each part by rarity`);
    // (as a reload reads it: put back by the stat, the grid looked as if it had sorted itself)
    readStashFilterAgain();
    renderMenu(false);
    await lab.step(GLIDE_FRAMES);
    const again = [...document.querySelectorAll<HTMLElement>('#inventory .sitem[data-item]')];
    const moved = again.filter((cell, at) => cell.dataset.item !== ids[at]).length;
    if (moved) problems.push(`the filter read again as a reload reads it moved ${moved} items`);
    lines.push(`  sort: the filter read again, ${moved} items moved`);
  }
  return { lines, problems: problems.map((said) => `sort: ${said}${canary ? ` (${SORT_PLANT.name})` : ''}`) };
}
