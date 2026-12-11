// The war table's rows of the village's card drawn by the engine (ui/kit's sheet; #995): its card is the portal's page
// (ui/villageCard.ts, `#vcard[data-war="on"]`), made wider, its modes a row of tiles along its top; a timed mode's
// battleground and how it goes on one side and its best times on the other; a custom battle's field and rules on one
// side and the battle's host on the other, each under a heading; its steppers as the starting wave's, its foes as chips lit while they come, the
// line saying what the battle comes to under both. Read into the card's sheet (ui/villageCardPanel.ts `CARD`). On a
// narrow screen the two sides stack, and where the screen is short the card's middle scrolls, Begin always in sight.
// Sizes are px of the lobby's scale.
import type { Sheet } from './kit/sheet';
import { SHORT, SHORT_OR_UPRIGHT, TOUCH } from './controlsSheet';
import { accent } from './diagFrame';
import { FRAME, HIGHLIGHT, INK, INK_DIM, WELL, alpha } from './kit/theme';
import { uiScales } from './scale';

const CREAM = '#ffe7b0';
const NOTE = '#f0c88a';
/** a finger's height on touch (css px) */
const FINGER = 40;
/** the card's width with the war table's two sides, and a short screen's */
const WIDE = 680;
const WIDE_SHORT = 760;
/** each side's least width (px): narrower than two of them, the card stacks them */
const SIDE = 280;
/** what the card holds over and under its middle (its title and line, the modes' tiles, the battle's line, Begin,
 *  Leave; px) */
const AROUND = 300;
const AROUND_SHORT = 215;

/** the window's height in px of the lobby's scale */
const tall = (): number => innerHeight / uiScales.ui;

export const WAR_TABLE_SHEET: Sheet = [
  { at: '.vc-body, .vc-field', flex: true, box: { direction: 'column', gap: 12 } },
  { at: '#vcard[data-war="on"]', box: { width: WIDE } },
  {
    at: '#vcard[data-war="on"] .vc-body',
    scrolls: true,
    box: () => ({ direction: 'row', wrap: true, gap: [14, 24], alignItems: 'start', overflow: 'scroll', minHeight: 0,
      maxHeight: tall() - (SHORT() ? AROUND_SHORT : AROUND), padding: [0, 4, 0, 0] }),
  },
  { at: '#vcard[data-war="on"] :is(.vc-field, .war-host, .war-board)', box: { basis: SIDE, grow: 1, minWidth: 0, gap: 10 } },
  { at: '.war-host', flex: true, box: { direction: 'column' } },
  // the modes along the card's top, a tile each: its name, its line and the slot's best time on the battleground; the
  // one held lit, a guest's all dead (the host picks)
  { at: '#war-modes', flex: true, box: { direction: 'row', gap: 8, padding: [0, 0, 6, 0] } },
  {
    at: '.war-mode',
    flex: true,
    box: { direction: 'column', alignItems: 'start', gap: 2, basis: 0, grow: 1, minWidth: 0, padding: [8, 12], border: 1 },
    look: { fill: WELL, border: alpha(FRAME, 0.35), radius: 4 },
    text: { align: 'start' },
  },
  { at: '.war-mode.on', look: { fill: ['rgba(240,200,138,.2)', 'rgba(40,30,18,.8)'], border: 'rgba(240,200,138,.85)' } },
  { at: '.war-mode:not(:disabled)', hover: { look: { border: HIGHLIGHT }, text: { color: CREAM } } },
  { at: '.war-mode:disabled:not(.on)', look: { opacity: 0.5 } },
  { at: '.wm-name', text: { face: 'display', size: 17, color: INK, whole: true } },
  { at: '.war-mode.on .wm-name', text: { color: CREAM } },
  { at: '.wm-line', text: { size: 12, color: INK_DIM } },
  { at: '.wm-best', text: () => ({ size: 13, color: accent() }) },
  // the challenges (#981's): a chip each, two to a row, its name over its line and the slot's best clear; the one held
  // lit, those cleared their best in the accent
  { at: '.war-pick', flex: true, box: { direction: 'column', gap: 6, padding: [0, 0, 8, 0] } },
  { at: '#war-chals', flex: true, box: { direction: 'row', wrap: true, gap: 6 } },
  {
    at: '.war-chal',
    flex: true,
    box: { direction: 'column', alignItems: 'start', gap: 1, basis: '46%', grow: 1, minWidth: 0, padding: [5, 9], border: 1 },
    look: { fill: WELL, border: alpha(FRAME, 0.3), radius: 3 },
    text: { align: 'start' },
  },
  { at: '.war-chal.on', look: { fill: ['rgba(240,200,138,.2)', 'rgba(40,30,18,.8)'], border: 'rgba(240,200,138,.85)' } },
  { at: '.war-chal:not(:disabled)', hover: { look: { border: HIGHLIGHT }, text: { color: CREAM } } },
  { at: '.war-chal:disabled:not(.on)', look: { opacity: 0.55 } },
  { at: '.wc-name', text: { face: 'body', size: 14, color: INK, whole: true } },
  { at: '.war-chal.on .wc-name', text: { color: CREAM } },
  { at: '.wc-line', text: { size: 11, color: INK_DIM } },
  { at: '.wc-best', text: { size: 11, spacing: 1, upper: true, color: INK_DIM } },
  { at: '.war-chal.done .wc-best', text: () => ({ color: accent() }), after: { says: ' ✓', text: { color: '#8fd08a' } } },
  // a timed mode's sides: how it goes, a line each, and the save slot's best times, the best lit
  { at: '.war-how, #war-board, #war-lines, #war-rows', flex: true, box: { direction: 'column', gap: 6 } },
  { at: '#war-rows', box: { gap: 0 } },
  { at: '.wh-line', text: { size: 14, color: INK, align: 'start' }, before: { says: '•  ', text: { color: NOTE } } },
  {
    at: '.wb-row',
    flex: true,
    box: { direction: 'row', alignItems: 'center', gap: 10, padding: [6, 8], border: [0, 0, 1, 0] },
    look: { border: alpha(FRAME, 0.2) },
  },
  { at: '.wb-row.first', look: { fill: 'rgba(240,200,138,.12)', border: alpha(FRAME, 0.2) } },
  { at: '.wb-rank', box: { minWidth: 14 }, text: { face: 'display', size: 14, color: INK_DIM } },
  { at: '.wb-time', box: { minWidth: 58 }, text: { face: 'display', size: 18, color: CREAM, whole: true } },
  { at: '.wb-row.first .wb-time', text: () => ({ color: accent() }) },
  { at: '.wb-who', box: { grow: 1, minWidth: 0 }, text: { size: 13, color: INK, align: 'start' } },
  { at: '.wb-when', text: { size: 11, color: INK_DIM, align: 'end', whole: true } },
  { at: '.wb-none', box: { padding: [6, 0] }, text: { size: 14, italic: true, color: INK_DIM, align: 'start' } },
  // (each side's headings: small capitals in the accent, a hairline under them)
  {
    at: '.war-head',
    box: { padding: [0, 0, 4, 0], border: [0, 0, 1, 0] },
    look: { border: alpha(FRAME, 0.35) },
    text: () => ({ face: 'display', size: 13, spacing: 2, upper: true, color: accent(), align: 'start' }),
  },
  // the foes' and their might's steppers, as the starting wave's
  { at: '.war-step button', box: { padding: [5, 10] }, text: { size: 18, line: 1 } },
  { at: '.war-step button:disabled', look: { opacity: 0.35 }, hover: { text: { color: INK_DIM } } },
  {
    at: '#war-foes .wv-val, #war-might .wv-val',
    box: { minWidth: 124, padding: [6, 8], border: [0, 0, 0, 1], justify: 'center', alignItems: 'center' },
    look: { fill: WELL, border: alpha(FRAME, 0.35) },
    text: { size: 15, color: CREAM, align: 'center' },
  },
  { at: '.war-step .wv-val small', text: () => ({ color: accent() }) },
  { at: '#war-boss button', box: { maxWidth: 150, overflow: 'hidden' }, text: { whole: true } },
  { at: '.war-noboss', text: { size: 14, italic: true, color: INK_DIM } },
  // the battleground's foes: a chip each, two to a row, its name over its part in a wave; lit while it comes
  { at: '#war-roster', flex: true, box: { direction: 'row', wrap: true, gap: 6 } },
  {
    at: '.war-kind',
    flex: true,
    box: { direction: 'column', alignItems: 'start', gap: 1, basis: '46%', grow: 1, minWidth: 0, padding: [5, 9],
      border: 1 },
    look: { fill: WELL, border: alpha(FRAME, 0.3), radius: 3, opacity: 0.55 },
    text: { align: 'start' },
  },
  {
    at: '.war-kind.on',
    look: { fill: ['rgba(240,200,138,.16)', 'rgba(40,30,18,.75)'], border: 'rgba(240,200,138,.75)', opacity: 1 },
  },
  { at: '.war-kind:not(:disabled)', hover: { look: { border: HIGHLIGHT, opacity: 1 }, text: { color: CREAM } } },
  { at: '.wk-name', text: { face: 'body', size: 14, color: INK, whole: true } },
  { at: '.war-kind.on .wk-name', text: { color: CREAM }, after: { says: ' ✓', text: { color: '#8fd08a' } } },
  { at: '.wk-role', text: { size: 10, spacing: 1.2, upper: true, color: INK_DIM } },
  // what the battle comes to, over Begin
  { at: '#war-sum', text: { size: 14, color: NOTE, align: 'center' } },
  {
    at: '.war-kind, .war-chal, .war-step button, #war-champions button, #war-boss button, .war-mode',
    when: TOUCH,
    box: () => ({ minHeight: FINGER / uiScales.ui }),
  },
  // a phone held sideways: wider still, its line put away, each side closer packed
  { at: '#vcard[data-war="on"]', when: SHORT, box: { width: WIDE_SHORT } },
  { at: '#vcard[data-war="on"] .vc-sub', when: SHORT, box: { display: 'none' } },
  { at: '.wm-line, .wc-line', when: SHORT, box: { display: 'none' } },
  { at: '.war-mode', when: SHORT, box: { padding: [5, 10] } },
  { at: '#vcard[data-war="on"] .vc-body', when: SHORT, box: { gap: [8, 18] } },
  { at: '#vcard[data-war="on"] :is(.vc-field, .war-host, .war-board)', when: SHORT, box: { gap: 6 } },
  { at: '#vcard[data-war="on"] #btn-start', when: SHORT_OR_UPRIGHT, box: { padding: [10, 24] }, text: { size: 20 } },
];
