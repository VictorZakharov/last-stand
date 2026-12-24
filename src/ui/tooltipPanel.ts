// The tooltip drawn by the engine (ui/kit's sheet; #973): an item's card (and the one worn beside it), a skill's, an
// attribute's breakdown, a slot's. It was `#tooltip`, styled by `_tooltip.scss` and `_items.scss`; the page's stays laid
// out and placed as before (`tooltip.ts`: its flip and clamp read its size), painting nothing (`.kit-ghost`), and the
// cards are drawn where it stands, over every other of the kit's screens (made after them). Sizes are px of the lobby's
// scale (its cards' `zoom: var(--ui)`).
import { itemFrame, slotTrim } from './gearTrim';
import { curioPicture } from './curioPictureSheet';
import { Panel, LAYERS, layer } from './kit/panel';
import { SheetTree, type Sheet } from './kit/sheet';
import { CONTROLS } from './controlsSheet';
import { DANGER, FRAME, HIGHLIGHT, INK, INK_DIM, alpha } from './kit/theme';
import { uiScales } from './scale';
import type { PanelStyle } from '../engine/ui';

/** An element's own colour (an inline `color`), or none. */
const inlineColour = (element: Element): string => (element as HTMLElement).style.color;
/** A card's colour (`--c`), or the frame's. */
const cardColour = (element: Element): string =>
  (element as HTMLElement).style.getPropertyValue('--c').trim() || FRAME;
const GREEN = '#4cff6a';
/** A lone card's width where it's too tall for the window (`tooltip.ts` `widened`; the page's in `_tooltip.scss`), px of
 *  the lobby's scale: as wide as the item sheet's on a short screen, never past the window. */
const wideCard = (): number => Math.min(440, (innerWidth - 16) / uiScales.ui);

/** the page's tooltip's place, as `tooltip.ts` writes it: `translate(xpx, ypx)` */
const TRANSLATE = /translate\((-?[\d.]+)px, (-?[\d.]+)px\)/;

/** The tooltip where the page placed it (its transform: read as its box, it would lay the page out each frame), in
 *  px of the lobby's scale. */
function placed(page: Element): PanelStyle {
  const at = TRANSLATE.exec((page as HTMLElement).style.transform);
  const k = uiScales.ui;
  const [x, y] = at ? [Number(at[1]), Number(at[2])] : [0, 0];
  return { position: 'absolute', inset: [y / k, 'auto', 'auto', x / k], direction: 'column', alignItems: 'start' };
}

/** the cards' rules (an item's, a skill's, an attribute's), shown by the tooltip and the item's sheet */
export const CARDS: Sheet = [
  { at: '.tt-cards', flex: true, box: { direction: 'row', gap: 6, alignItems: 'start' } },
  { at: '.tt-cards.stack', box: { direction: 'column' } },
  {
    at: '.tt-card',
    flex: true,
    box: { direction: 'column', width: 280, padding: [10, 12], border: 1 },
    look: { fill: 'rgba(8,7,8,.97)', border: '#000', shadow: { blur: 24, y: 8, color: 'rgba(0,0,0,.9)' } },
    ring: cardColour,
  },
  // Keep the page's measured dimensions for its edge clamps and comparison placement.
  { at: '.tt-card[data-kit-keyed]', paint: itemFrame, ring: () => '',
    look: { fill: ['#211710', '#0b0808'], radius: 6 } },
  { at: '.tt-card[data-kit-keyed] .tt-type', box: { padding: [0, 0, 3, 0], margin: [0, 0, 2, 0], border: [0, 0, 1, 0] },
    look: { border: alpha(FRAME, 0.36) } },
  { at: '.tt-card.empty', ring: '#555', text: { color: INK_DIM } },
  { at: '.tt-cards .tt-card + .tt-card', look: { opacity: 0.85 } },
  { at: '.attr-card', box: { width: 300 } },
  { at: '.tt-card.wide', box: () => ({ width: wideCard() }) },
  { at: '[style*="color"]', text: (element) => ({ color: inlineColour(element) }) },
  { at: '.tt-header', box: { margin: [0, 0, 4, 0], padding: [0, 0, 4, 0], border: [0, 0, 1, 0] },
    look: { border: 'rgba(255,255,255,.08)' }, text: { size: 11, upper: true, spacing: 1.5, color: INK_DIM } },
  { at: '.tt-head', flex: true, box: { direction: 'row', alignItems: 'center', gap: 10, margin: [0, 0, 2, 0] } },
  {
    at: '.tt-icon',
    flex: true,
    box: { width: 52, height: 52, padding: 4, shrink: 0, alignItems: 'center', justify: 'center' },
    paint: slotTrim,
  },
  { at: '.tt-icon svg', picture: [44, 44] },
  // a piece of furniture's (`furnitureCard`): its portrait fills the square
  { at: '.tt-icon.home-art', box: { padding: 0 }, paint: curioPicture, ring: cardColour },
  { at: '.tt-icon.home-art img', box: { display: 'none' } },
  // A long unequip hint can make the tooltip wider than the card. Give the
  // name only the space left in the header after the fixed icon and gap.
  { at: '.tt-head .tt-name', box: { basis: 0, grow: 1, minWidth: 0 } },
  { at: '.tt-name', text: { face: 'display', size: 17, weight: 700 } },
  { at: '.tt-name[style*="color"]', text: (element) => ({ face: 'display', size: 17, weight: 700,
    color: inlineColour(element) }) },
  { at: '.tt-type', box: { margin: [0, 0, 6, 0] }, text: { size: 12, color: '#cfbda0' } },
  { at: '.tt-stat', text: { color: '#a4c6ff' } },
  { at: '.tt-stat.implicit', text: { color: INK } },
  { at: '.tt-stat.implicit[style*="color"]', text: (element) => ({ color: inlineColour(element) }) },
  { at: '.tt-stat.lost', text: { color: '#6a6a74' } },
  { at: '.tt-delta', text: { weight: 700, size: 13, whole: true } },
  { at: '.tt-delta.up', text: { color: GREEN } },
  { at: '.tt-delta.down', text: { color: DANGER } },
  { at: '.tt-desc', box: { margin: [4, 0, 0, 0] }, text: { color: INK_DIM } },
  { at: '.tt-foot', box: { margin: [6, 0, 0, 0] }, text: { size: 12, color: INK_DIM } },
  { at: '.tt-foot.capped', text: { color: HIGHLIGHT } },
  { at: '.tt-block', box: { maxWidth: 300 }, text: { line: 1.35 } },
  { at: '.tt-dmg', flex: true, box: { direction: 'column', margin: [7, 0, 0, 0], padding: [6, 0, 0, 0],
    border: [1, 0, 0, 0] }, look: { border: alpha(FRAME, 0.25) }, text: { line: 1.35 } },
  { at: '.tt-hit', text: { color: INK } },
  { at: '.tt-hit b', text: { color: HIGHLIGHT, weight: 700 } },
  { at: '.tt-note', box: { margin: [0, 0, 2, 0] }, text: { size: 12, color: INK_DIM } },
  { at: '.tt-made, .tt-crit', box: { margin: [3, 0, 0, 0] }, text: { size: 12, color: INK_DIM } },
  { at: '.tt-crit b', text: { color: INK } },
  {
    at: '.tt-footbar',
    box: { margin: [4, 0, 0, 0], padding: [4, 10], border: 1, alignSelf: 'start' },
    look: { fill: 'rgba(8,7,8,.95)', border: alpha(FRAME, 0.4) },
    text: { size: 12, color: INK_DIM },
  },
  // an attribute's breakdown (`attributes.ts`)
  { at: '.attr-total', box: { margin: [2, 0, 8, 0] }, text: { face: 'display', size: 26, color: '#f3e1b0' } },
  { at: '.attr-rows', flex: true, box: { direction: 'column', gap: 4 } },
  { at: '.attr-row', flex: true, box: { direction: 'row', justify: 'between', alignItems: 'center', gap: 10 },
    text: { size: 13 } },
  { at: '.attr-row b', text: { weight: 700, whole: true } },
  { at: '.attr-row b.up', text: { color: GREEN } },
  { at: '.attr-src', flex: true, box: { direction: 'row', alignItems: 'center', gap: 6, minWidth: 0 } },
  { at: '.attr-src span', box: { minWidth: 0, overflow: 'hidden' }, text: { whole: true } },
  { at: '.attr-src .item-icon', box: { width: 24, height: 24, shrink: 0 }, picture: [24, 24] },
  { at: '.attr-src.base', text: { color: INK_DIM } },
  { at: '.attr-empty', text: { size: 12, color: INK_DIM, italic: true } },
  // a curio on display pointed at (`trophyCard.ts`), or a chess piece on the tavern's board (ui/screens/chess): its
  // name alone, small
  { at: '.tt-card:is(.curio-name, .piece-name)', box: { width: 'auto', padding: [3, 8] }, ring: alpha(FRAME, 0.5),
    text: { size: 12, color: '#ffe7b0', whole: true } },
];

const TOOLTIP: Sheet = [
  ...CONTROLS,
  { at: '#tooltip', flex: true, box: placed, text: { size: 14 } },
  ...CARDS,
];

let tooltip: SheetTree | null = null;

/** The tooltip drawn by the engine from now on, the page's laid out and placed as before, painting nothing. */
export function drawTooltip(): void {
  const page = document.getElementById('tooltip');
  if (!page || tooltip) return;
  page.classList.add('kit-ghost');
  const room = new Panel(layer(LAYERS.tooltip), { position: 'absolute', inset: 0 }, {}, 'ui');
  // (tooltips have ~15 labels — painted in a single frame well within PAINTS_A_FRAME — so holding the previous item's
  // panels for an extra frame only doubles panel count and layout work on rapid inventory sweeps)
  tooltip = new SheetTree(page, TOOLTIP, 'ui', room, undefined, true);
}
