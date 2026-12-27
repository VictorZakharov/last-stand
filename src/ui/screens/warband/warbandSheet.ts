// The warband drawn by the engine (ui/kit's sheet; #973), rule for rule from `_warband.scss`: along the foot, over the
// Versus line, one low strip of ink the wave's foes stand on, a cell a kind, and over the cell pointed at its foes, a
// line each. The markup is `warband.ts`'s and `foeList.ts`'s, written and listened to there. Sizes are px of the
// lobby's scale: the cells narrow to fit the window, and below their least they scroll across.
import { CONTROLS, SHORT, TOUCH } from '../../controlsSheet';
import { finger } from '../../modalSheet';
import { Panel, layer } from '../../kit/panel';
import { SheetTree, type Sheet } from '../../kit/sheet';
import { uiScales } from '../../scale';
import type { PanelStyle } from '../../../engine/ui';
import { edgeArt, edgeBox, streakArt, streakBox } from './autoRun';
import { cardFace, cardPlate, cellPlate, listSheet } from './warbandArt';

/** over the Versus line's layer (30), under every window's */
const LAYER = 31;
const CREAM = '#ffe7b0';
const NOTE = '#f0c875';
const MUTED = '#d9cfb8';
/** a health line's fill */
const LIFE = '#d23a28';

/** the cells' width at most and at least, and what the window keeps at its sides (px) */
const CARD = { most: 104, short: 88, least: 66, side: 12 } as const;
/** a foe's cell in the row over its card, Autoplay's, and the row's own padding (px) */
const CELL_ROW = { w: 62, auto: 104, h: 42, pad: 4 } as const;

/** What the layout reads off the screen's state: how many cards, the one the row is over, the foes in the row, and
 *  whether Autoplay stands after them. */
export const laid = { cards: 0, over: 0, foes: 0, auto: false };

/** the figures' least size on the screen (css px): a small window's scale had them at 9 */
const LEAST_TEXT = 11;
/** A text of `size` px of the scale, no smaller on the screen than `LEAST_TEXT`. */
const legible = (size: number): number => Math.max(size, Math.min(size * 1.25, LEAST_TEXT / uiScales.ui));
const wide = (): number => innerWidth / uiScales.ui;
const tall = (): number => innerHeight / uiScales.ui;

/** How far up the cards stand (px of the scale). */
export const cardsUp = (): number => 6;

function cardWidth(): number {
  const room = wide() - CARD.side * 2;
  const most = SHORT() ? CARD.short : CARD.most;
  return Math.floor(Math.max(CARD.least, Math.min(most, room / Math.max(1, laid.cards))));
}
const FOOT_H = 16;
const LIFE_H = 3;
/** what the foot's words keep from the card's sides */
const CELL_SIDE = 7;
/** A card is its painting, the figures over it. */
const cardHeight = (): number => (SHORT() ? 66 : 82);

const rowHeight = (): number => (TOUCH() ? Math.max(CELL_ROW.h, finger(44)) : CELL_ROW.h);
/** The row as wide as its cells: a crowd's wraps onto a second. */
const listWidth = (): number =>
  Math.max(1, laid.foes) * CELL_ROW.w + (laid.auto ? CELL_ROW.auto : 0) + CELL_ROW.pad * 2;

/** Whether a button `w` px wide fits at the screen's foot beside the cards, and how far up it stands if not. */
export function besideCards(w: number): number {
  const room = (wide() - laid.cards * cardWidth()) / 2;
  return room >= w + CARD.side ? CARD.side : cardsUp() + cardHeight() + 6;
}
/** How far up the Versus line stands: over the cards, and over the open row of a kind's foes. */
export function overCards(): number {
  const cells = laid.foes + (laid.auto ? 1 : 0);
  const across = Math.max(1, Math.floor((Math.min(listWidth(), wide() - CARD.side * 2) - CELL_ROW.pad * 2 + 1)
    / CELL_ROW.w));
  const rows = cells ? Math.ceil(listWidth() / (across * CELL_ROW.w + CELL_ROW.auto)) : 0;
  return cardsUp() + cardHeight() + 6 + rows * (rowHeight() + 8);
}

/** The list over its card, its middle on the card's, inside the window. */
function listPlace(): PanelStyle {
  const w = Math.min(listWidth(), wide() - CARD.side * 2);
  const across = laid.cards * cardWidth();
  const first = Math.max(CARD.side, (wide() - across) / 2);
  const middle = first + laid.over * cardWidth() + cardWidth() / 2;
  const left = Math.max(CARD.side, Math.min(wide() - CARD.side - w, middle - w / 2));
  const up = cardsUp() + cardHeight() + 3;
  return { position: 'absolute', inset: ['auto', 'auto', up, left], width: w, maxHeight: tall() - up - 8 };
}

/** The share a bar's fill is written at (`style.width`). */
const share = (element: Element): `${number}%` => ((element as HTMLElement).style.width || '0%') as `${number}%`;

const SHEET: Sheet = [
  ...CONTROLS,
  { at: '#warband', flex: true, box: { position: 'absolute', inset: 0 } },
  { at: '#warband.hidden, #warband .hidden', box: { display: 'none' } },
  { at: '.wb-cards', flex: true, scrolls: 'across',
    box: () => ({ position: 'absolute', inset: ['auto', CARD.side, cardsUp(), CARD.side], direction: 'row',
      justify: laid.cards * cardWidth() > wide() - CARD.side * 2 ? 'start' : 'center', gap: 0 }) },
  { at: '.wb-card', flex: true, hits: true, paint: cardPlate,
    box: () => ({ direction: 'column', alignItems: 'stretch', width: cardWidth(), height: cardHeight(), shrink: 0,
      justify: 'end', position: 'relative', padding: [0, CELL_SIDE, 5, CELL_SIDE], gap: 1, border: 0 }),
    look: { fill: 'rgba(0,0,0,0)' }, ring: 'rgba(0,0,0,0)', hover: { lit: 1.15 } },
  { at: '.wb-face', box: () => ({ position: 'absolute', inset: [2, 1, 0, 0], width: cardWidth() - 1,
    height: cardHeight() - 2 }), paint: cardFace },
  // (a card waited for: the light round it)
  { at: '.wb-edge', box: (element) => edgeBox(element, cardWidth(), cardHeight()), paint: edgeArt },
  { at: '.wb-streak', box: (element) => streakBox(element, cardWidth(), cardHeight()), paint: streakArt },
  { at: '.wb-card:not(.wished) .wb-edge', box: { display: 'none' } },
  // (between the two marks, at the card's top)
  { at: '.wb-auto', box: () => ({ position: 'absolute', inset: [4, 24, 'auto', 24], padding: [1, 2] }),
    look: { fill: 'rgba(6,4,3,.82)' },
    text: { weight: 700, size: 12, color: NOTE, align: 'center', whole: true, shadows: [{ x: 0, y: 1, blur: 3, color: '#000' }] } },
  { at: '.wb-foot', flex: true, box: { direction: 'row', alignItems: 'center', width: '100%', height: FOOT_H, gap: 5,
    shrink: 0 } },
  { at: '.wb-count', text: () => ({ weight: 700, size: legible(13), line: 1.1, color: CREAM, whole: true }) },
  { at: '.wb-count:empty, .wb-plus:empty', box: { display: 'none' } },
  { at: '.wb-plus', text: () => ({ weight: 600, size: legible(13), line: 1.1, color: NOTE, whole: true }) },
  { at: '.wb-num', box: { margin: [0, 0, 0, 'auto'] },
    text: () => ({ weight: 600, size: legible(13), line: 1.1, color: MUTED, align: 'end', whole: true }) },
  { at: '.wb-card:not(.up) .wb-num', text: { color: '#c2b8a2' } },
  { at: '.wb-card:not(.up) .wb-num', box: { margin: [0, 'auto', 0, 0] } },
  { at: '.wb-life', box: { position: 'relative', width: '100%', height: LIFE_H, shrink: 0 },
    look: { fill: '#3a1712' } },
  { at: '.wb-card:not(.up) .wb-life', look: { fill: 'rgba(0,0,0,0)' } },
  { at: '.wb-fill', box: (element) => ({ position: 'absolute', inset: [0, 'auto', 0, 0], width: share(element) }),
    look: { fill: LIFE } },
  // the foes of the cell pointed at, over it
  { at: '.wb-list', flex: true, hits: true,
    box: () => ({ ...listPlace(), direction: 'column', gap: 2, padding: [3, CELL_ROW.pad] }),
    paint: listSheet, look: { fill: 'rgba(0,0,0,0)' } },
  { at: '.wb-rows', flex: true, scrolls: 'bar', box: { direction: 'row', wrap: true, alignContent: 'start',
    justify: 'center', gap: 0, shrink: 1, minHeight: 0 } },
  { at: '.wb-row', flex: true, hits: true, paint: cellPlate,
    box: () => ({ direction: 'column', justify: 'center', alignItems: 'stretch', width: CELL_ROW.w,
      height: rowHeight(), shrink: 0, gap: 1, padding: [2, 7], border: 0 }),
    look: { fill: 'rgba(0,0,0,0)' }, ring: 'rgba(0,0,0,0)', hover: { look: { fill: 'rgba(255,186,92,.2)' } } },
  { at: '.wb-row.off', look: { opacity: 0.5 }, hover: { look: { fill: 'rgba(0,0,0,0)' } } },
  { at: '.wb-row .wb-num', box: { margin: 0 }, text: () => ({ weight: 700, size: legible(14), color: CREAM, align: 'start' }) },
  { at: '.wb-does', text: () => ({ size: legible(12), line: 1.1, color: MUTED, align: 'start', whole: true }) },
  { at: '.wb-row.champion .wb-num', text: { color: NOTE } },
  { at: '.wb-row.wb-next', box: { width: CELL_ROW.auto } },
  { at: '.wb-row.wb-next', box: { direction: 'row', alignItems: 'center', gap: 6 } },
  { at: '.wb-says', flex: true, box: { direction: 'column', grow: 1, gap: 2 } },
  { at: '.wb-next .gd-mouse', picture: [15, 21] },
  { at: '.wb-next .gd-mouse', when: TOUCH, box: { display: 'none' } },
  { at: '.wb-next .wb-num', text: { color: NOTE } },
  { at: '.wb-wait', box: { shrink: 0, padding: [2, 6] }, text: { size: 13, line: 1.2, color: NOTE, align: 'start' } },
];

let tree: SheetTree | null = null;

/** The warband drawn by the engine from now on, the page's own out of sight. */
export function drawWarband(page: HTMLElement): void {
  if (tree) return;
  page.classList.toggle('kit-mirror', true);
  const room = new Panel(layer(LAYER), { position: 'absolute', inset: 0 }, {}, 'ui');
  tree = new SheetTree(page, SHEET, 'ui', room);
}

/** The cards, the row and the card it's over as they are now: laid out again where any changed. */
export function layWarband(now: typeof laid): void {
  if (JSON.stringify(now) === JSON.stringify({ ...now, ...laid })) return;
  Object.assign(laid, now);
  tree?.refresh();
}
