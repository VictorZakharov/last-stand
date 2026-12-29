// Stash filter: the stats the player is hunting for (cog button on the stash title).
// Items with none of them are greyed out but stay usable, and sort last. Kept in localStorage, per
// class and save slot.
import { G } from '../state';
import { STATS, STAT_INCLUDES } from '../data/items';
import { CLASS_IDS } from '../data/classes/index';
import { ITEM_ORDERS, isSortBy, rarityIndex, itemPower, type SortBy } from '../loot/items';
import { saveKey, saveSlot } from '../loot/saveSlots';
import { cloudTouched } from '../loot/cloud';
import { ATTRIBUTE_GROUPS } from './attributes';
import { sfx } from '../core/audio';
import { SHORT_OR_UPRIGHT } from './controlsSheet';
import { onAfterAtlas } from './kit/panel';
import { drawnAt } from './kit/press';
import { uiScales } from './scale';
import type { Item, StatKey } from '../types';

const KEY = (classId: string, slot?: number) => saveKey(`last-stand.stash-filter.${classId}.v1`, slot);
/** the filter from before classes had their own: the mage's (in slot 1) */
const LEGACY = 'last-stand.stash-filter.v1';
const LABEL = Object.fromEntries(ATTRIBUTE_GROUPS.flatMap(([, defs]) => defs.flatMap((d) => (d.stat ? [[d.stat, d.label]] : [])))) as Record<StatKey, string>;

/** the stats each general stat also counts toward (All damage: Arcane and Elemental damage) */
const FEEDS = new Map<StatKey, StatKey[]>();
for (const [k, gs] of Object.entries(STAT_INCLUDES) as [StatKey, StatKey[]][]) for (const g of gs) FEEDS.set(g, [...(FEEDS.get(g) ?? []), k]);

let active: StatKey[] = [];
/** the storage key of the filter loaded (the class's, in the save slot in use) */
let loadedFor = '';
let onChange: () => void = () => {};
/** the order the sort button was pressed in since the filter last changed: its matches stand by it, still first (none:
 *  by the filter's own order; left so, a press under a filter showed nothing). Kept with the filter, or a reload put
 *  the grid back by the stat, as if it had sorted itself */
let pressedOrder: SortBy | null = null;
/** what the order is kept under, one more entry of the filter's list, which an older build passes over */
const PRESSED = 'sorted-by-';

/** The sort button pressed: a filter set stands in that order too, until it changes. */
export function filterFollows(by: SortBy): void {
  sync();
  if (!active.length || pressedOrder === by) return;
  pressedOrder = by;
  save();
}

/** A filter's saved list, parsed: its stats, and the order pressed under it. */
function load(key: string): { stats: StatKey[]; pressed: SortBy | null } {
  try {
    let raw = localStorage.getItem(key);
    if (raw === null && key === KEY('mage', 1)) raw = localStorage.getItem(LEGACY);
    const v: unknown = JSON.parse(raw ?? '[]');
    const entries = Array.isArray(v) ? v.filter((k): k is string => typeof k === 'string') : [];
    const pressed = entries.find((k) => k.startsWith(PRESSED))?.slice(PRESSED.length);
    return { stats: entries.filter((k): k is StatKey => k in STATS), pressed: isSortBy(pressed) ? pressed : null };
  } catch { return { stats: [], pressed: null }; }
}

function save(): void {
  try {
    localStorage.setItem(loadedFor, JSON.stringify(pressedOrder ? [...active, PRESSED + pressedOrder] : active));
    if (loadedFor === KEY('mage', 1)) localStorage.removeItem(LEGACY);
  } catch { /* ignore */ }
  if (saveSlot() === 1) cloudTouched();
}

/** A filter saved under the game (its hero come down from the cloud, or saved by another tab): read at the next use. */
export const readStashFilterAgain = (): void => { loadedFor = ''; };

/** Erase a save slot's filters (every class). */
export function eraseStashFilters(slot: number): void {
  try {
    for (const id of CLASS_IDS) localStorage.removeItem(KEY(id, slot));
    if (slot === 1) localStorage.removeItem(LEGACY);
  } catch { /* storage unavailable */ }
  readStashFilterAgain();
}

/** The item's value for a filtered stat, counting the general stats that feed it. */
const valueFor = (it: Item, k: StatKey): number =>
  (it.stats[k] ?? 0) + (STAT_INCLUDES[k] ?? []).reduce((s, g) => s + (it.stats[g] ?? 0), 0);

/** The current class's filter (switching class or save slot in the lobby swaps it). */
function sync(): void {
  const key = KEY(G.player.cls.id);
  if (key === loadedFor) return;
  loadedFor = key;
  ({ stats: active, pressed: pressedOrder } = load(key));
}

/** True when there is no filter or the item has one of the chosen stats. */
export const matchesFilter = (it: Item): boolean => (sync(), !active.length) || active.some((k) => valueFor(it, k) > 0);

/** Whether a filter is set: the grids then draw its matches first (`sortStash`), else each item in its cell. */
export const filterSet = (): boolean => (sync(), active.length > 0);

/** Stash order while a filter is set: matches first (by the stat with one filter, by power with several, or as the
 *  sort button was pressed since), then the rest; best first otherwise (the sort is stable, so ties keep that order). */
export function sortStash(items: Item[]): Item[] {
  sync();
  if (active.length && pressedOrder) {
    const pressed = items.slice().sort(ITEM_ORDERS[pressedOrder]);
    return [...pressed.filter(matchesFilter), ...pressed.filter((it) => !matchesFilter(it))];
  }
  const powers = new Map<Item, number>();
  const rarities = new Map<Item, number>();
  for (const it of items) {
    powers.set(it, itemPower(it));
    rarities.set(it, rarityIndex(it.rarity));
  }
  const sorted = items.slice().sort((a, b) => (rarities.get(b)! - rarities.get(a)!) || (powers.get(b)! - powers.get(a)!));
  if (!active.length) return sorted;
  const score = active.length === 1 ? (it: Item) => valueFor(it, active[0]) : (it: Item) => powers.get(it)!;
  const hits = sorted.filter(matchesFilter).sort((a, b) => score(b) - score(a));
  return hits.concat(sorted.filter((it) => !matchesFilter(it)));
}

function set(next: StatKey[]): void {
  active = next;
  pressedOrder = null;
  save();
  sfx.click();
  onChange();
}

const toggle = (k: StatKey) => set(active.includes(k) ? active.filter((a) => a !== k) : [...active, k]);

export function openStashFilter(open: boolean): void {
  const panel = document.getElementById('stash-filter')!;
  panel.classList.toggle('hidden', !open);
  if (open) renderOptions(panel);
  document.getElementById('stash-filter-btn')!.setAttribute('aria-expanded', String(open));
}

export function initStashFilter(changed: () => void): void {
  onChange = changed;
  const row = document.getElementById('stash-chips')!;
  onAfterAtlas(() => followRoom(row));
  const panel = document.getElementById('stash-filter')!;
  const btn = document.getElementById('stash-filter-btn')!;
  btn.onclick = () => { sfx.click(); openStashFilter(panel.classList.contains('hidden')); };
  // a click anywhere else closes the panel
  document.addEventListener('pointerdown', (e) => {
    if (!panel.classList.contains('hidden') && !panel.contains(e.target as Node) && !btn.contains(e.target as Node)) openStashFilter(false);
  });
  panel.innerHTML = `<div class="sf-top"><span>Show items with</span><button class="link sf-clear">Clear</button></div>`
    + ATTRIBUTE_GROUPS.map(([grp, defs]) => `<div class="sf-grp">${grp}</div><div class="sf-opts">`
      + defs.map((d) => (d.stat ? `<button class="sf-opt" data-stat="${d.stat}" aria-pressed="false">${d.label}</button>` : '')).join('') + '</div>').join('')
    + `<div class="sf-note">Other items are greyed out. Matches go by the stat picked (several: item power) until you press Sort.</div>`;
  panel.querySelector<HTMLElement>('.sf-clear')!.onclick = () => set([]);
  panel.querySelectorAll<HTMLElement>('.sf-opt').forEach((b) => { b.onclick = () => toggle(b.dataset.stat as StatKey); });
}

/** Chips for the chosen stats (click to remove) and the panel's pressed states. Past as many as
 *  fit the stash's title line (up to MAX_CHIPS) the rest fold into a "+N" chip that opens the panel:
 *  more rows of chips would push the stash down. */
const MAX_CHIPS = 3;
/** a chip's room (px of the reference layout) */
const CHIP_ROOM = 90;

/** how many chips the title has room for, as last drawn */
let fit = 0;

/** The chips counted again where the title's room for them changed (asked each frame a filter is set): none at five
 *  columns, where its words and buttons fill the row (the count on the cog says the filter is on), else by the row as
 *  the engine draws it, which it hasn't yet as the bag first opens on a filter kept from the last visit. The page's own
 *  row is no guide: out of sight it isn't laid out (`content-visibility`), so its width read as none and one chip
 *  showed whatever the room. */
function followRoom(chips: HTMLElement): void {
  if (!active.length) return;
  let fits = 0;
  if (SHORT_OR_UPRIGHT()) {
    const row = drawnAt(chips);
    if (!row) return;
    fits = Math.min(MAX_CHIPS, Math.max(1, Math.floor(row.w / uiScales.ui / CHIP_ROOM)));
  }
  if (fits === fit) return;
  fit = fits;
  renderStashFilter();
}

/** the cog's words with no filter set */
const COG_SAYS = 'Filter by stat, or choose the sort order';

/** what the filter chips and panel were last rendered for: skipped on gear swaps when nothing changed */
let renderedFilterKey = '';

export function renderStashFilter(): void {
  sync();
  const chips = document.getElementById('stash-chips')!;
  const key = `${G.player.cls.id}|${active.join(',')}|${fit}`;
  if (key === renderedFilterKey) return;
  renderedFilterKey = key;
  chips.innerHTML = '';
  const shown = active.length > fit ? active.slice(0, Math.max(0, fit - 1)) : active;
  for (const k of shown) {
    const c = document.createElement('button');
    c.className = 'sf-chip';
    c.title = `Stop filtering by ${LABEL[k]}`;
    c.innerHTML = `<span class="l">${LABEL[k]}</span><span class="x" aria-hidden="true">×</span>`;
    c.onclick = () => toggle(k);
    chips.appendChild(c);
  }
  if (fit && shown.length < active.length) {
    const more = document.createElement('button');
    more.className = 'sf-chip more';
    more.title = active.slice(shown.length).map((k) => LABEL[k]).join(', ');
    more.textContent = `+${active.length - shown.length}`;
    more.onclick = () => { sfx.click(); openStashFilter(true); };
    chips.appendChild(more);
  }
  const cog = document.getElementById('stash-filter-btn')!;
  cog.classList.toggle('on', active.length > 0);
  cog.title = active.length ? `Showing items with: ${active.map((k) => LABEL[k]).join(', ')}` : COG_SAYS;
  const count = cog.querySelector<HTMLElement>('.sf-count')!;
  count.textContent = String(active.length);
  count.classList.toggle('hidden', !active.length);
  const panel = document.getElementById('stash-filter')!;
  if (!panel.classList.contains('hidden')) renderOptions(panel);
}

/** The collapsed filter needs its chips alone. Read the current class again when it opens. */
function renderOptions(panel: HTMLElement): void {
  sync();
  const unused = G.player.cls.excludeStats ?? [];
  panel.querySelectorAll<HTMLElement>('.sf-opt[data-stat]').forEach((b) => {
    const k = b.dataset.stat as StatKey;
    b.setAttribute('aria-pressed', String(active.includes(k)));
    b.classList.toggle('hidden', unused.includes(k));
    // a general stat counts toward the ones it feeds (All damage: the class's damage types)
    const fed = FEEDS.get(k)?.filter((f) => !unused.includes(f)) ?? [];
    b.title = fed.length ? `Also counts toward ${fed.map((f) => LABEL[f]).join(' and ')}` : '';
  });
  panel.querySelector<HTMLElement>('.sf-clear')!.classList.toggle('hidden', !active.length);
}
