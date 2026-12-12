// The chess panel drawn by the engine (ui/kit's sheet; #973), rule for rule from `_chess.scss`: down the screen's right
// side with nothing dimmed (an upright screen's a sheet at its foot), its X in the corner beside the title, what
// stands, the four views in a row each with its key's cap (none on touch); before a game one list (someone to play,
// the stakes and what can be staked as cards edged in their rarity's colour, the one staked gold, under headings as
// the trade's); in a game a bar for each side (its colour's swatch, its name, its stake, a tag for whose move it is,
// a check or how it ended, the side to move edged in gold) round the moves in a frame, their sides named over them
// and each move's number in a column of its own (Kenneth: "And need better looking UI as well"); a pawn's promotion,
// what's said and the buttons, all alike, sharing their row. The page's `#chess` is `chess.ts`'s markup, written and
// listened to there. Sizes are px of the lobby's scale. Not drawn: a key cap's thicker foot.
import { SHORT, TOUCH, mediaQuery } from '../../controlsSheet';
import { HELP_TEXT } from '../../helpTextSheet';
import { drawModal, finger } from '../../modalSheet';
import { accent } from '../../diagFrame';
import { DANGER, FRAME, HIGHLIGHT, INK, INK_DIM, alpha } from '../../kit/theme';
import { colourOf } from '../../curioPictureSheet';
import { uiScales } from '../../scale';
import type { Sheet } from '../../kit/sheet';
import { PILL, PILL_INSET } from '../../kit/formControls';
import type { PanelStyle } from '../../../engine/ui';

/** an upright screen (`orientation: portrait`): a sheet at the foot */
const UPRIGHT = mediaQuery('(orientation: portrait)');
/** an upright phone (`(orientation: portrait) and (max-width: 600px)`): the parts smaller */
const PHONE = mediaQuery('(orientation: portrait) and (max-width: 600px)');
const GOLD = '#ffd27a';
const PALE = '#ffe7b0';
/** a Ghost level's name under its stop on the slider: its width (px), centred on the stop */
const STOP = 72;
/** a card's edge where it has no rarity (someone to play) */
const PLAIN = '#b9a27a';
/** the band the touch buttons take over a sideways screen's right side (css px: `padding-top: 58px`) */
const TOUCH_TOP = 58;
/** the panel's height while a game is on or just over, where the screen has room (px: `.ch-box.ch-game`) */
const GAME_HEIGHT = 620;
/** the panel's width made small (px) */
const SMALL_WIDTH = 250;
/** the moves' columns: the number's width, and the gap between columns */
const NUMBER_WIDTH = 34;
const COLUMN_GAP = 6;

/** A card's colour (`--rc`): its rarity's, else plain. */
const cardColour = (element: Element): string => {
  const c = colourOf(element, '--rc');
  return c === INK_DIM ? PLAIN : c;
};

/** Whether the panel stands under the touch buttons (touch, held sideways). */
const underButtons = (): boolean => TOUCH() && !UPRIGHT();

/** Whether the panel's parts are the smaller (a short screen, an upright phone). */
const small = (): boolean => SHORT() || PHONE();

/** The panel's box: its width, its most height and its margin, as the page's media queries have them. */
function panelBox(): PanelStyle {
  const k = uiScales.ui;
  const [w, h] = [innerWidth / k, innerHeight / k];
  if (PHONE()) return { width: Math.min(560, w - 16), maxHeight: h * 0.56, margin: 8, gap: 5, padding: [26, 12, 8, 12] };
  if (UPRIGHT()) return { width: Math.min(560, w - 16), maxHeight: h * 0.5, margin: 8, gap: 8, padding: [16, 20, 16, 20] };
  const top = underButtons() ? TOUCH_TOP / k : 0;
  if (SHORT()) {
    return { width: Math.min(400, w * 0.46), maxHeight: h - top - (top ? 16 : 12), margin: 6, gap: 4,
      padding: [26, 12, 8, 12] };
  }
  return { width: Math.min(400, w * 0.4), maxHeight: h - top - (top ? 16 : 24), margin: 12, gap: 8,
    padding: [16, 20, 16, 20] };
}

/** The panel's padding: its box's, the top a finger's room for the X on touch where the parts aren't the smaller. */
function boxPadding(): [number, number, number, number] {
  if (TOUCH() && !small()) return [finger(50), 20, 16, 20];
  return panelBox().padding as [number, number, number, number];
}

/** The X's side and its inset from the panel's top (px). */
const xSide = (): number => (TOUCH() ? finger(44) : 34);
const xTop = (): number => (TOUCH() ? 2 : 6);

/** The title's least height: down past the X beside it, so what's under the title stands clear of the X (on a
 *  phone the X is a finger's height, taller than the title's line, and the views' row ran under it). */
const titleLeast = (): number => Math.max(0, xTop() + xSide() + 4 - boxPadding()[0]);

/** The panel's height while a game is on (`.ch-box.ch-game`): an upright screen's sheet as tall as it may be, else
 *  `GAME_HEIGHT`, held to its most height as CSS holds a height to `max-height`. */
function gameHeight(): number {
  const h = innerHeight / uiScales.ui;
  if (PHONE()) return h * 0.56;
  if (UPRIGHT()) return h * 0.5;
  return GAME_HEIGHT;
}

/** The panel down the right side (a sheet at an upright screen's foot), nothing dimmed, its X, title and status. */
const PANEL: Sheet = [
  ...HELP_TEXT,
  { at: '#chess', hits: false, look: { fill: 'transparent' }, box: () => ({
    ...(UPRIGHT() ? { justify: 'end', alignItems: 'center' } : { justify: 'center', alignItems: 'end' }),
    padding: [underButtons() ? TOUCH_TOP / uiScales.ui : 0, 0, 0, 0] }) },
  { at: '.ch-box', hits: true, scrolls: false, box: () => ({ ...panelBox(), overflow: 'hidden', padding: boxPadding() }),
    text: { align: 'start' } },
  { at: '.ch-box.ch-game', box: () => ({ height: gameHeight() }) },
  {
    at: '.ch-x',
    flex: true,
    hits: true,
    box: () => {
      const side = xSide();
      return { position: 'absolute', inset: [xTop(), TOUCH() ? 4 : 8, 'auto', 'auto'], width: side,
        height: side, minWidth: 0, padding: [0, 0, 2, 0], border: 2, alignItems: 'center', justify: 'center' };
    },
    look: { fill: '#a3241c', border: '#4a120d', radius: 6, shadow: { blur: 6, y: 2, color: 'rgba(0,0,0,.45)' } },
    text: { size: 26, weight: 700, line: 1, color: '#fbf1d6', align: 'center' },
    hover: { look: { fill: '#c02c22' }, text: { color: '#fff' } },
  },
  // (the button that makes the panel small, beside the X and as big, quieter: Kenneth, "you should be able to minimzize
  // it or something, too in your way"; small, it's the one that makes it whole again)
  {
    at: '.ch-min',
    flex: true,
    hits: true,
    box: () => {
      const side = xSide();
      return { position: 'absolute', inset: [xTop(), (TOUCH() ? 4 : 8) + side + 6, 'auto', 'auto'], width: side,
        height: side, minWidth: 0, padding: [0, 0, 2, 0], border: 1, alignItems: 'center', justify: 'center' };
    },
    look: { fill: 'rgba(255,255,255,.06)', border: alpha(FRAME, 0.6), radius: 6 },
    text: { size: 24, weight: 700, line: 1, color: PALE, align: 'center' },
    hover: { look: { fill: alpha(GOLD, 0.14), border: GOLD } },
  },
  // (beside the X and the small button, clear of them, and as tall as the X reaches down)
  { at: '.ch-box .ch-title', box: () => ({ margin: [0, xSide() * 2 + (TOUCH() ? 10 : 16), 0, 0], minHeight: titleLeast(),
    shrink: 0 }),
    text: () => ({ size: small() ? 18 : 26, line: 1.1, align: 'start' }) },
  { at: '.ch-status', box: () => ({ margin: 0, shrink: 0, minHeight: (small() ? 13 : 14) * 1.35 * 2 }),
    text: () => ({ size: small() ? 13 : 14, line: 1.35, color: INK, align: 'start' }) },
  // (made small: its title, its two buttons and what stands, in a corner; the rest put away till it's made whole)
  { at: '.ch-box.ch-small', box: () => ({ height: 'auto', width: SMALL_WIDTH }) },
  { at: '.ch-box.ch-small > :not(.ch-x, .ch-min, .ch-title, .ch-status)', box: { display: 'none' } },
  { at: '.ch-box.ch-small .ch-status', box: { margin: 0, shrink: 0, minHeight: 0 } },
];

/** The camera's bar: a small camera drawn and "Camera" beside four views in a row, the one shown lit gold, each with
 *  its key's cap (Kenneth: "currently not obviuous that it changes camera views"). */
const VIEWS: Sheet = [
  { at: '.ch-cam', flex: true, box: () => ({ direction: 'row', alignItems: 'center', gap: small() ? 6 : 8,
    padding: [4, 4, 4, small() ? 6 : 8], border: 1, shrink: 0 }),
    look: { fill: 'rgba(0,0,0,.28)', border: alpha(FRAME, 0.45), radius: 6 } },
  { at: '.ch-cam-label', flex: true, box: { direction: 'row', alignItems: 'center', gap: 6, shrink: 0 },
    text: { face: 'display', weight: 700, size: 11, spacing: 1.5, upper: true, color: INK_DIM, whole: true } },
  { at: '.ch-cam-word', when: small, box: { display: 'none' } },
  // (the camera drawn: a gold body with its viewfinder's bump, a dark round lens ringed in gold with a glint, a flash)
  { at: '.ch-cam-icon', picture: [22, 17] },
  { at: '.ch-views', flex: true, box: { direction: 'row', gap: 4, grow: 1, shrink: 1, basis: 0, minWidth: 0 } },
  {
    at: '.ch-view',
    flex: true,
    hits: true,
    box: () => ({ direction: 'row', justify: 'center', alignItems: 'center', gap: 6, padding: [0, 4], border: 1,
      grow: 1, basis: 0, minWidth: 0, height: TOUCH() ? finger(44) : 32 }),
    look: { fill: 'rgba(255,255,255,.05)', border: alpha(FRAME, 0.4), radius: 4 },
    text: { size: 13, weight: 600, line: 1, color: PALE, align: 'center', whole: true },
    hover: { look: { fill: 'rgba(255,231,176,.12)', border: GOLD } },
  },
  { at: '.ch-view.on', look: { fill: alpha(GOLD, 0.3), border: GOLD, radius: 4 }, text: { color: '#fff6dc' }, ring: GOLD },
  { at: '.ch-key', flex: true, box: () => ({ display: TOUCH() ? 'none' : 'flex', minWidth: 15, height: 16,
    padding: [0, 3], border: 1, alignItems: 'center', justify: 'center', shrink: 0 }),
    look: { fill: 'rgba(0,0,0,.45)', border: alpha(FRAME, 0.6), radius: 3 },
    text: { size: 10, weight: 600, line: 1, color: PALE, align: 'center', whole: true } },
  { at: '.ch-view.on .ch-key', look: { fill: 'rgba(0,0,0,.35)', border: GOLD, radius: 3 } },
];

/** The list before a game: who to play, the stakes and what can be staked; scrolled past what the panel leaves. */
const LIST: Sheet = [
  { at: '.ch-list', flex: true, scrolls: true, box: { direction: 'column', gap: 6, overflow: 'scroll', minHeight: 0,
    shrink: 1, padding: 1 } },
  // (a heading, as the trade's: small capitals in the accent over a line)
  { at: '.ch-sub', box: { margin: [6, 0, 0, 0], padding: [0, 0, 3, 0], border: [0, 0, 1, 0], shrink: 0 },
    look: { border: alpha(FRAME, 0.35) },
    text: () => ({ face: 'display', weight: 700, size: 12, spacing: 2, upper: true, color: accent(), align: 'start' }) },
  { at: '.ch-sub:first-child', box: { margin: 0, padding: [0, 0, 3, 0], border: [0, 0, 1, 0], shrink: 0 } },
  { at: '.ch-none', box: { margin: 0, shrink: 0 }, text: { size: 13, italic: true, color: INK_DIM, align: 'start' } },
  {
    at: '.ch-card',
    flex: true,
    hits: true,
    box: () => ({ direction: 'column', gap: 2, padding: [6, 8], border: 1, minWidth: 0, shrink: 0,
      minHeight: TOUCH() ? finger(44) : 0, justify: 'center' }),
    look: (element) => ({ fill: 'rgba(255,255,255,.03)', border: alpha(cardColour(element), 0.5), radius: 3 }),
    text: { color: INK, align: 'start' },
    hover: { look: { fill: 'rgba(255,231,176,.08)' } },
  },
  { at: '.ch-card.on', look: { fill: alpha(GOLD, 0.12), border: GOLD, radius: 3 }, ring: GOLD },
  { at: '.ch-card.theirs', hover: { look: { fill: 'rgba(255,255,255,.03)' } } },
  { at: '.ch-name', text: (element) => ({ size: 14, line: 1.2, color: cardColour(element) === PLAIN ? PALE
    : cardColour(element), align: 'start' }) },
  { at: '.ch-what', text: { size: 12, color: INK_DIM, align: 'start' } },
  // (the Ghost's slider: the level picked named in its prize's colour, how hard and what it gives, and Play over a
  // long pill of a slider, each level named under its stop in its prize's colour, the one picked lit)
  { at: '.ch-ghost', flex: true, box: { direction: 'column', gap: 6, padding: [8, 12, 6, 12], border: 1, minWidth: 0,
    shrink: 0 },
    look: (element) => ({ fill: 'rgba(255,255,255,.03)', border: alpha(cardColour(element), 0.55), radius: 3 }) },
  { at: '.ch-ghost-head', flex: true, box: { direction: 'row', alignItems: 'center', gap: 10, minWidth: 0 } },
  { at: '.ch-ghost-said', flex: true, box: { direction: 'row', alignItems: 'baseline', gap: 8, wrap: true, minWidth: 0,
    grow: 1, shrink: 1, basis: 0 } },
  { at: '.ch-ghost-name', text: (element) => ({ face: 'display', weight: 700, size: 16, line: 1.2,
    color: cardColour(element), align: 'start' }) },
  { at: '.ch-ghost-what', text: { size: 12, color: INK, align: 'start' } },
  { at: '.ch-level', flex: true, hits: true, box: { direction: 'row', alignItems: 'center', minWidth: 0,
    height: PILL.high } },
  { at: '.ch-level input', box: { grow: 1, width: 'auto', minWidth: 0, height: PILL.high } },
  // (each name centred under its stop: the row reaching past the slider by a name's half less the knob's inset)
  { at: '.ch-stops', flex: true, box: { direction: 'row', justify: 'between', minWidth: 0,
    margin: [0, PILL_INSET - STOP / 2] } },
  { at: '.ch-stop', hits: true, box: () => ({ width: STOP, shrink: 0, padding: [2, 0],
    minHeight: TOUCH() ? finger(32) : 0 }),
    look: { fill: 'rgba(0,0,0,0)', radius: 3 },
    text: (element) => ({ size: 12, weight: 600, line: 1.2, align: 'center',
      color: alpha(colourOf(element, '--sc'), 0.6) }),
    hover: { look: { fill: 'rgba(255,231,176,.06)' } } },
  { at: '.ch-stop.on', text: (element) => ({ size: 12, weight: 800, line: 1.2, align: 'center',
    color: colourOf(element, '--sc') }) },
  { at: '.ch-ghost-play', box: () => ({ padding: [6, 18], shrink: 0, minHeight: TOUCH() ? finger(44) : 0 }),
    text: { size: 14, align: 'center' } },
];

/** A side's bar: its colour's swatch, its name and its stake, and a tag for whose move it is, a check, or how the
 *  game ended; the side to move edged in gold. */
const SIDES: Sheet = [
  { at: '.ch-side', flex: true, box: () => ({ direction: 'row', alignItems: 'center', gap: small() ? 8 : 10,
    padding: small() ? [4, 8] : [6, 10], border: 1, minWidth: 0, shrink: 0 }),
  look: { fill: 'rgba(255,255,255,.03)', border: alpha(FRAME, 0.35), radius: 3 } },
  { at: '.ch-side.on', look: { fill: alpha(GOLD, 0.08), border: GOLD, radius: 3 }, ring: GOLD },
  { at: '.ch-swatch', flex: true, box: { width: 18, height: 18, border: 1, shrink: 0 },
    look: { fill: ['#3a332c', '#0e0c0a'], border: '#000', radius: 9 } },
  { at: '.ch-swatch.w', look: { fill: ['#f4ecd8', '#cfc3a6'], border: '#000', radius: 9 } },
  { at: '.ch-swatch.b', look: { fill: ['#3a332c', '#0e0c0a'], border: alpha(FRAME, 0.7), radius: 9 } },
  { at: '.ch-who', flex: true, box: { direction: 'column', gap: 1, grow: 1, shrink: 1, basis: 0, minWidth: 0 } },
  // (a long name tag wraps at the bar's width, broken anywhere: `overflow-wrap: anywhere`)
  { at: '.ch-who-name', text: () => ({ face: 'display', weight: 700, size: SHORT() ? 14 : 15, line: 1.2, color: PALE,
    align: 'start', anywhere: true }) },
  { at: '.ch-who-stake', text: () => ({ size: SHORT() ? 11 : 12, line: 1.25, color: INK_DIM, align: 'start' }) },
  { at: '.ch-turn', box: { padding: [2, 8], border: 1, shrink: 0 },
    look: { fill: alpha(GOLD, 0.14), border: GOLD, radius: 10 },
    text: { face: 'body', weight: 700, size: 11, line: 1.3, spacing: 0.7, upper: true, color: GOLD, align: 'center',
      whole: true } },
  { at: '.ch-turn.check', look: { fill: alpha(DANGER, 0.15), border: DANGER, radius: 10 }, text: { color: DANGER } },
  { at: '.ch-turn.won', text: { color: HIGHLIGHT } },
  { at: '.ch-turn:is(.lost, .draw)', look: { fill: 'rgba(255,255,255,.04)', border: alpha(FRAME, 0.35), radius: 10 },
    text: { color: INK_DIM } },
];

/** The moves in a frame: their sides named over them, a row each (its number in a column of its own, white's and
 *  black's), every other row a shade lighter, the last move bright; the frame takes what the panel leaves. */
const MOVES: Sheet = [
  { at: '.ch-moves', flex: true, box: { direction: 'column', grow: 1, shrink: 1, minHeight: 0, border: 1,
    overflow: 'hidden' },
  look: { fill: 'rgba(0,0,0,.3)', border: alpha(FRAME, 0.35), radius: 3 } },
  { at: '.ch-head', flex: true, box: { direction: 'row', gap: COLUMN_GAP, padding: [5, 10, 4, 10], border: [0, 0, 1, 0],
    shrink: 0 },
  look: { border: alpha(FRAME, 0.45) },
  text: () => ({ face: 'display', weight: 700, size: 11, line: 1.3, spacing: 1.5, upper: true, color: accent(),
    align: 'start', whole: true }) },
  { at: '.ch-move-list', flex: true, scrolls: true, box: { direction: 'column', grow: 1, shrink: 1, minHeight: 0,
    overflow: 'scroll', padding: [2, 0] } },
  { at: '.ch-move-list > .ch-none', box: { margin: [6, 10] } },
  { at: '.ch-move', flex: true, box: { direction: 'row', gap: COLUMN_GAP, padding: [0, 10], shrink: 0 },
    text: { size: 14, line: 1.5, color: PALE, align: 'start', whole: true } },
  { at: '.ch-move:nth-child(even)', look: { fill: 'rgba(255,255,255,.035)' } },
  // (a column each side, sharing what the number leaves; the number's own width as its basis, which a basis of 0
  // left it none of, its words squeezed to nothing against white's move: "1f4")
  { at: ':is(.ch-move, .ch-head) > span', box: { grow: 1, shrink: 1, basis: 0, minWidth: 0 } },
  { at: ':is(.ch-move, .ch-head) > .ch-n', box: { grow: 0, shrink: 0, basis: NUMBER_WIDTH, width: NUMBER_WIDTH,
    minWidth: NUMBER_WIDTH } },
  { at: '.ch-move > .ch-n', text: { size: 14, line: 1.5, color: INK_DIM, align: 'end' } },
  { at: '.ch-last', text: { size: 14, line: 1.5, weight: 700, color: GOLD } },
];

/** A pawn's promotion, what's said and the buttons. */
const FOOT: Sheet = [
  { at: '.ch-promo', flex: true, box: { direction: 'row', wrap: true, alignItems: 'center', justify: 'center', gap: 6,
    shrink: 0 } },
  { at: '.ch-promo-said', text: { size: 13, color: INK_DIM } },
  { at: '.ch-pick', box: () => ({ minWidth: 0, padding: [6, 10], ...(TOUCH() ? { minHeight: finger(44) } : {}) }) },
  { at: '.ch-said', box: () => ({ margin: 0, shrink: 0, minHeight: (small() ? 13 : 14) * 1.35 }),
    text: () => ({ size: small() ? 13 : 14, line: 1.35, color: PALE, align: 'center' }) },
  // (the buttons alike, sharing the row as their words have it, a second row where they don't fit one)
  { at: '.ch-row', flex: true, box: () => ({ direction: 'row', wrap: true, justify: 'center', alignItems: 'center',
    gap: SHORT() ? 6 : 8, minHeight: 40, shrink: 0 }) },
  { at: '.ch-row .btn', box: { grow: 1, shrink: 1, padding: [9, 12] }, text: { size: 14, align: 'center' } },
  { at: '.ch-row .btn', when: TOUCH, box: () => ({ minHeight: finger(44) }) },
];

/** the popup of what a game won: its width at most, and how far down the screen its top stands (a share) (px) */
const WON_WIDTH = 460;
const WON_TOP = 0.14;
/** an icon's side in it (px) */
const WON_ICON = 48;

/** Where the popup of what a game won stands: in the middle of the room the panel leaves (beside it, or over it on an
 *  upright screen), its top a share down. */
function wonBox(): PanelStyle {
  const k = uiScales.ui;
  const [w, h] = [innerWidth / k, innerHeight / k];
  const panel = panelBox();
  const shown = !document.querySelector('#chess .ch-box.ch-small');
  const room = UPRIGHT() || !shown ? w : w - (panel.width as number) - (panel.margin as number) * 2;
  const width = Math.min(WON_WIDTH, room - 24);
  const tall = UPRIGHT() && shown ? h - (panel.maxHeight as number) - (panel.margin as number) : h;
  return { position: 'absolute', inset: [Math.max(12, tall * WON_TOP), 'auto', 'auto', Math.max(12, (room - width) / 2)],
    width, maxHeight: tall - 24, padding: [18, 22], gap: 10, alignItems: 'stretch' };
}

/** The popup of what a game won (Kenneth: "actually show a popup, where you get the gear, and you can hover over it
 *  to see it"): a title, who was beaten, each thing won as a card (its icon, its name in its rarity's colour and what
 *  it is, edged and glowing in that colour), a word that an item shows whole on the pointer over it, and Take it. */
const WON: Sheet = [
  { at: '.ch-won', hits: true, box: wonBox, text: { align: 'center' } },
  { at: '.ch-won-title', text: () => ({ face: 'display', weight: 700, size: small() ? 22 : 30, line: 1.1, color: GOLD,
    align: 'center', spacing: 1 }) },
  { at: '.ch-won-said', box: { margin: 0 }, text: { size: 14, line: 1.35, color: INK, align: 'center' } },
  { at: '.ch-won-items', flex: true, scrolls: true, box: { direction: 'column', gap: 8, overflow: 'scroll', minHeight: 0,
    shrink: 1, padding: 2 } },
  {
    at: '.ch-won-item',
    flex: true,
    hits: true,
    box: { direction: 'row', alignItems: 'center', gap: 12, padding: [8, 12], border: 1, minWidth: 0, shrink: 0 },
    look: (element) => {
      const c = cardColour(element);
      return { fill: alpha(c, 0.1), border: c, radius: 4, shadow: { blur: 14, y: 0, color: alpha(c, 0.45) } };
    },
    hover: { look: { fill: 'rgba(255,231,176,.1)' } },
  },
  { at: '.ch-won-icon', flex: true, box: { width: WON_ICON, height: WON_ICON, shrink: 0 } },
  { at: '.ch-won-icon svg', picture: [WON_ICON, WON_ICON] },
  // (a curio's: a round gem in its colour)
  { at: '.ch-won-icon.gem', box: { width: WON_ICON * 0.7, height: WON_ICON * 0.7, margin: WON_ICON * 0.15, border: 1 },
    look: (element) => {
      const c = cardColour(element.parentElement ?? element);
      return { fill: [alpha(c, 0.95), alpha(c, 0.35)], border: '#000', radius: WON_ICON * 0.35 };
    } },
  { at: '.ch-won-text', flex: true, box: { direction: 'column', gap: 2, grow: 1, shrink: 1, basis: 0, minWidth: 0 } },
  { at: '.ch-won-name', text: (element) => ({ face: 'display', weight: 700, size: 16, line: 1.2,
    color: cardColour(element), align: 'start', anywhere: true }) },
  { at: '.ch-won-what', text: { size: 12, line: 1.3, color: INK_DIM, align: 'start' } },
  { at: '.ch-won-hint', box: { margin: 0 }, text: { size: 12, italic: true, color: INK_DIM, align: 'center' } },
  { at: '.ch-won-row', flex: true, box: { direction: 'row', justify: 'center', minHeight: 40, shrink: 0 } },
  { at: '.ch-won-ok', box: () => ({ padding: [9, 28], ...(TOUCH() ? { minHeight: finger(44) } : {}) }),
    text: { size: 15, align: 'center' } },
];

/** The chess panel drawn by the engine from now on, the page's out of sight. */
export function drawChess(): void {
  drawModal('chess', [...PANEL, ...VIEWS, ...LIST, ...SIDES, ...MOVES, ...FOOT, ...WON]);
}

/** The panel's box on the screen as the sheet lays it out (css px), drawn or not yet: the room it leaves the view. */
export function chessBox(): { left: number; top: number } {
  const k = uiScales.ui;
  if (document.querySelector('#chess .ch-box.ch-small')) return { left: innerWidth, top: innerHeight };
  const box = panelBox();
  const width = (box.width as number) * k;
  const margin = (box.margin as number) * k;
  if (!UPRIGHT()) return { left: innerWidth - width - margin, top: 0 };
  return { left: 0, top: innerHeight - (box.maxHeight as number) * k - margin };
}
