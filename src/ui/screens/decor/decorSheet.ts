// Odo's curios page drawn by the engine (ui/kit's sheet; #973), rule for rule from `_decor.scss`, in his window's sheet
// (merchant/merchantSheet.ts): how long till the next lot, the day's pieces
// as picture cards edged in their price's rarity, and one shown to buy, its picture large beside its name, story and
// price (a gem of the rarity's colour before its count, as his paper tags), the stash's pieces that pay it in tiles
// with their icons, Buy the main button. The two views lie side by side in one row, the second pulled back over the
// first, the one not shown unseen and taking nothing (the pause menu's pages' way), so the box keeps the larger's size.
// The page's `#decor-buy` is written and listened to by `decor.ts`. Sizes are px of the lobby's
// scale. Not drawn: the gem's glow, a name's ellipsis.
import { SHORT, TOUCH, mediaQuery } from '../../controlsSheet';
import { finger } from '../../modalSheet';
import { FRAME, INK, INK_DIM, alpha } from '../../kit/theme';
import { colourOf, curioPicture } from '../../curioPictureSheet';
import { inspectPicture } from './turntable';
import { uiScales } from '../../scale';
import type { Panel } from '../../kit/panel';
import type { Painted, Sheet } from '../../kit/sheet';

/** an upright phone (`(orientation: portrait) and (max-width: 600px)`): the cards two a row, the picture smaller */
const UPRIGHT = mediaQuery('(orientation: portrait) and (max-width: 600px)');
const GOLD = '#ffd27a';
const PALE = '#ffe7b0';
/** the cards' gap, and a tile's least width and gap in what's given (`minmax(124px, 1fr)`, `gap: 6px`) */
const CARD_GAP = 8;
const TILE = { least: 124, gap: 6 };

/** A piece's rarity colour, as the page writes it (`--rc`) on it or round it. */
const rarityOf = (element: Element): string => colourOf(element, '--rc');

/** The room inside `list` (px of the lobby's scale). */
const roomOf = (list: Panel | null): number => (list?.rect()?.w ?? 0) / uiScales.ui;

/** A card's width: four to a row, two on an upright phone (`repeat(4, minmax(0, 1fr))`). */
function cardWidth(list: Panel | null, furniture: boolean): number {
  const n = furniture ? (SHORT() || innerWidth <= 600 ? 2 : 5) : UPRIGHT() ? 2 : 4;
  return Math.max(0, (roomOf(list) - CARD_GAP * (n - 1)) / n - 0.01);
}

/** A tile's width in what's given: as many to a row as `auto-fill` fits at their least, sharing the row. */
function tileWidth(list: Panel | null): number {
  const room = roomOf(list);
  const n = Math.max(1, Math.floor((room + TILE.gap) / (TILE.least + TILE.gap)));
  return Math.max(0, (room - TILE.gap * (n - 1)) / n - 0.01);
}

/** His tag's gem: a square of the rarity's colour stood on its corner, dark-edged (`rotate(45deg)`, 9 px a side). */
function gem(element: Element, w: number, h: number): Painted {
  const colour = rarityOf(element);
  return {
    key: `gem ${w}x${h} ${colour}`,
    paint: (c) => {
      c.beginPath();
      c.moveTo(w / 2, 0);
      c.lineTo(w, h / 2);
      c.lineTo(w / 2, h);
      c.lineTo(0, h / 2);
      c.closePath();
      c.fillStyle = colour;
      c.fill();
      c.lineWidth = 1;
      c.strokeStyle = 'rgba(0,0,0,.6)';
      c.stroke();
    },
  };
}

/** The page: the countdown over the two views, which lie in one cell, in the page's middle. */
const FRAMEWORK: Sheet = [
  { at: '.mc-curios', flex: true, box: { direction: 'column', alignItems: 'center' } },
  // Fill the shared merchant page when a compact receipt replaces the payment grid.
  { at: '.db-box', flex: true, box: { width: '100%', maxWidth: 660, direction: 'column', gap: 8, grow: 1 },
    text: { align: 'start' } },
  { at: '.db-furniture .db-box', box: { maxWidth: 910 } },
  { at: '.db-kind', text: { size: 14, color: GOLD, align: 'center', weight: 700 } },
  { at: '.db-furniture .db-list', box: { gap: 10 } },
  { at: '.db-restock', box: { margin: 0 }, text: { size: 16, color: GOLD, align: 'center' } },
  { at: '.db-views', flex: true, box: { direction: 'row', alignItems: 'stretch', grow: 1 } },
  { at: '.db-view', flex: true, box: () => ({ direction: 'column', gap: SHORT() ? 4 : 8, width: '100%', shrink: 0,
    minWidth: 0 }) },
  { at: '.db-view + .db-view', box: { margin: [0, 0, 0, '-100%'] } },
  { at: '.db-view.off', shut: true, look: { opacity: 0, keepsTexts: true } },
  // Never size the catalogue to the hidden payment grid left over from the Curios tab.
  { at: '.db-furniture .db-one.off', box: { height: 0, overflow: 'hidden' } },
  { at: '.db-box .sm-title', box: { margin: 0 },
    text: () => ({ size: SHORT() ? 20 : UPRIGHT() ? 22 : 26, align: 'center' }) },
  { at: '.db-about .sm-title', text: { align: 'start' } },
  { at: '.db-side', text: { size: 12, upper: true, spacing: 0.72, color: INK_DIM, align: 'start' } },
  { at: '.db-count', box: () => (UPRIGHT() ? { display: 'flex', minHeight: 12 * 1.3 * 2 } : {}),
    text: () => ({ size: 12, upper: true, spacing: 0.72, color: INK_DIM, line: UPRIGHT() ? 1.3 : undefined }) },
];

/** His price as his tag says it: the gem, its count in the rarity's colour. */
export const TAG: Sheet = [
  { at: '.db-tag', flex: true, box: { direction: 'row', alignItems: 'center', gap: 6 },
    text: (element) => ({ color: rarityOf(element), whole: true }) },
  { at: '.db-tag b', text: (element) => ({ size: element.closest('.db-card') ? 12 : 14, color: rarityOf(element),
    weight: 700, whole: true }) },
  { at: '.db-gem', box: { width: 12, height: 12, margin: [0, -1.5], shrink: 0 }, paint: gem },
];

/** The list: a card a piece, four to a row (two on an upright phone), its area their height whatever's left. */
const LIST: Sheet = [
  { at: '.db-sub', box: () => ({ margin: 0, display: SHORT() ? 'none' : 'flex' }),
    text: { size: 13, color: INK_DIM, align: 'center' } },
  { at: '.db-cards', flex: true, box: element => ({ direction: 'row', wrap: true, gap: CARD_GAP,
    alignContent: element.closest('.db-furniture') ? 'center' : 'start', grow: element.closest('.db-furniture') ? 1 : 0,
    minHeight: SHORT() || UPRIGHT() ? 0 : 240 }) },
  {
    at: '.db-card',
    flex: true,
    hits: true,
    box: (element, list) => ({ direction: 'column', alignItems: 'center', gap: 6, padding: [8, 6, 10, 6], border: 1,
      width: cardWidth(list, !!element.closest('.db-furniture')), minWidth: 0, minHeight: TOUCH() ? finger(44) : undefined }),
    look: (element) => ({ fill: ['#29211c', '#141110'], border: alpha(rarityOf(element), 0.68), radius: 6 }),
    text: { color: INK },
    hover: { look: { fill: 'rgba(255,231,176,.08)', border: GOLD } },
  },
  { at: '.db-furniture .db-card', look: { fill: ['#30241c', '#161110'], border: '#8e6841', radius: 6 } },
  { at: '.db-furniture .db-card.db-paid', look: { fill: ['#162d2c', '#101919'], border: '#60867a' } },
  { at: '.db-paid .db-cpic', look: { opacity: .72 } },
  { at: '.db-paid .db-gem', box: { display: 'none' } },
  { at: '.db-paid .db-tag b', text: { size: 13, color: '#a7ecd7', weight: 700 } },
  { at: '.db-card .db-tag', box: { padding: [1, 7] }, look: { fill: '#0c0a09', radius: 8 } },,
  { at: '.db-cpic', box: element => {
    const furniture = element.closest('.db-furniture');
    const side = furniture ? SHORT() ? 91 : innerWidth <= 600 ? 216 : 127 : SHORT() ? 64 : UPRIGHT() ? 96 : 140;
    return { width: side, height: side, maxWidth: '100%', shrink: 0 };
  }, paint: curioPicture },
  { at: '.db-cname', box: { minHeight: 13 * 1.15 * 2, width: '100%' },
    text: { size: 13, line: 1.15, weight: 700, color: PALE, align: 'center' } },
  { at: '.db-furniture .db-cname', box: { minHeight: 18 }, text: { size: 14, weight: 700 } },
  { at: '.db-empty', box: { margin: 0 }, text: { size: 14, color: INK_DIM, align: 'center' } },
  { at: ':is(.db-pic, .db-cpic) img', box: { display: 'none' } },
];

/** One piece: its picture large beside its name, story and price; what's given; the buttons and his note. */
const ONE: Sheet = [
  { at: '.db-receipt', box: { justify: 'center' } },
  { at: '.db-receipt .db-said', box: { margin: [18, 0] }, text: { size: 17, color: GOLD, align: 'center' } },
  { at: '.db-top', flex: true, box: () => ({ direction: 'row', alignItems: 'center', gap: SHORT() || UPRIGHT() ? 10
    : 14 }) },
  { at: '.db-stage', flex: true, box: { direction: 'column', alignItems: 'center', shrink: 0, gap: 6 } },
  { at: '.db-turn', text: { size: 14, color: GOLD, align: 'center' } },
  { at: '.db-pic', box: element => {
    const receipt = element.closest('.db-receipt');
    const side = SHORT() ? (receipt ? 124 : 72) : UPRIGHT() ? 96 : receipt ? 246 : 150;
    return { width: side, height: side, shrink: 0, border: 1 };
  }, look: { border: alpha(FRAME, 0.35), radius: 4 }, paint: curioPicture },
  { at: '.db-furniture .db-top', box: () => ({ direction: UPRIGHT() ? 'column' : 'row',
    alignItems: UPRIGHT() ? 'stretch' : 'center', gap: SHORT() ? 12 : 22, grow: 1, justify: 'center' }) },
  { at: '.db-receipt .db-pic', look: { opacity: .48 } },
  { at: '.db-furniture .db-pic', box: () => {
    const side = Math.min(SHORT() ? 235 : UPRIGHT() ? 316 : 396,
      Math.floor(innerWidth / uiScales.ui * (UPRIGHT() ? .66 : .37)), Math.floor(1000 / (devicePixelRatio * uiScales.ui)));
    return { width: side, height: side };
  }, look: { border: '#705033' } },
  { at: '.db-turnable', hits: true, paint: inspectPicture, hover: { look: { border: GOLD } } },
  { at: '.db-about', flex: true, box: { direction: 'column', gap: 6, minWidth: 0, grow: 1, basis: 0 } },
  { at: '.db-furniture .db-about', box: () => ({ gap: SHORT() ? 4 : 10, basis: 'auto', grow: 1, shrink: 1 }) },
  { at: '.db-tracking', flex: true, box: { direction: 'column', gap: 4, padding: [12, 16], border: 1 },
    look: { fill: ['#2a1f14', '#16120e'], border: '#61452a', radius: 4 } },
  { at: '.db-time', text: { size: 34, weight: 700, align: 'start', color: GOLD } },
  { at: '.db-line', box: () => ({ margin: 0, minHeight: 14 * 1.35 * 2, display: SHORT() ? 'none' : 'flex' }),
    text: { size: 14, italic: true, line: 1.35, color: INK_DIM, align: 'start' } },
  { at: '.db-price', flex: true, box: { direction: 'row', alignItems: 'center', wrap: true, gap: 8 } },
  { at: '.db-value', box: { padding: [0, 8] }, look: { fill: '#d8b060', radius: 9 },
    says: (element) => `◆ ${element.textContent ?? ''}`, text: { size: 13, color: '#1a120a', whole: true } },
  { at: '.db-unit', box: { margin: 0 }, text: { size: 12, color: INK_DIM, align: 'start' } },
  { at: '.db-pay', flex: true, box: { direction: 'column', padding: [8, 10], border: 1 },
    look: { fill: 'rgba(255,255,255,.015)', border: alpha(FRAME, 0.25), radius: 4 } },
  { at: '.db-head', flex: true, box: { direction: 'row', justify: 'between', alignItems: 'center', gap: 8 } },
  { at: '.db-head .db-count', text: { color: GOLD, weight: 700 } },
  { at: '.db-fill', box: { padding: [2, 10] }, text: { size: 12 } },
  // (three rows of tiles tall whatever it holds, two on a short screen, scrolled past that; empty, a faint frame)
  { at: '.db-given', flex: true, scrolls: true, box: () => ({ direction: 'row', wrap: true, gap: TILE.gap,
    alignContent: 'start', margin: [6, 0, 0, 0], height: SHORT() ? 94 : 144, overflow: 'scroll', border: 1 }),
    look: { border: 'transparent' } },
  { at: '.db-given.empty', look: { border: alpha(FRAME, 0.3), dash: 4, radius: 3 } },
  {
    at: '.db-item',
    flex: true,
    hits: true,
    box: (_element, list) => ({ direction: 'row', alignItems: 'center', gap: 6, padding: [4, 6], border: 1,
      width: tileWidth(list), height: 44 }),
    look: (element) => ({ fill: 'rgba(255,255,255,.03)', border: alpha(rarityOf(element), 0.45), radius: 3 }),
    text: { color: INK, align: 'start' },
    hover: { look: { fill: 'rgba(255,231,176,.08)' } },
  },
  // (picked: a gold edge whatever its rarity, as the trade screen's)
  { at: '.db-item.picked', look: { fill: alpha(GOLD, 0.12), border: GOLD }, ring: GOLD },
  { at: '.db-icon', box: { width: 30, height: 30, shrink: 0 } },
  { at: '.home-art', paint: curioPicture },
  { at: '.home-art img', box: { display: 'none' } },
  { at: '.db-icon svg', picture: [30, 30] },
  // (two lines at most: `-webkit-line-clamp: 2`)
  { at: '.db-iname', box: { grow: 1, basis: 0, minWidth: 0, maxHeight: 12 * 1.15 * 2, overflow: 'hidden' },
    text: (element) => ({ size: 12, line: 1.15, color: rarityOf(element), align: 'start' }) },
  { at: '.db-ivalue', box: { padding: [0, 5], shrink: 0 }, look: { fill: '#d8b060', radius: 8 },
    text: { size: 11, color: '#1a120a', whole: true } },
  { at: '.db-need', box: () => ({ margin: [6, 0, 0, 0], minHeight: 13 * (UPRIGHT() ? 1.3 * 3 : 1.2 * 2) }),
    text: () => ({ size: 13, color: '#ffb27a', align: 'start', line: UPRIGHT() ? 1.3 : undefined }) },
  { at: '.db-need.ok', text: { color: '#afe0c1' } },
  { at: '.db-said', box: () => ({ margin: 0, minHeight: 14 * (UPRIGHT() ? 1.3 * 3 : 1.2 * 2) }),
    text: () => ({ size: 14, color: PALE, align: 'center', line: UPRIGHT() ? 1.3 : undefined }) },
  { at: '.db-furniture .db-said', box: { margin: 0, minHeight: 0 }, text: { align: 'start', line: 1.25 } },
  { at: '.db-furniture .db-one:not(.db-receipt) .db-said', box: { display: 'none' } },
  { at: '.db-furniture .db-given', box: () => ({ height: SHORT() ? 100 : 152 }) },
  { at: '.db-furniture .db-item', box: (_element, list) => ({ width: Math.floor((roomOf(list) - 14) / 2) }) },
  { at: '.db-furniture .db-line', box: { minHeight: 0 } },
  { at: '.db-furniture .db-need', box: { minHeight: 18 } },
  { at: '.db-furniture .db-buy', box: { minWidth: 190 } },
  { at: '.db-furniture .db-head', box: { wrap: true } },
  { at: '.db-row', flex: true, box: { direction: 'row', justify: 'center', alignItems: 'center', gap: 16,
    minHeight: 40, margin: ['auto', 0, 0, 0] } },
  { at: ':is(.db-row .btn, .db-row .link)', when: TOUCH, box: () => ({ minHeight: finger(44) }) },
  { at: '.db-buy', box: { minWidth: 150 }, text: { size: 18 } },
  { at: '.db-count', text: { size: 16, color: GOLD, whole: true } },
  { at: '.db-pages.link', box: () => ({ minWidth: TOUCH() ? finger(44) : 52 }), text: { align: 'center' } },
  { at: '.db-list-close', box: () => ({ minWidth: UPRIGHT() ? 90 : 130 }) },
  // (bought, Buy's room kept: the box's size never moves)
  { at: '.db-buy.gone', hits: false, look: { opacity: 0 } },
  { at: '.db-warn', box: () => ({ margin: 0, display: SHORT() ? 'none' : 'flex' }),
    text: { size: 12, color: INK_DIM, align: 'center' } },
];

/** The curios page's rules, in Odo's window's sheet. */
export const CURIOS: Sheet = [...FRAMEWORK, ...TAG, ...LIST, ...ONE];
