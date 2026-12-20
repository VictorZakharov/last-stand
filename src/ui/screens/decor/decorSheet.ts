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
// On tall phones stack the two pieces. Leave the merchant header and paging controls in reach.
const stacked = mediaQuery('(max-width: 600px) and (min-height: 620px) and (max-aspect-ratio: 2/3)');
const tallPortrait = () => Math.min(408, innerHeight / uiScales.ui / 2 - 260);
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
  if (furniture && stacked()) return Math.min(roomOf(list) - .01, tallPortrait() + 72);
  const pair = furniture && (innerWidth < 500 || (!SHORT() && innerWidth <= 600));
  const n = furniture ? (pair ? 2 : 5) : UPRIGHT() ? 2 : 4;
  const width = Math.max(0, (roomOf(list) - CARD_GAP * (n - 1)) / n - 0.01);
  return pair && SHORT() ? Math.min(width, 238) : width;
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
  { at: '.db-box', flex: true, box: { width: '100%', maxWidth: 920, direction: 'column', gap: 8 },
    text: { align: 'start' } },
  // (furniture alone fills the shared merchant page, its compact receipt in the payment grid's place: grown, a
  // curio's card took the tallest page's height and ran past a 1080 px window, `lab decor`)
  { at: '.db-furniture .db-box', box: { maxWidth: 982, grow: 1 } },
  { at: '.db-kind', box: { width: '100%', padding: [3, 0] },
    text: { size: 13, color: GOLD, align: 'center', weight: 700, upper: true, spacing: .7 } },
  { at: '.db-furniture .db-list', box: { gap: 6 } },
  { at: '.db-restock', box: { margin: 0 }, text: { size: 16, color: GOLD, align: 'center' } },
  { at: '.db-views', flex: true, box: { direction: 'row', alignItems: 'stretch' } },
  { at: '.db-furniture .db-views', box: { grow: 1 } },
  { at: '.db-view', flex: true, box: () => ({ direction: 'column', gap: SHORT() ? 4 : 8, width: '100%', shrink: 0,
    minWidth: 0 }) },
  { at: '.db-view + .db-view', box: { margin: [0, 0, 0, '-100%'] } },
  { at: '.db-view.off', shut: true, look: { opacity: 0, keepsTexts: true } },
  // Do not let an inactive grid push the order controls below the frame.
  { at: '.db-furniture .db-view.off', box: { height: 0, overflow: 'hidden' } },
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

/** Pointing hand in a brass mount. Keep the touch target larger than the engraving. */
function hand(_: Element, w: number, h: number): Painted {
  return { key: `joinery-hand-${w}-${h}`, paint: c => {
    c.save();
    c.scale(w / 28, h / 28);
    c.fillStyle = '#211508';
    c.strokeStyle = '#d9a658';
    c.lineWidth = 1.2;
    c.beginPath();
    c.arc(14, 14, 12, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    c.fillStyle = '#ffe2a2';
    c.fill(new Path2D('M11 21L6 14Q6 11 9 13L11 15V7Q12.4 4 14 7V13H15V10Q17 9 17 12V14H18V11Q20 11 20 13V15H21V13Q23 14 21 18L19 21Z'));
    c.restore();
  } };
}

/** The list: a card a piece, four to a row (two on an upright phone), its area their height whatever's left. */
const LIST: Sheet = [
  { at: '.db-sub', box: () => ({ margin: 0, display: SHORT() ? 'none' : 'flex' }),
    text: { size: 13, color: INK_DIM, align: 'center' } },
  { at: '.db-cards', flex: true, box: element => ({ direction: 'row', wrap: true, gap: CARD_GAP,
    justify: element.closest('.db-furniture') ? 'center' : 'start',
    alignContent: element.closest('.db-furniture') ? 'center' : 'start', grow: element.closest('.db-furniture') ? 1 : 0,
    minHeight: SHORT() || UPRIGHT() ? 0 : 240 }) },
  {
    at: '.db-card',
    flex: true,
    hits: true,
    box: (element, list) => ({ direction: 'column', alignItems: 'center', gap: 0, padding: [2, 2, 6, 2], border: 1,
      width: cardWidth(list, !!element.closest('.db-furniture')), minWidth: 0, minHeight: TOUCH() ? finger(44) : undefined }),
    look: (element) => ({ fill: ['#29211c', '#141110'], border: alpha(rarityOf(element), 0.68), radius: 6 }),
    text: { color: INK },
    hover: { look: { fill: ['#392d20', '#17120e'], border: GOLD } },
  },
  { at: '.db-furniture .db-card', box: { gap: 4, padding: [4, 5, 8, 5] },
    look: { fill: ['#39291b', '#17110e'], border: '#89683e', radius: 5 },
    hover: { look: { fill: ['#49351f', '#24190f'], border: GOLD } } },
  { at: '.db-card.db-paid', look: { fill: ['#162d2c', '#101919'], border: '#60867a' } },
  { at: '.db-card.db-owned', look: { fill: ['#2d2c2b', '#161616'], border: '#777572' },
    hover: { look: { fill: ['#393837', '#242321'], border: '#b4afa6' } } },
  { at: '.db-action', hits: true, box: element => {
    const size = TOUCH() ? 36 : 27;
    return { position: 'absolute', inset: [element.parentElement?.querySelector('.db-kind') ? 32 : 8, 6, 'auto', 'auto'],
      width: size, height: size };
  }, paint: hand, hover: { look: { fill: '#73411e', radius: 16 } } },
  { at: '.db-paid .db-cpic', look: { opacity: .72 } },
  { at: '.db-paid .db-gem', box: { display: 'none' } },
  { at: '.db-paid .db-tag b', text: { size: 13, color: '#a7ecd7', weight: 700 } },
  { at: '.db-owned .db-tag b, .db-owned .db-kind, .db-owned .db-cname', text: { color: '#d3d0ca' } },
  { at: '.db-card .db-tag', box: { padding: [1, 7] }, look: { fill: '#0c0a09', radius: 8 } },
  { at: '.db-card .db-tag b', text: { color: '#ffeac1', size: 14 } },
  { at: '.db-cpic', box: (element, card) => {
    if (!element.closest('.db-furniture')) {
      const height = stacked() ? Math.max(144, Math.min(248, tallPortrait())) : SHORT() ? 104 : UPRIGHT() ? 144 : 212;
      return { width: '100%', height, shrink: 0 };
    }
    const side = Math.max(0, Math.min(roomOf(card) - 12,
      stacked() ? tallPortrait() : SHORT() ? 174 : innerWidth <= 600 ? 298 : 147));
    return { width: side, height: side, maxWidth: '100%', shrink: 0 };
  }, paint: curioPicture },
  { at: '.db-cname', box: { minHeight: 13 * 1.15 * 2, width: '100%' },
    text: { size: 13, line: 1.15, weight: 700, color: PALE, align: 'center' } },
  // Lay the title over the foot of the portrait. The price keeps its own line below the fade.
  { at: '.db-card:not([data-design]) .db-cname',
    box: { margin: [-26, 0, 0, 0], padding: [10, 3, 3, 3], minHeight: 32 },
    look: { fill: ['rgba(20,17,16,0)', '#141110'] },
    text: () => ({ size: stacked() ? 18 : SHORT() || UPRIGHT() ? 13 : 16 }) },
  { at: '.db-furniture .db-cname', box: { minHeight: 19 }, text: () => ({ size: stacked() ? 21 : 16, weight: 700 }) },
  { at: '.db-furniture .db-card .db-tag b', text: () => ({ size: stacked() ? 18 : 14 }) },
  { at: '.db-empty', box: { margin: 0 }, text: { size: 14, color: INK_DIM, align: 'center' } },
  { at: ':is(.db-pic, .db-cpic) img', box: { display: 'none' } },
];

/** One piece: its picture large beside its name, story and price; what's given; the buttons and his note. */
const ONE: Sheet = [
  { at: '.db-receipt', box: { justify: 'center' } },
  { at: '.db-furniture .db-receipt .db-said', box: { margin: [18, 0] },
    text: { size: 17, color: GOLD, align: 'center' } },
  // (a curio's receipt in the card's own room, as large as before it was bought: what it hides keeps its place
  // unseen, its delivery over the payment's box; from the owner, "keep it main's size")
  { at: '.db-kept', hits: false, look: { opacity: 0 } },
  { at: ':is(.db-room .db-head, .db-room .db-given, .db-room .db-need)', hits: false, look: { opacity: 0 } },
  { at: '.db-room .db-tracking', box: { position: 'absolute', inset: [0, 0, 0, 0], justify: 'center',
    alignItems: 'center' } },
  { at: '.db-top', flex: true, box: () => ({ direction: 'row', alignItems: 'center', gap: SHORT() || UPRIGHT() ? 10
    : 14 }) },
  { at: '.db-stage', flex: true, box: { direction: 'column', alignItems: 'center', shrink: 0, gap: 6 } },
  { at: '.db-turn', text: { size: 14, color: GOLD, align: 'center' } },
  { at: '.db-pic', box: element => {
    const receipt = element.closest('.db-furniture .db-receipt');
    const side = SHORT() ? (receipt ? 124 : 72) : UPRIGHT() ? 96 : receipt ? 246 : 150;
    return { width: side, height: side, shrink: 0, border: 1 };
  }, look: { border: alpha(FRAME, 0.35), radius: 4 }, paint: curioPicture },
  { at: '.db-furniture .db-top', box: () => ({ direction: UPRIGHT() ? 'column' : 'row',
    alignItems: UPRIGHT() ? 'stretch' : 'center', gap: SHORT() ? 12 : 22, grow: 1, justify: 'center' }) },
  { at: '.db-receipt .db-pic', look: { opacity: .86 } },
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
  { at: '.db-furniture .db-buy', box: () => ({ minWidth: UPRIGHT() ? 106 : 158 }) },
  { at: '.db-furniture .db-row', box: () => ({ gap: UPRIGHT() ? 8 : 16, shrink: 0, margin: 0 }) },
  { at: '.db-furniture .db-warn', box: { display: 'none' } },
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
