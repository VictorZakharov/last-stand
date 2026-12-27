// The chess panel drawn by the engine (ui/kit's sheet; #973), rule for rule from `_chess.scss`: down the screen's right
// side with nothing dimmed (an upright screen's a sheet at its foot), its X in the corner beside the title, what
// stands, the six views in a row each with its key's cap (none on touch); before a game one list (someone to play,
// the stakes and what can be staked as cards edged in their rarity's colour, the one staked gold, under headings as
// the trade's); in a game a bar for each side (its colour's swatch, its name, its stake, a tag for whose move it is,
// a check or how it ended, the side to move edged in gold) round the moves in a frame, their sides named over them
// and each move's number in a column of its own (Kenneth: "And need better looking UI as well"); a pawn's promotion,
// what's said and the buttons, all alike, sharing their row. The page's `#chess` is `chess.ts`'s markup, written and
// listened to there. Sizes are px of the lobby's scale. Not drawn: a key cap's thicker foot.
import { SHORT, TOUCH, mediaQuery } from '../../controlsSheet';
import { HELP_TEXT } from '../../helpTextSheet';
import { bevel, bindingMarks, boundTabs, warmEdge } from '../../pauseArt';
import { orderButton, selection } from '../../warTableTrim';
import { choiceFace } from './chessMenu';
import { drawToast, inWindow } from '../../toastSheet';
import { POPUP_LOOK } from '../../popupLook';
import { MODE_ICONS } from '../../warTableIcons';
import { drawModal, finger, typedAbove } from '../../modalSheet';
import { accent } from '../../diagFrame';
import { DANGER, FRAME, HIGHLIGHT, INK, INK_DIM, alpha } from '../../kit/theme';
import { colourOf } from '../../curioPictureSheet';
import { uiScales } from '../../scale';
import { underOthers } from '../../topMiddle';
import type { Sheet } from '../../kit/sheet';
import { PILL, PILL_INSET } from '../../kit/formControls';
import type { PanelStyle } from '../../../engine/ui';
import { hasKept } from '../../domCache';

const STOP = 52;

/** an upright screen (`orientation: portrait`): a sheet at the foot */
const UPRIGHT = mediaQuery('(orientation: portrait)');
/** an upright phone (`(orientation: portrait) and (max-width: 600px)`): the parts smaller */
const PHONE = mediaQuery('(orientation: portrait) and (max-width: 600px)');
const GOLD = '#d5b886';
const PALE = '#e5d3b2';
/** a card's edge where it has no rarity (someone to play) */
const PLAIN = '#b9a27a';
/** the band the touch buttons take over a sideways screen's right side (css px: `padding-top: 58px`) */
const TOUCH_TOP = 58;
/** the panel's height while a game is on or just over, where the screen has room (px: `.ch-box.ch-game`) */
const GAME_HEIGHT = 420;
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
  return { width: Math.min(360, w * 0.4), maxHeight: h - top - (top ? 16 : 24), margin: 12, gap: 7,
    padding: [12, 14, 12, 14] };
}

/** The panel's padding: its box's, the top a finger's room for the X on touch where the parts aren't the smaller. */
function boxPadding(): [number, number, number, number] {
  const padding = panelBox().padding as [number, number, number, number];
  if (TOUCH() && !small()) padding[0] = finger(50);
  return padding;
}

/** The X's side and its inset from the panel's top (px). */
const xSide = (): number => (TOUCH() ? finger(44) : 34);
const xTop = (): number => (TOUCH() ? 5 : 9);

/** The title's least height: down past the X beside it, so what's under the title stands clear of the X (on a
 *  phone the X is a finger's height, taller than the title's line, and the views' row ran under it). */
const titleLeast = (): number => Math.max(0, xTop() + xSide() + 4 - boxPadding()[0]);

/** The panel's height while a game is on (`.ch-box.ch-game`): an upright screen's sheet as tall as it may be, else
 *  `GAME_HEIGHT`, held to its most height as CSS holds a height to `max-height`. */
function gameHeight(): number {
  const h = innerHeight / uiScales.ui;
  // Keep the move history scrollable without filling the lower half of a phone.
  if (UPRIGHT()) return Math.min(h * (PHONE() ? .56 : .5), Math.max(GAME_HEIGHT, h * .38));
  return GAME_HEIGHT;
}

/** The panel down the right side (a sheet at an upright screen's foot), nothing dimmed, its X, title and status. */
const PANEL: Sheet = [
  ...HELP_TEXT,
  { at: '#chess', hits: false, look: { fill: 'transparent' }, box: () => ({
    ...(UPRIGHT() ? { justify: 'end', alignItems: 'center' } : { justify: 'center', alignItems: 'end' }),
    padding: [underButtons() ? TOUCH_TOP / uiScales.ui : 0, 0, 0, 0] }) },
  { at: '.ch-box', hits: true, scrolls: false, box: () => ({ ...panelBox(), overflow: 'hidden', padding: boxPadding() }),
    ring: () => '', marks: bindingMarks,
    look: { fill: ['#21150c', '#0c0806'], radial: { y: 0, stop: .6 }, border: '#090604', radius: 15, shadow: { blur: 20, y: 6, color: 'rgba(0,0,0,.65)' } },
    text: { align: 'start' } },
  { at: '.ch-box.ch-game', box: () => ({ height: gameHeight() }) },
  {
    at: '.ch-x, .ch-pause',
    flex: true,
    hits: true,
    box: () => {
      const side = xSide();
      return { position: 'absolute', inset: [xTop(), TOUCH() ? 8 : 12, 'auto', 'auto'], width: side,
        height: side, minWidth: 0, padding: [0, 0, 2, 0], border: 2, alignItems: 'center', justify: 'center' };
    },
    look: { fill: 'transparent', border: 'transparent' },
    text: { size: 26, weight: 700, line: 1, color: '#fbf1d6', align: 'center' },
    hover: { look: { fill: '#602916' }, text: { color: '#fff' } },
  },
  // (the button that makes the panel small, beside the X and as big, quieter: Kenneth, "you should be able to minimzize
  // it or something, too in your way"; small, it's the one that makes it whole again)
  {
    at: '.ch-min',
    flex: true,
    hits: true,
    box: () => {
      const side = xSide();
      return { position: 'absolute', inset: [xTop(), (TOUCH() ? 8 : 12) + side + 6, 'auto', 'auto'], width: side,
        height: side, minWidth: 0, padding: [0, 0, 2, 0], border: 1, alignItems: 'center', justify: 'center' };
    },
    look: { fill: 'transparent', border: 'transparent' },
    text: { size: 24, weight: 700, line: 1, color: PALE, align: 'center' },
    hover: { look: { fill: alpha(GOLD, 0.14), border: GOLD } },
  },
  // (beside the X and the small button, clear of them, and as tall as the X reaches down)
  { at: '.ch-eye', flex: true, hits: true, box: () => ({
    position: 'absolute', inset: [xTop(), (TOUCH() ? 8 : 12) + (xSide() + 6) * 2, 'auto', 'auto'],
    width: xSide(), height: xSide(), minWidth: 0, border: 1, padding: 0, justify: 'center', alignItems: 'center',
  }), look: { fill: 'transparent', border: 'transparent' }, hover: { look: { border: GOLD } } },
  { at: '.ch-pause svg', picture: [20, 20], box: { width: 20, height: 20 } },
  { at: '.ch-eye[aria-expanded="true"]', look: { fill: '#50402c', border: GOLD } },
  { at: '.ch-eye svg', picture: [22, 22], box: { width: 22, height: 22 } },
  { at: '.ch-box .ch-title', box: () => ({ margin: [0, xSide() * 3 + (TOUCH() ? 20 : 26), 0, 0], minHeight: titleLeast(),
    shrink: 0 }),
    text: () => ({ size: small() ? 19 : 23, spacing: .9, line: 1.1, color: PALE, align: 'start' }) },
  { at: '.ch-status', box: { margin: 0, shrink: 0 },
    text: () => ({ size: small() ? 13 : 14, line: 1.35, color: INK, align: 'start' }) },
  // (made small: its title, its two buttons and what stands, in a corner; the rest put away till it's made whole)
  { at: '.ch-box.ch-playing .ch-title', box: () => ({ margin: [0, xSide() * 4 + (TOUCH() ? 26 : 32), 0, 0] }) },
  { at: '.ch-box.ch-small', box: () => ({ height: 'auto', width: SMALL_WIDTH }) },
  { at: '.ch-box.ch-small .ch-title', box: () => ({ margin: [0, xSide() * 2 + 12, 0, 0] }) },
  { at: '.ch-box.ch-small > :not(.ch-x, .ch-pause, .ch-min, .ch-title, .ch-status)', box: { display: 'none' } },
  { at: '.ch-box.ch-small .ch-status', box: { margin: 0, shrink: 0, minHeight: 0 } },
];

/** Reactions take the panel's place, keeping the board visible on narrow screens too. */
const REACTIONS: Sheet = [
  { at: '.ch-react', hits: true, flex: true, box: () => ({
    position: 'absolute', inset: [xTop(), (TOUCH() ? 8 : 12) + (xSide() + 6) * 3, 'auto', 'auto'],
    width: xSide(), height: xSide(), padding: 0, border: 1, justify: 'center', alignItems: 'center' }),
    look: { border: alpha(GOLD, 0.55), fill: ['#49321b', '#251a10'], radius: 6 },
    hover: { look: { fill: '#63421d', border: GOLD } } },
  { at: '.ch-react svg', picture: [22, 22], box: { width: 22, height: 22 } },
  { at: '.ch-react.off', hits: false, look: { opacity: 0.36 } },
  { at: '.ch-picker', hits: true, box: () => ({ ...panelBox(), padding: small() ? 8 : 15, gap: small() ? 5 : 9 }),
    look: { fill: ['#291e13', '#100e10'], border: '#a67c43', radius: 8,
      shadow: { blur: 18, y: 6, color: 'rgba(0,0,0,.6)' } } },
  { at: '.ch-emote-title', text: () => ({ weight: 700, size: PHONE() ? 21 : 16, color: GOLD, align: 'center', spacing: .5 }) },
  { at: '.ch-preview', flex: true, box: { direction: 'row', justify: 'center', alignItems: 'center', gap: 9, shrink: 0 } },
  { at: '.ch-reaction-cam', hits: true, box: () => ({ width: PHONE() ? 84 : 56, minHeight: TOUCH() || PHONE() ? finger(44) : 28,
      border: 1, padding: [3, 6], justify: 'center' }),
    text: () => ({ weight: 700, size: PHONE() ? 20 : 15, color: PALE, align: 'center' }),
    look: { radius: 14, border: '#916e40', fill: '#32261c' }, hover: { look: { border: GOLD } } },
  { at: '.ch-reaction-cam.on', text: { color: '#24180b' }, look: { fill: GOLD, border: PALE } },
  { at: '.ch-still', text: { color: '#a6ddd4' } },
  { at: '.ch-gestures', flex: true, box: { direction: 'row', gap: 7, alignItems: 'stretch', shrink: 0 } },
  { at: '.ch-gesture', flex: true, hits: true,
    box: () => ({ direction: 'column', alignItems: 'center', justify: 'center', height: PHONE() ? 106 : SHORT() ? 66 : 88,
      grow: 1, basis: 0, minWidth: 0, gap: 2, border: 1, padding: 2 }),
    look: { fill: ['#44301e', '#211911'], border: '#916e40', radius: 5 },
    text: { face: 'display', weight: 700, size: 14, line: 1.1, color: PALE, align: 'center' },
    hover: { look: { fill: ['#674724', '#362210'], border: GOLD } } },
  { at: '.ch-reactions .ch-gesture', look: { fill: ['#213534', '#121f20'], border: '#547e79' },
    hover: { look: { fill: ['#30504d', '#1b3333'], border: '#a6ddd4' } } },
  { at: '.ch-gesture .em-icon', picture: () => PHONE() ? [48, 48] : SHORT() ? [26, 26] : [42, 42],
    box: () => ({ width: PHONE() ? 48 : SHORT() ? 26 : 42, height: PHONE() ? 48 : SHORT() ? 26 : 42 }) },
  { at: '.ch-cam-state', text: () => ({ face: 'body', size: PHONE() ? 16 : 12, color: GOLD, align: 'center' }) },
  { at: '.ch-reactions .ch-cam-state', text: { color: '#a6ddd4' } },
  { at: '.ch-back', box: () => ({ padding: [7, 10], minHeight: TOUCH() || PHONE() ? finger(44) : 34 }),
    text: { size: 14, align: 'center' } },
  { at: '.ch-gesture, .ch-back', when: PHONE, text: { size: 20 } },
];

/** The camera's bar: six views in a row, the one shown lit gold, each with
 *  its key's cap (Kenneth: "currently not obviuous that it changes camera views"). */
const VIEWS: Sheet = [
  { at: '.ch-cam', flex: true, box: () => ({ direction: 'row', alignItems: 'center', gap: small() ? 6 : 8,
    padding: [4, 4, 4, small() ? 6 : 8], border: 1, shrink: 0 }),
    look: { fill: 'rgba(0,0,0,.28)', border: alpha(FRAME, 0.45), radius: 6 } },
  { at: '.ch-views', flex: true, box: { direction: 'row', gap: 3, grow: 1, shrink: 1, basis: 0, minWidth: 0 } },
  {
    at: '.ch-view',
    flex: true,
    hits: true,
    box: () => ({ direction: 'row', justify: 'center', alignItems: 'center', gap: 2, padding: [0, 1], border: 1,
      grow: 1, basis: 0, minWidth: 0, height: TOUCH() ? finger(44) : 32 }),
    look: { fill: 'rgba(255,255,255,.05)', border: alpha(FRAME, 0.4), radius: 4 },
    text: { size: 12, weight: 600, line: 1, color: PALE, align: 'center', whole: true },
    hover: { look: { fill: 'rgba(255,231,176,.12)', border: GOLD } },
  },
  { at: '.ch-view[data-view="opponent"]', box: { grow: 1.75 } },
  { at: '.ch-view.on', look: { fill: ['#deccad', '#ae9065'], border: GOLD, radius: 4 }, text: { color: '#271706' } },
  { at: '.ch-key', flex: true, box: () => ({ display: TOUCH() || innerWidth / uiScales.ui < 895 ? 'none' : 'flex', minWidth: 12, height: 16,
    padding: [0, 3], border: 1, alignItems: 'center', justify: 'center', shrink: 0 }),
    look: { fill: 'rgba(0,0,0,.45)', border: alpha(FRAME, 0.6), radius: 3 },
    text: { size: 10, weight: 600, line: 1, color: PALE, align: 'center', whole: true } },
  { at: '.ch-view.on .ch-key', look: { fill: 'rgba(0,0,0,.35)', border: GOLD, radius: 3 } },
];

const TABLE: Sheet = [
  ...boundTabs,
  { at: '.ch-modes', flex: true, box: { direction: 'row', shrink: 0, gap: 0, padding: 0, margin: [4, 0, 3, 0] },
    look: { fill: 'transparent' } },
  { at: '.ch-mode', flex: true, hits: true, box: () => ({ minWidth: 0, grow: 1, basis: 0, height: TOUCH() ? finger(44) : 39,
    justify: 'center', alignItems: 'center', padding: 0, border: 0 }),
    text: { face: 'display', color: '#cbb89b', size: 15, weight: 600, align: 'center' }, hover: { text: { color: PALE } } },
  { at: '.ch-mode.active',
    text: { color: '#f3daaa' } },
  { at: '.ch-card.ch-action', box: () => ({ direction: 'row', alignItems: 'center', gap: small() ? 8 : 12,
    padding: [9, 12], border: 0, minHeight: 67 }), paint: choiceFace, look: { fill: 'transparent' },
    hover: { look: { fill: 'transparent' } } },
  { at: '.ch-action svg', picture: [48, 48], box: { width: 48, height: 48, shrink: 0 } },
  { at: '.ch-action .ch-arrow', picture: [12, 20], box: { width: 12, height: 20, shrink: 0 } },
  { at: '.ch-copy', flex: true, box: { direction: 'column', grow: 1, shrink: 1, basis: 0, minWidth: 0, gap: 3 } },
  { at: '.ch-copy .ch-name', text: { size: 18, color: '#ead2a7', align: 'start' } },
  { at: '.ch-copy .ch-what', text: { size: 14, color: '#c2b39f', align: 'start' } },
  { at: '.ch-seat', flex: true, box: { direction: 'row', padding: [5, 8], gap: 9, border: [0, 0, 0, 2],
    minHeight: 34, alignItems: 'center', shrink: 0 }, look: { fill: 'transparent', border: 'transparent' } },
  { at: '.ch-seat svg', picture: [22, 24], box: { width: 22, height: 24, shrink: 0 } },
  { at: '.ch-active', paint: selection, look: { border: GOLD } },
  { at: '.ch-army', box: { width: 92, shrink: 0 },
    text: e => ({ face: 'display', color: cardColour(e.parentElement!), size: 15, weight: 700, align: 'start' }) },
  { at: '.ch-person', box: { grow: 1, shrink: 1, minWidth: 0, basis: 0 }, text: { color: INK, size: 14, align: 'start' } },
  { at: '.ch-badge', text: { color: '#bcaf9c', size: 12, align: 'end', upper: true, spacing: 1 } },
  { at: '.ch-active .ch-badge', text: { color: GOLD, weight: 700 } },
  { at: '.ch-out .ch-person', text: { color: '#989592' } },
  { at: '.ch-out .ch-badge', text: { color: '#bab8b6', weight: 700 } },
];

/** The list before a game: who to play, the stakes and what can be staked; scrolled past what the panel leaves. */
const LIST: Sheet = [
  { at: '.ch-profile', flex: true, scrolls: true, box: { direction: 'column', minHeight: 0, shrink: 1, overflow: 'scroll' } },
  { at: '.ch-ratings', hits: true, flex: true,
    box: () => ({ direction: 'row', alignItems: 'center', gap: 8, border: 1, padding: [5, 9], minHeight: TOUCH() ? finger(44) : 34, shrink: 0 }),
    look: { fill: [alpha(GOLD, 0.09), alpha(GOLD, 0.02)], border: alpha(FRAME, 0.55), radius: 5 },
    hover: { look: { border: GOLD } }, text: { size: 14, color: PALE, weight: 700 } },
  { at: '.ch-local', box: { shrink: 0 } },
  { at: '.ch-public', box: { grow: 1, shrink: 1, basis: 0, minWidth: 0 },
    text: { size: 13, align: 'end', color: INK } },
  { at: '.ch-change', box: { shrink: 0 }, text: { color: GOLD, size: 14, weight: 700 } },
  { at: '.ch-editor', flex: true, box: { direction: 'column', gap: 7, padding: 2, shrink: 0 } },
  { at: '.ch-label', text: { size: 15, weight: 700, color: PALE } },
  { at: '.ch-editor input', hits: true, box: () => ({ height: TOUCH() ? finger(44) : 36, border: 1, padding: [0, 9] }),
    look: { fill: '#0d0a09', border: FRAME, radius: 4 }, text: { size: 16, color: INK, align: 'start' } },
  { at: '.ch-feedback', text: { color: '#ffaf86', size: 13 } },
  { at: '.ch-actions', flex: true, box: { direction: 'row', gap: 5 } },
  { at: '.ch-actions .btn', box: () => ({ minHeight: TOUCH() ? finger(44) : 34, padding: [4, 3], grow: 1, minWidth: 0 }),
    text: { size: 13, align: 'center' } },
  { at: '.ch-help', text: { color: INK_DIM, size: 13, line: 1.25 } },
  { at: '.ch-proof', text: { color: PALE, size: 14, line: 1.3 } },
  { at: '.ch-editing .ch-list, .ch-editing .ch-cam, .ch-editing .ch-row', box: { display: 'none' } },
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
    look: (element) => ({ fill: [alpha(cardColour(element), 0.12), 'rgba(0,0,0,.2)'], border: alpha(cardColour(element), 0.52), radius: 5 }),
    text: { color: INK, align: 'start' },
    hover: { look: { fill: 'rgba(255,231,176,.08)' } },
  },
  { at: '.ch-card.on', look: { fill: alpha(GOLD, 0.12), border: GOLD, radius: 3 }, ring: GOLD },
  { at: '.ch-card.theirs', hover: { look: { fill: 'rgba(255,255,255,.03)' } } },
  { at: '.ch-name', text: { face: 'display', weight: 700, size: 16, line: 1.25, color: PALE, align: 'start' } },
  { at: '.ch-what', text: { size: 13, color: INK, align: 'start' } },
  { at: '.ch-reward', box: { margin: [3, 0, 0, 0] },
    text: element => ({ size: 14, weight: 700, color: cardColour(element), align: 'start' }) },
  // The Wisp's practice slider, with estimated ratings under the four stops.
  { at: '.ch-ghost', flex: true, box: { direction: 'column', gap: 2, padding: [5, 14, 3, 14], border: 1, minWidth: 0,
    shrink: 0 },
    look: (element) => ({ fill: 'rgba(255,255,255,.03)', border: alpha(cardColour(element), 0.55), radius: 3 }) },
  { at: '.ch-ghost-head', flex: true, box: { direction: 'row', alignItems: 'center', gap: 10, minWidth: 0 } },
  { at: '.ch-ghost-said', flex: true, box: { direction: 'row', alignItems: 'baseline', gap: 8, wrap: true, minWidth: 0,
    grow: 1, shrink: 1, basis: 0 } },
  { at: '.ch-ghost-name', text: (element) => ({ face: 'display', weight: 700, size: 16, line: 1.2,
    color: cardColour(element), align: 'start' }) },
  { at: '.ch-ghost-what', text: { size: 11, color: INK, align: 'start' } },
  { at: '.ch-level', flex: true, hits: true, box: { direction: 'row', alignItems: 'center', minWidth: 0,
    height: PILL.high } },
  { at: '.ch-level input', box: { grow: 1, width: 'auto', minWidth: 0, height: PILL.high } },
  // (each name centred under its stop: the row reaching past the slider by a name's half less the knob's inset)
  { at: '.ch-stops', flex: true, box: { direction: 'row', justify: 'between', minWidth: 0,
    margin: [0, PILL_INSET - STOP / 2] } },
  { at: '.ch-stop', hits: true, flex: true, box: () => ({ direction: 'column', justify: 'center', width: STOP, shrink: 0, padding: [2, 0],
    minHeight: TOUCH() ? finger(32) : 0 }),
    look: { fill: 'rgba(0,0,0,0)', radius: 3 },
    text: (element) => ({ size: 11, weight: 600, line: 1.2, align: 'center',
      color: alpha(colourOf(element, '--sc'), 0.8) }),
    hover: { look: { fill: 'rgba(255,231,176,.06)' } } },
  { at: '.ch-stop.on', text: (element) => ({ size: 11, weight: 800, line: 1.2, align: 'center',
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
  { at: '.ch-side.on', paint: selection, look: { fill: 'transparent', border: 'transparent' } },
  { at: '.ch-swatch', flex: true, box: { width: 18, height: 18, border: 1, shrink: 0 },
    look: { fill: ['#3a332c', '#0e0c0a'], border: '#000', radius: 9 } },
  { at: '.ch-swatch.w', look: { fill: ['#f4ecd8', '#cfc3a6'], border: '#000', radius: 9 } },
  { at: '.ch-swatch.b', look: { fill: ['#3a332c', '#0e0c0a'], border: alpha(FRAME, 0.7), radius: 9 } },
  { at: '.ch-who', flex: true, box: { direction: 'column', gap: 1, grow: 1, shrink: 1, basis: 0, minWidth: 0 } },
  // (a long name tag wraps at the bar's width, broken anywhere: `overflow-wrap: anywhere`)
  { at: '.ch-who-name', text: () => ({ face: 'display', weight: 700, size: SHORT() ? 14 : 15, line: 1.2, color: PALE,
    align: 'start', anywhere: true }) },
  { at: '.ch-personal', text: () => ({ size: small() ? 11 : 12, line: 1.25, color: PALE, align: 'start' }) },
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
  look: { fill: alpha(GOLD, 0.075), border: alpha(FRAME, 0.45) },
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
  { at: '.ch-said:empty', box: { display: 'none' } },
  // (the buttons alike, sharing the row as their words have it, a second row where they don't fit one)
  { at: '.ch-row', flex: true, box: () => ({ direction: 'row', wrap: true, justify: 'center', alignItems: 'center',
    gap: SHORT() ? 6 : 8, minHeight: 40, shrink: 0 }) },
  { at: '.ch-row .btn', box: { grow: 1, shrink: 1, padding: [8, 8] }, text: { size: 14, align: 'center' } },
  { at: '#chess .btn', paint: bevel, marks: warmEdge, ring: () => '', look: { radius: 6 } },
  { at: '#chess .btn:not(.primary, .danger)', look: { fill: ['#241b10', '#0c0906'] } },
  { at: '#chess .btn.primary', paint: orderButton, look: { fill: 'transparent', border: 'transparent' }, text: { color: PALE } },
  { at: '.ch-row .btn', when: TOUCH, box: () => ({ minHeight: finger(44) }) },
];

const WON_WIDTH = 460;
const WON_ICON = 48;

/** Size the reward list to the viewport. Its height varies with the number of items and wrapped names. */
function wonBox(): PanelStyle {
  const k = uiScales.ui;
  return { width: Math.min(WON_WIDTH, innerWidth / k - 24), maxHeight: innerHeight / k - 24,
    padding: small() ? [10, 12] : [16, 22], gap: small() ? 5 : 8, alignItems: 'center' };
}

/** The popup of what a game won (Kenneth: "actually show a popup, where you get the gear, and you can hover over it
 *  to see it"): a title, who was beaten, each thing won as a card (its icon, its name in its rarity's colour and what
 *  it is, edged in that colour), a hint for inspecting the stats, and Done. */
const WON: Sheet = [
  // The Game Over sheet can stay alongside the prize only when the two won't intersect.
  { at: '.ch-box.ch-prize-open', when: () => UPRIGHT() || chessBox().left < (innerWidth + WON_WIDTH * uiScales.ui) / 2 + 8,
    box: { display: 'none' } },
  { at: '.ch-won-layer', flex: true, hits: false,
    box: { position: 'absolute', inset: 0, direction: 'column', alignItems: 'center', justify: 'center' } },
  { at: '.ch-won', hits: true, marks: bindingMarks, ring: () => '', box: wonBox, text: { align: 'center' } },
  { at: '.ch-won-title', text: () => ({ face: 'display', weight: 700, size: small() ? 22 : 30, line: 1.1, color: GOLD,
    align: 'center', spacing: 1 }) },
  { at: '.ch-lost .ch-won-title', text: { color: '#da9b8f' } },
  { at: '.ch-won-said', box: { margin: 0 }, text: { size: 15, line: 1.3, color: INK, align: 'center', anywhere: true } },
  { at: '.ch-won-items', flex: true, scrolls: true, box: { alignSelf: 'stretch', direction: 'column', gap: 8, overflow: 'scroll', minHeight: 0,
    shrink: 1, padding: 2 } },
  {
    at: '.ch-won-item',
    flex: true,
    hits: true,
    box: { direction: 'row', alignItems: 'center', gap: 12, padding: [8, 12], border: 1, minWidth: 0, shrink: 0 },
    look: (element) => {
      const c = cardColour(element);
      return { fill: [alpha(c, 0.1), alpha(c, 0.035)], border: c, radius: 4 };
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
  { at: '.ch-won-text', flex: true, box: { direction: 'column', alignItems: 'start', gap: 3, grow: 1, shrink: 1, basis: 0, minWidth: 0 } },
  { at: '.ch-won-name', text: (element) => ({ face: 'display', weight: 700, size: 16, line: 1.2,
    color: cardColour(element), align: 'start', anywhere: true }) },
  { at: '.ch-won-what', text: { size: 14, line: 1.3, color: INK, align: 'start' } },
  { at: '.ch-won-hint', box: { margin: 0 }, text: { size: 13, color: INK_DIM, align: 'center' } },
  { at: '.ch-won-row', flex: true, box: { direction: 'row', justify: 'center', minHeight: 40, shrink: 0 } },
  { at: '.ch-won-ok', box: () => ({ padding: [9, 28], ...(TOUCH() ? { minHeight: finger(44) } : {}) }),
    text: { size: 15, align: 'center' } },
];

/** The chess panel drawn by the engine from now on, the page's out of sight. */
export function drawChess(): void {
  document.getElementById('ch-arrival')!.insertAdjacentHTML('afterbegin', MODE_ICONS.survival);
  drawToast({
    id: 'ch-arrival', z: 37, top: underOthers('ch-arrival', 16), here: el => !hasKept(el, 'hidden'),
    sheet: [
      { at: '#ch-arrival', hits: false, flex: true, marks: bindingMarks,
        box: () => ({ direction: 'row', alignItems: 'center', gap: 10, padding: [10, 16], border: 1, maxWidth: inWindow(24) }),
        look: POPUP_LOOK },
      { at: '#ch-arrival svg', picture: [22, 22], box: { width: 22, height: 22, shrink: 0 } },
      { at: '#ch-arrival span', box: { shrink: 1 }, text: { size: 16, weight: 600, color: PALE, align: 'center' } },
    ],
  });
  drawModal('chess', [...PANEL, ...VIEWS, ...LIST, ...TABLE, ...SIDES, ...MOVES, ...FOOT, ...REACTIONS, ...WON, ...typedAbove('chess')]);
}

/** The panel's box on the screen as the sheet lays it out (css px), drawn or not yet: the room it leaves the view. */
export function chessBox(): { left: number; top: number } {
  const k = uiScales.ui;
  if (document.querySelector('#chess .ch-box.ch-small')) return { left: innerWidth, top: innerHeight };
  const box = panelBox();
  const width = (box.width as number) * k;
  const margin = (box.margin as number) * k;
  if (!UPRIGHT()) return { left: innerWidth - width - margin, top: 0 };
  const height = document.querySelector('#chess .ch-box.ch-game') ? gameHeight() : box.maxHeight as number;
  return { left: 0, top: innerHeight - height * k - margin };
}
