// How to play drawn by the engine (ui/kit's sheet; #973), rule for rule from `styles/_modals.scss`: the notice board's
// tutorial and its stations, the controls (`controlsHelpSheet.ts`: the keyboard and the mouse, or on touch their
// list) beside the rules (`helpTextSheet.ts`), one column on a narrow window, and its buttons at the box's right. The
// dialog is `menus.ts`'s markup, written and bound there as before. Sizes are px of the lobby's scale.
import { CONTROLS_HELP } from './controlsHelpSheet';
import { KEYCAPS } from './dialogArt';
import { mouseInlay } from './pauseArt';
import { HELP_TEXT } from './helpTextSheet';
import { windowShare } from './modalSheet';
import { accent } from './diagFrame';
import type { Sheet } from './kit/sheet';

/** the diagrams' gap from the rules, and a station's tick's green */
const COLUMNS_GAP = 24;
/** the box's width (px of the lobby's scale) and its padding across, both sides (`.modal-box`'s 26 px) */
const BOX_WIDTH = 960;
const BOX_PADDING = 2 * 26;
/** the room the keyboard at its full width needs beside the rules: its 11.5 keys of 46 px and its edge's 84, the
 *  gap, and 240 px of rules (`_modals.scss`'s container query) */
const BESIDE_NEEDS = 46 * 11.5 + 84 + COLUMNS_GAP + 240;
/**
 * A box too narrow for the diagrams beside the rules, by the box's own width (main's `@container`, #1024): by the
 * window's (720 px), an upright tablet's 820 kept the keyboard whole and left the rules a sliver past the box's edge
 * (`lab ui --states help --screen 820x1180@2`).
 */
const NARROW_HELP = (): boolean => Math.min(BOX_WIDTH, windowShare(0.94).w) - BOX_PADDING < BESIDE_NEEDS;
const DONE = '#8fae7c';
/** the actions' row narrow enough to put the link under the buttons (`@container (max-width: 860px)` on the row,
 *  the box's width inside its padding), and the room its line takes there (13 px text, a touch's finger aside) */
const NARROW_ACTIONS = (): boolean => Math.min(BOX_WIDTH, windowShare(0.94).w) - BOX_PADDING <= 860;
const LINK_LINE = 22;

export const HELP: Sheet = [
  ...CONTROLS_HELP,
  ...KEYCAPS,
  { at: '.ms svg', box: { display: 'none' } },
  { at: '.ms', paint: mouseInlay },
  ...HELP_TEXT,
  { at: '#help .modal-box:has(.diagrams)', box: { width: BOX_WIDTH } },
  // a box held to the window's height scrolls its columns alone: its title, the tutorial and its buttons stay in it
  // whole. Scrolled as a whole, a box the window cut short stood its buttons on its bottom border, its padding there
  // gone (#957's review: How to play at 1920x957)
  { at: '#help .modal-box', scrolls: false, box: { overflow: 'hidden' } },
  // the diagrams beside the rules (`grid-template-columns: auto 1fr`), one over the other when narrow; on touch, the
  // list over the rules as blocks
  { at: '.help-cols', flex: true, scrolls: true, box: { direction: 'column', shrink: 1, minHeight: 0,
    overflow: 'scroll' } },
  { at: '.help-cols:has(.diagrams)', box: () => (NARROW_HELP()
    ? { direction: 'column', gap: COLUMNS_GAP, alignItems: 'stretch' }
    : { direction: 'row', gap: COLUMNS_GAP, alignItems: 'center' }) },
  { at: '.help-cols:has(.diagrams) > .controls-help', box: { shrink: 0 } },
  { at: '.help-cols:has(.diagrams) > .help-text', box: { grow: 1, basis: 0, minWidth: 0 } },
  // the tutorial: its lead, then its stations in a row that wraps
  { at: '.help-tour', flex: true, box: { direction: 'column', margin: [0, 0, 14, 0], padding: [10, 14], border: 1 },
    look: { fill: 'rgba(0,0,0,.25)', border: 'rgba(232,217,180,.25)', radius: 6 }, text: { align: 'start' } },
  { at: '.ht-lead', text: { size: 15, line: 1.4 } },
  { at: '.ht-stations', flex: true, box: { direction: 'row', wrap: true, gap: [22, 4], margin: [8, 0, 0, 0],
    alignItems: 'baseline' }, text: { size: 14 } },
  { at: '.ht-station', flex: true, box: { direction: 'row', gap: 7, alignItems: 'baseline' }, text: { whole: true } },
  { at: '.ht-station b', text: () => ({ face: 'display', color: accent() }) },
  { at: '.ht-station i', text: { italic: false, color: DONE } },
  // its buttons, Got it at the right, the link to the game's source at the left (`_github.scss`); in a narrow box (an
  // upright tablet's) the link on a line of its own under the buttons, which beside it wrapped their words: CSS moves
  // it there by `order`, which the kit hasn't got, so it stands at the row's foot in the room left for it
  { at: '.help-actions', flex: true, box: () => ({ direction: 'row', wrap: true, justify: 'end', alignItems: 'center',
    gap: [12, 4], padding: NARROW_ACTIONS() ? [0, 0, LINK_LINE, 0] : 0 }) },
  { at: '.help-actions .help-gh', box: () => (NARROW_ACTIONS()
    ? { position: 'absolute', inset: ['auto', 'auto', 0, 0], padding: [0, 4] }
    : { position: 'relative', inset: 'auto', margin: [0, 'auto', 0, 0], padding: [0, 4] }), text: { size: 13 } },
];
