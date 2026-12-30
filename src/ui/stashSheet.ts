// The lobby's equipment and stash as the kit's sheet takes them (#973: `styles/_lobby.scss`, `_items.scss` and
// `_responsive.scss`, rule for rule): the paper doll and its slots, the stash's head, its chips and its stat filter
// (lifted over the doll, as its `z-index` laid it), the stash's items, and the slot focus's light. Sizes are px of the
// lobby's scale. What the kit doesn't draw of it: the stash's fade where a row is cut, the glow's chasing arc and its
// sheen (motion alone), an item's glow beyond its border, and a picture's filters (an item's hover brightness, the
// filter's grey): its fill and border are lit in their place.
import { CELL_GAP, STORE_PAD, columns, storeCell, storeHeld } from './storeZoom';
import { brassButton, slotTrim, storeTitle, upgradeMark } from './gearTrim';
import { SHORT_OR_UPRIGHT, TOUCH } from './controlsSheet';
import { accent } from './diagFrame';
import { SIDEWAYS, css, sidewaysRoom } from './lobbySheet';
import { DANGER, FRAME, HIGHLIGHT, INK, INK_DIM, WELL_LIT, alpha, mix } from './kit/theme';
import { widthOf } from './savesGrid';
import type { Panel } from './kit/panel';
import type { Rule, Sheet } from './kit/sheet';
import type { PanelStyle } from '../engine/ui';

/** a slot's side and the doll's grid's gaps (px: `repeat(3, 64px)`, `gap: 8px 14px`) */
const SLOT = 64;
const APART = { across: 14, down: 8 };
/** the doll's grid, three slots by three */
const EQUIP = { w: SLOT * 3 + APART.across * 2, h: SLOT * 3 + APART.down * 2 };
/** the silhouette: 16 px taller than the grid, as wide as its view box makes it */
const DOLL_H = EQUIP.h + 16;
const DOLL_W = DOLL_H * 2 / 3;
/** where each slot stands in the doll's grid: its row and column */
const PLACES: Record<string, [number, number]> = {
  head: [0, 0], amulet: [0, 2], weapon: [1, 0], offhand: [1, 2], hands: [2, 0], chest: [2, 1], ring: [2, 2],
};
/** the stash's padding (px) */
const STASH_PAD = STORE_PAD;
/** what an item's share is held under its row's width by (px) */
const ROUNDING = 0.01;
/** a short screen's stash column (`minmax(360px, 600px)`), and the room the doll takes beside it */
const COLUMN = { least: 360, most: 600, doll: EQUIP.w + 18 };

/** an option of the cog's panel in a row `row` px wide: four across (three left its top over the screen's, the orders'
 *  row with them), three where the panel is as wide as the stash, too narrow for four of the longest names, and
 *  opens down */
const optionWidth = (row: number): number => {
  const across = SHORT_OR_UPRIGHT() ? 3 : 4;
  return (row - 4 * (across - 1)) / across;
};
/** an option's height as its words make it (px) */
const OPTION_TALL = 25;
/** the box a finger presses each of the inventory title's buttons in (css px): they're drawn 19 px wide on a phone */
const FINGER = 40;
/** the title's buttons' side (px) */
const TITLE_BUTTON = 26;
/** The gap between the title's buttons on touch where the panel spans the screen: each its own finger's width. The
 *  row stays as tall (their boxes reach over and under it, `Rule.finger`). */
const fingerGap = (): number => Math.max(2, css(FINGER) - TITLE_BUTTON);
/** an order's row in the cog's panel: a finger's height on touch (px) */
const orderRow = (): number => (TOUCH() ? Math.max(OPTION_TALL, css(36)) : OPTION_TALL);
/** a pressed option's tick, its middle at its row's (px from the row's top; its glyph's is 6.5 under its own) */
const tickTop = (option: Element): number =>
  ((option as HTMLElement).dataset.order ? orderRow() : OPTION_TALL) / 2 - 6.5;

/** An item's colour, as the page writes it (`--c`), or `fallback`. */
const colourOf = (element: Element, fallback = '#555'): string =>
  (element as HTMLElement).style.getPropertyValue('--c').trim() || fallback;

/** An item's side in a grid `width` px wide, its padding in it. */
function sideIn(width: number, count: number): number {
  const room = width - STASH_PAD * 2;
  // (a hair under the share: a row that fills its width exactly wrapped its last item by a fraction of a px)
  return Math.max(0, (room - CELL_GAP * (count - 1)) / count - ROUNDING);
}

/** The stash's column on a phone held sideways: the room beside the doll, held to its least and most. */
const column = (): number => Math.min(COLUMN.most, Math.max(COLUMN.least, sidewaysRoom() - COLUMN.doll));

/** Where the doll's grid starts across its box (px): centred in it, as `justify-content: center` stands it. */
const gridLeft = (equip: Panel | null): number => Math.max(0, (widthOf(equip) - EQUIP.w) / 2);

/** An equipment slot's place in the doll's grid, in `equip`. */
function slotBox(element: Element, equip: Panel | null): PanelStyle {
  const [row, col] = PLACES[(element as HTMLElement).dataset.slot ?? ''] ?? [0, 0];
  const left = gridLeft(equip) + col * (SLOT + APART.across);
  return { position: 'absolute', inset: [row * (SLOT + APART.down), 'auto', 'auto', left],
    width: SLOT, height: SLOT, border: 0, alignItems: 'center', justify: 'center' };
}

/** the slot focus's light (`.glow-steady`, `.glow-bright`): their rings, the bright one pulsing over the steady */
const GLOW: Rule[] = [
  { at: '.slot-glow', box: { display: 'none' } },
  { at: ':is(.match, .focal) > .slot-glow', box: { display: 'flex', position: 'absolute', inset: -3 } },
  { at: '.glow-steady, .glow-bright', box: { position: 'absolute', inset: 0, border: 2 } },
  { at: '.glow-steady', look: { border: 'rgba(255,255,130,.75)' } },
  { at: '.glow-bright', look: { border: 'rgba(255,255,255,.8)', opacity: 0 } },
  { at: '.focal > .slot-glow .glow-bright', pulse: { period: 1.3, from: 0, to: 1 } },
  { at: '.sitem:not(.focal) > .slot-glow .glow-bright', look: { opacity: 0.5 } },
  { at: '.glow-arc, .glow-sheen', box: { display: 'none' } },
];

/** `--yield`'s move, as the page writes it (`data-yield`: "across,down", px of the panels' scale). */
function yieldOf(element: Element): [number, number] {
  const [across, down] = ((element as HTMLElement).dataset.yield ?? '').split(',').map(Number);
  return [across || 0, down || 0];
}

/** An item dragged (from the owner: "when I grab an item, I should actually grab an item leaving that cell empty"):
 *  its cell drawn empty while the drag's picture follows the pointer (`kit/forward.ts`), and the item a drop where
 *  the pointer is would swap with moved into that cell (`data-yield`, `menus.ts`), eased there and back as the
 *  pointer goes from item to item; let go onto it, the two stand in their new cells at once (`.settled`). */
const LIFT: Rule[] = [
  { at: ':is(.sitem, .eslot).lifted > *', box: { display: 'none' } },
  { at: ':is(.sitem, .eslot)', ease: 0.08 },
  { at: ':is(.sitem, .eslot)[data-yield]', shift: yieldOf },
  { at: ':is(.sitem, .eslot).settled', ease: 0 },
];

export const STASH: Sheet = [
  // the paper doll: its slots round the class's silhouette
  // (as wide as the panel, as the page's grid is, its slots centred in it)
  { at: ':is(#equip, .hs-equip)', flex: true, box: { height: EQUIP.h, minWidth: EQUIP.w, shrink: 0 } },
  { at: ':is(#equip, .hs-equip) .doll', box: (_element, equip) => ({ position: 'absolute', width: DOLL_W, height: DOLL_H,
    inset: [-8, 'auto', 'auto', gridLeft(equip) + (EQUIP.w - DOLL_W) / 2] }),
    picture: [DOLL_W, DOLL_H] },
  { at: '.eslot', flex: true, box: slotBox, paint: slotTrim,
    hover: { ring: '#ffe5aa', look: { radius: 6 } } },
  { at: '.eslot .item-icon', picture: [52, 52] },
  { at: '.eslot .placeholder', picture: [46, 46] },
  // (a placeholder's faintness is its own opacity, which its picture takes from the page's style: `svgArt`)
  { at: '.eslot .slot-lock', box: { position: 'absolute', inset: ['50%', 'auto', 'auto', '50%'],
    margin: [-12, 0, 0, -12] }, picture: [24, 24] },
  { at: '.eslot.droppable', look: { border: HIGHLIGHT }, ring: HIGHLIGHT },
  { at: '.eslot.over', look: { border: '#fff6d8' }, ring: '#fff6d8' },
  { at: '#menu.slot-focus .eslot:not(.match)', look: { opacity: 0.45 } },
  // the stash's head: its count, the chosen stats' chips, the filter's button
  { at: '.stash-head', flex: true, box: { direction: 'row', alignItems: 'center', gap: 2, padding: [0, 0, 6, 17], height: 32, shrink: 0, border: 0 },
    paint: storeTitle, text: { size: 15, color: '#ffde9c' } },
  { at: '.stash-head', when: () => TOUCH() && SHORT_OR_UPRIGHT(), box: () => ({ gap: fingerGap() }) },
  { at: '.stash-head > span:first-child', box: { shrink: 0 }, text: { whole: true } },
  { at: ':is(#inventory-count, #stash-count)', text: { face: 'body', size: 13, color: '#f6dbab', whole: true } },
  { at: '.stash-head.exchanging :is(.store-scale, #store-sort)', box: { display: 'none' } },
  { at: '#stash-chips', flex: true, box: { direction: 'row', gap: 4, grow: 1, minWidth: 0, overflow: 'hidden' } },
  // (empty, its gap goes to the buttons: at five columns their row is full)
  { at: '#stash-chips:empty', box: { margin: [0, -2, 0, 0] } },
  {
    at: '.sf-chip',
    flex: true,
    box: { direction: 'row', alignItems: 'center', gap: 5, minWidth: 0, padding: [1, 6, 1, 9], border: 1 },
    look: { fill: WELL_LIT, border: alpha('#e2c07e', 0.55), radius: 11 },
    text: { face: 'body', size: 13, color: '#f3e1b0' },
    hover: { look: { border: HIGHLIGHT } },
  },
  { at: '.sf-chip .l', box: { minWidth: 0, overflow: 'hidden' }, text: { whole: true } },
  { at: '.sf-chip .x', text: { size: 15, line: 1, color: INK_DIM } },
  { at: '.sf-chip:hover .x', text: { color: DANGER } },
  { at: '.sf-chip.more', box: { shrink: 0, padding: [1, 9] }, text: () => ({ color: accent() }) },
  { at: '.stash-head > button', paint: brassButton, flex: true, finger: { side: FINGER, over: '#inventory' },
    box: { width: TITLE_BUTTON, height: TITLE_BUTTON, shrink: 0, padding: 4, border: 0, alignItems: 'center', justify: 'center' },
    look: { fill: ['#38291d', '#100c09'], radius: 5 }, hover: { lit: 1.5 } },
  { at: '.stash-head > button svg', picture: [18, 18] },
  { at: '.sf-count', box: { position: 'absolute', inset: [-5, -4, 'auto', 'auto'], width: 15, height: 15,
    alignItems: 'center', justify: 'center' }, look: { fill: HIGHLIGHT, radius: 8 },
    text: { face: 'body', size: 11, line: 1, color: '#1c140a', whole: true } },
  { at: '.store-scale:disabled', look: { opacity: 0.42 } },
  { at: '#store-sort svg', picture: [20, 20] },
  { at: '#stash-filter-btn[aria-expanded="true"]', look: { fill: 'rgba(240,200,96,.12)' } },
  // the filter: over the doll, its groups' names heading their rows of options
  {
    at: '#stash-filter',
    flex: true,
    lift: true,
    box: { position: 'absolute', inset: ['auto', 0, '100%', 'auto'], margin: [0, 0, 6, 0], width: 656,
      padding: [8, 12, 10, 12], border: 1, direction: 'row', wrap: true, gap: [10, 5], alignItems: 'start' },
    look: { fill: '#161418', border: alpha(FRAME, 0.6), shadow: { blur: 30, y: 10, color: 'rgba(0,0,0,.85)' } },
    text: { face: 'body', size: 14, color: INK },
  },
  // (as wide as the stash and down over it: up, a phone's title is at the panel's top, and an upright tablet's
  // finger-high rows ran 18 px over the screen's)
  { at: '#stash-filter', when: SHORT_OR_UPRIGHT, box: { inset: ['100%', 0, 'auto', 'auto'], margin: [6, 0, 0, 0],
    width: '100%' } },
  { at: '.sf-top', flex: true, box: { direction: 'row', justify: 'between', alignItems: 'baseline', basis: '100%' },
    text: () => ({ face: 'display', size: 15, color: accent() }) },
  { at: '.sf-top .link', box: { padding: 0 }, text: { size: 13 } },
  { at: '.sf-grp', box: { width: 76, padding: [5, 0, 0, 0] },
    text: { size: 10, spacing: 1.2, upper: true, color: INK_DIM } },
  { at: '.sf-grp.by-order', box: () => ({ padding: [5 + (orderRow() - OPTION_TALL) / 2, 0, 0, 0] }) },
  { at: '.sf-opts', flex: true, box: { direction: 'row', wrap: true, gap: 4, basis: '75%', grow: 1, minWidth: 0 } },
  {
    at: '.sf-opt',
    box: (_element, round) => ({ width: optionWidth(widthOf(round)), padding: [3, 5, 3, 20], border: 1,
      overflow: 'hidden', justify: 'start' }),
    look: { fill: 'rgba(255,255,255,.03)', border: alpha(FRAME, 0.3), radius: 3 },
    text: { face: 'body', size: 13, color: INK_DIM, whole: true },
    hover: { text: { color: INK }, look: { border: alpha(FRAME, 0.7) } },
  },
  { at: '.sf-opt[data-order]', box: () => ({ height: orderRow() }) },
  { at: '.sf-opt[aria-pressed="true"]', look: { fill: WELL_LIT, border: HIGHLIGHT }, text: { color: '#f3e1b0' },
    marks: (option) => [{ inset: [tickTop(option), 'auto', 'auto', 7], says: '✓',
      text: { size: 11, color: HIGHLIGHT, line: 0 } }] },
  { at: '.sf-note', box: { basis: '100%' }, text: { size: 12, line: 1.3, color: INK_DIM } },
  // the inventory and the stash: five to a row (ten on a short screen), each scrolling where they don't all fit (at
  // the chest the two share the room under the doll)
  {
    at: '#menu .store',
    flex: true,
    scrolls: 'bar',
    box: { direction: 'row', wrap: true, gap: CELL_GAP, alignContent: 'start', grow: 1, basis: 'auto', minHeight: 0,
      overflow: 'scroll', padding: STASH_PAD, margin: [-STASH_PAD, -STASH_PAD, 4, -STASH_PAD] },
  },
  { at: ':is(#inventory, #stash)', box: storeHeld },
  // (at the chest, each its share of the room, which the stash's title shares out as it's dragged: the engine's
  // split, `storeSplit.ts`, over these rules)
  // (an item dragged lights each grid that takes it, its own too: the grid, never each cell, as every cell of its
  // own store takes it; a solid line, drawn inside its padded box, as the scrolling stash clips what's outside)
  { at: '#menu .store.droppable', outline: { color: alpha(HIGHLIGHT, 0.9), width: 2, offset: -2 } },
  {
    at: '.sitem',
    flex: true,
    box: (el, grid) => {
      const menu = el.closest('#menu .store');
      const side = sideIn(widthOf(grid), menu ? columns() : SHORT_OR_UPRIGHT() ? 10 : 5);
      return { padding: 3, alignItems: 'center', justify: 'center',
        ...(menu ? storeCell(el, side) : { width: side, height: side, border: 1 }) };
    },
    look: (element) => ({ fill: [mix(colourOf(element), 0.22, '#151315'), '#080708'], radial: { y: 0.45, stop: 0.78 },
      border: '#000' }),
    ring: (element) => colourOf(element),
    hover: { lit: 1.35 },
  },
  { at: '#menu .store .sitem', paint: slotTrim, ring: () => '',
    look: { fill: '#0c0907', radius: 6 },
    hover: { ring: '#ffe6b0' } },
  { at: '.sitem .item-icon', picture: (_element, round) => {
    const side = Math.max(1, widthOf(round) - 8);
    return [side, side];
  } },
  { at: '#menu .store .sitem .item-icon', box: { position: 'absolute', inset: '8%' }, picture: [64, 64, 'stretch'] },
  { at: '.sitem.new:not(.lifted)', marks: [{ inset: [3, 3, 'auto', 'auto'], dot: { side: 6, fill: HIGHLIGHT } }] },
  { at: '.sitem.up:not(.lifted)', marks: [upgradeMark] },
  // (picked by the touch sheet's Exchange, till an item of the other store is tapped: menus.ts `exchanging`)
  { at: '.sitem.exchanging', outline: { color: HIGHLIGHT, width: 2, offset: -2, dash: 6 } },
  // (an item a drag swaps with, where only some of a full grid's do: worn gear over the items that fit its slot;
  // the others dimmed, each keeping its rarity's colour: from the owner, an outline over the ring hid it)
  { at: '#menu .store.picks .sitem[data-item]:not(.droppable)', look: { opacity: 0.35 } },
  { at: '.sitem.filtered', look: { opacity: 0.3 } },
  { at: '.sitem.filtered', hover: { look: { opacity: 0.75 } } },
  { at: '#menu.discard .sitem[draggable="true"]', hover: { ring: DANGER } },
  { at: '#menu.slot-focus .sitem:not(.match)', look: { opacity: 0.28 } },
  ...LIFT,
  { at: '.sitem.focal, #menu.slot-focus .sitem.match', look: { opacity: 1 } },
  ...GLOW,
  // the stash's title, as the inventory's without the filter, and the grip that shares the room between the two
  // (a rule along the rest of its row, lit as it's pointed at or dragged)
  { at: '.store-head', flex: true, text: { size: 15, color: '#ffde9c' }, box: { direction: 'row', alignItems: 'center', gap: 8 } },
  { at: '.store-head > span', text: { whole: true } },
  { at: '.store-grip', flex: true, box: { grow: 1, height: 3, minWidth: 24 },
    look: { fill: alpha(FRAME, 0.35), radius: 2 } },
  { at: '.vault-head', hover: { lit: 1.4 } },
  { at: '.vault-head.dragging .store-grip', look: { fill: alpha(HIGHLIGHT, 0.75) } },
  // the inventory by I: the hero's own, no stash
  { at: '#menu[data-open="inventory"] :is(.vault-head, #stash)', box: { display: 'none' } },
  // a phone held sideways: the doll beside the stash's column
  { at: '.menu-right .tab-page[data-page="gear"]', when: SIDEWAYS,
    box: () => ({ padding: [0, 0, 0, COLUMN.doll], width: COLUMN.doll + column() }) },
  { at: '.menu-right #equip', when: SIDEWAYS, box: { position: 'absolute', inset: [18, 'auto', 'auto', 0] } },
  { at: '.menu-right .stash-head', when: SIDEWAYS, box: { margin: [0, 0, 8, 0] } },
  { at: '.menu-right .store-head', when: SIDEWAYS, box: { margin: [4, 0, 8, 0] } },
  // (the stash's title thin, its line the divider's: from play, "lets try to minimize the height of stash (black
  // margins/paddings)")
  { at: '#menu .vault-head', box: { margin: [2, 0, 2, 0], padding: [0, 0, 2, 0] } },
];
