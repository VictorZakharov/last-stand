// The war table's rows of the village's card drawn by the engine (ui/kit's sheet; #995): its card is the portal's page
// (ui/villageCard.ts, `#vcard[data-war="on"]`), made wide, its modes a row of tiles along its top, each its mark in a
// medallion (ui/warTableIcons.ts). A timed mode's left side is its banner (its mark large, its name and line, three
// figures in their wells), the battleground and how it goes; the challenges' cards stand two to a row in a column of
// their own beside it; its board of five places, the first three by their medals and an open one faint, on the right.
// A custom battle's field and rules are on one side and the battle's host on the other, each under a heading; its
// steppers as the starting wave's, its foes as chips lit while they come, the line saying what the battle comes to
// under both. Read into the card's sheet (ui/villageCardPanel.ts `CARD`). On a narrow screen the sides stack, and
// where the screen is short the card's middle scrolls, Begin always in sight. From play: "Need better UI then that".
// Sizes are px of the lobby's scale.
import type { Sheet } from './kit/sheet';
import { SHORT, SHORT_OR_UPRIGHT, TOUCH } from './controlsSheet';
import { accent } from './diagFrame';
import { FRAME, HIGHLIGHT, INK, INK_DIM, WELL, alpha } from './kit/theme';
import type { PanelLook } from '../engine/ui';
import { uiScales } from './scale';

const CREAM = '#ffe7b0';
const NOTE = '#f0c88a';
/** a finger's height on touch (css px) */
const FINGER = 40;
/** the card's width with the war table's two sides, and a short screen's */
const WIDE = 900;
/** with the challenges' column beside the two sides */
const WIDE_THREE = 1000;
const WIDE_SHORT = 900;
/** each side's least width (px): narrower than two of them, the card stacks them; the challenges' column wider, its
 *  cards two to a row */
const SIDE = 250;
const PICK = 320;
/** what the card holds over and under its middle (its title and line, the modes' tiles, the battle's line, Begin,
 *  Leave; px) */
const AROUND = 390;
const AROUND_SHORT = 215;

/** the window's height in px of the lobby's scale */
const tall = (): number => innerHeight / uiScales.ui;

/** a round medallion an icon sits in: dark bronze lit from above, a gold rim */
const MEDAL: PanelLook = { fill: ['#4a3a26', '#0c0a0a'], radial: { y: 0.3, stop: 0.85 }, border: alpha(FRAME, 0.65) };
/** the medallion of the one held: its rim lit, a glow round it */
const MEDAL_LIT: PanelLook = { fill: ['#6a5230', '#120d08'], radial: { y: 0.3, stop: 0.85 }, border: HIGHLIGHT,
  shadow: { blur: 14, color: 'rgba(240,190,90,.45)' } };
/** a tile or card at rest, and the one held: warm from its top, its frame gold and glowing */
const TILE: PanelLook = { fill: ['rgba(40,31,22,.92)', 'rgba(11,10,10,.94)'], border: alpha(FRAME, 0.4), radius: 4 };
const TILE_ON: PanelLook = { fill: ['rgba(122,86,38,.6)', 'rgba(28,21,14,.95)'], border: 'rgba(240,200,138,.9)', radius: 4,
  shadow: { blur: 18, color: 'rgba(240,190,90,.32)' } };
/** a cleared challenge's green */
const CLEARED = '#8fd08a';
/** the board's first three places' medals: gold, silver and bronze, each its fill, rim and number's colour */
const MEDALS: readonly [string, string, string, string][] = [
  ['#f6d27a', '#9a6a20', '#ffe9b8', '#2a1a06'],
  ['#e8e8ee', '#82848e', '#ffffff', '#1c1c22'],
  ['#e3a46c', '#7a4622', '#ffcfa0', '#2a1406'],
];

export const WAR_TABLE_SHEET: Sheet = [
  { at: '.vc-body, .vc-field', flex: true, box: { direction: 'column', gap: 12 } },
  { at: '#vcard[data-war="on"]', box: { width: WIDE } },
  { at: '#vcard[data-war="on"][data-mode="challenge"]', box: { width: WIDE_THREE } },
  {
    at: '#vcard[data-war="on"] .vc-body',
    scrolls: true,
    box: () => ({ direction: 'row', wrap: true, gap: [14, 22], alignItems: 'start', overflow: 'scroll', minHeight: 0,
      maxHeight: tall() - (SHORT() ? AROUND_SHORT : AROUND), padding: [0, 4, 0, 0] }),
  },
  { at: '#vcard[data-war="on"] :is(.vc-field, .war-host, .war-board)', box: { basis: SIDE, grow: 1, minWidth: 0, gap: 10 } },
  { at: '#vcard[data-war="on"] .war-pick', box: { basis: PICK, grow: 1.3, minWidth: 0 } },
  { at: '.war-host', flex: true, box: { direction: 'column' } },
  // the modes along the card's top, a tile each: its mark in a medallion beside its name, its line and the slot's
  // best time on the battleground; the one held lit and glowing, a guest's all dead (the host picks)
  { at: '#war-modes', flex: true, box: { direction: 'row', gap: 10, padding: [2, 0, 8, 0] } },
  {
    at: '.war-mode',
    flex: true,
    box: { direction: 'row', alignItems: 'center', gap: 10, basis: 0, grow: 1, minWidth: 0, padding: [10, 12], border: 1 },
    look: TILE,
    text: { align: 'start' },
  },
  { at: '.war-mode.on', look: TILE_ON, ring: 'rgba(255,230,170,.16)' },
  { at: '.war-mode:not(:disabled)', hover: { look: { border: HIGHLIGHT }, text: { color: CREAM } } },
  { at: '.war-mode:disabled:not(.on)', look: { opacity: 0.5 } },
  {
    at: '.wm-icon',
    flex: true,
    box: { width: 38, height: 38, shrink: 0, border: 1, alignItems: 'center', justify: 'center' },
    look: { ...MEDAL, radius: 19 },
  },
  { at: '.war-mode.on .wm-icon', look: { ...MEDAL_LIT, radius: 19 } },
  { at: '.wm-icon svg', picture: [22, 22] },
  { at: '.wm-text', flex: true, box: { direction: 'column', alignItems: 'start', gap: 1, grow: 1, minWidth: 0 } },
  { at: '.wm-name', text: { face: 'display', size: 16, color: INK, whole: true } },
  { at: '.war-mode.on .wm-name', text: { color: CREAM, shadows: [{ x: 0, y: 0, blur: 8, color: alpha('#f0be5a', 0.45) }] } },
  { at: '.wm-line', text: { size: 11, color: INK_DIM } },
  { at: '.wm-best', box: { margin: [2, 0, 0, 0] }, text: () => ({ size: 12, color: accent() }) },
  // a timed mode's banner, over its side: its mark (the challenge's) in a large medallion, its kind, name and line,
  // then three figures in their wells: the best, what it takes, how much is held
  {
    at: '.war-feature',
    flex: true,
    box: { direction: 'column', gap: 12, padding: [14, 14, 12, 14], border: 1 },
    look: { fill: ['rgba(92,64,30,.42)', 'rgba(14,11,10,.9)'], radial: { y: 0, stop: 1 }, border: alpha(FRAME, 0.55),
      radius: 4 },
    ring: 'rgba(255,230,170,.1)',
  },
  { at: '.wf-top', flex: true, box: { direction: 'row', alignItems: 'center', gap: 14 } },
  {
    at: '.wf-icon',
    flex: true,
    box: { width: 58, height: 58, shrink: 0, border: 1, alignItems: 'center', justify: 'center' },
    look: { ...MEDAL_LIT, radius: 29 },
  },
  { at: '.wf-icon svg', picture: [34, 34] },
  { at: '.wf-text', flex: true, box: { direction: 'column', alignItems: 'start', gap: 2, grow: 1, minWidth: 0 } },
  { at: '.wf-kicker', text: () => ({ size: 10, spacing: 2, upper: true, color: accent() }) },
  { at: '.wf-name', text: { face: 'display', size: 23, color: CREAM, line: 1.1,
    shadows: [{ x: 0, y: 0, blur: 10, color: alpha('#f0be5a', 0.4) }] } },
  { at: '.wf-line', text: { size: 13, italic: true, color: NOTE } },
  { at: '.wf-stats', flex: true, box: { direction: 'row', gap: 6 } },
  {
    at: '.wf-stat',
    flex: true,
    box: { direction: 'column', alignItems: 'center', gap: 2, basis: 0, grow: 1, minWidth: 0, padding: [7, 4], border: 1 },
    look: { fill: ['rgba(0,0,0,.5)', 'rgba(0,0,0,.3)'], border: alpha(FRAME, 0.3), radius: 3 },
  },
  { at: '.ws-val', text: { face: 'display', size: 17, color: CREAM, align: 'center', whole: true } },
  { at: '.ws-label', text: { size: 9, spacing: 1, upper: true, color: INK_DIM, align: 'center' } },
  // the challenges (#981's): a card each, two to a row, its mark in a medallion beside its name, its line and the
  // slot's best clear; the one held lit and glowing, those cleared rimmed in green, their best in the accent
  { at: '.war-pick', flex: true, box: { direction: 'column', gap: 10 } },
  { at: '#war-chals', flex: true, box: { direction: 'row', wrap: true, gap: 6 } },
  {
    at: '.war-chal',
    flex: true,
    box: { direction: 'row', alignItems: 'center', gap: 9, basis: '46%', grow: 1, minWidth: 0, padding: [5, 9], border: 1 },
    look: TILE,
    text: { align: 'start' },
  },
  { at: '.war-chal.done', look: { ...TILE, border: alpha(CLEARED, 0.5) } },
  { at: '.war-chal.on', look: TILE_ON, ring: 'rgba(255,230,170,.16)' },
  { at: '.war-chal:not(:disabled)', hover: { look: { border: HIGHLIGHT }, text: { color: CREAM } } },
  { at: '.war-chal:disabled:not(.on)', look: { opacity: 0.55 } },
  {
    at: '.wc-icon',
    flex: true,
    box: { width: 32, height: 32, shrink: 0, border: 1, alignItems: 'center', justify: 'center' },
    look: { ...MEDAL, radius: 16 },
  },
  { at: '.war-chal.done .wc-icon', look: { ...MEDAL, border: alpha(CLEARED, 0.8), radius: 16 } },
  { at: '.war-chal.on .wc-icon', look: { ...MEDAL_LIT, radius: 16 } },
  { at: '.wc-icon svg', picture: [19, 19] },
  { at: '.wc-text', flex: true, box: { direction: 'column', alignItems: 'start', gap: 1, grow: 1, minWidth: 0 } },
  { at: '.wc-name', text: { face: 'body', size: 14, weight: 600, color: INK, whole: true } },
  { at: '.war-chal.on .wc-name', text: { color: CREAM } },
  { at: '.wc-line', text: { size: 11, color: INK_DIM } },
  { at: '.wc-best', text: { size: 10, spacing: 1, upper: true, color: alpha(INK_DIM, 0.8) } },
  { at: '.war-chal.done .wc-best', text: () => ({ color: accent() }), after: { says: ' ✓', text: { color: CLEARED } } },
  // a timed mode's sides: how it goes, a line each by a diamond, and the save slot's best times: five places always,
  // the first three by their medals, an open one faint
  { at: '.war-how, #war-board, #war-lines', flex: true, box: { direction: 'column', gap: 7 } },
  { at: '#war-board', box: { gap: 10 } },
  { at: '.wh-line', text: { size: 13, color: INK, align: 'start' }, before: { says: '◆  ', text: { size: 9, color: NOTE } } },
  // three columns leave the field's narrower, so a challenge's rules sit a touch tighter and all four show unscrolled
  { at: '#vcard[data-mode="challenge"] .vc-field', box: { gap: 8 } },
  { at: '#vcard[data-mode="challenge"] .war-how', box: { gap: 4 } },
  { at: '#vcard[data-mode="challenge"] .wh-line', text: { size: 12 } },
  {
    at: '#war-rows',
    flex: true,
    box: { direction: 'column', gap: 0, border: 1 },
    look: { fill: ['rgba(0,0,0,.42)', 'rgba(0,0,0,.25)'], border: alpha(FRAME, 0.35), radius: 4 },
  },
  {
    at: '.wb-row',
    flex: true,
    box: { direction: 'row', alignItems: 'center', gap: 10, padding: [8, 10], border: [0, 0, 1, 0] },
    look: { border: alpha(FRAME, 0.18) },
  },
  { at: '.wb-row:last-child', box: { border: 0 } },
  // (under Challenges the board shares its column with Hollis's reward, so its rows sit closer, and the card keeps
  // clear of the place's name over the screen's top)
  { at: '#vcard[data-mode="challenge"] .wb-row', box: { padding: [2, 10] } },
  { at: '#vcard[data-war="on"][data-mode="challenge"] .vc-sub', box: { display: 'none' } },
  { at: '.wb-row.first', look: { fill: ['rgba(240,200,138,.16)', 'rgba(240,200,138,.04)'], border: alpha(FRAME, 0.18) } },
  { at: '.wb-row.open', look: { opacity: 0.5, border: alpha(FRAME, 0.18) } },
  {
    at: '.wb-rank',
    flex: true,
    box: { width: 24, height: 24, shrink: 0, border: 1, alignItems: 'center', justify: 'center' },
    look: { fill: WELL, border: alpha(FRAME, 0.45), radius: 12 },
    text: { face: 'display', size: 12, color: INK_DIM, align: 'center' },
  },
  ...MEDALS.map(([top, bottom, rim, ink], i): Sheet[number] => ({
    at: `.wb-row.r${i + 1} .wb-rank`,
    look: { fill: [top, bottom], border: rim, radius: 12 },
    text: { face: 'display', size: 12, weight: 700, color: ink, align: 'center' },
  })),
  { at: '.wb-time', box: { minWidth: 58 }, text: { face: 'display', size: 18, color: CREAM, whole: true } },
  { at: '.wb-row.first .wb-time', text: () => ({ color: accent() }) },
  { at: '.wb-row.open .wb-time', text: { color: INK_DIM } },
  { at: '.wb-who', box: { grow: 1, minWidth: 0 }, text: { size: 13, color: INK, align: 'start' } },
  { at: '.wb-row.open .wb-who', text: { italic: true, color: INK_DIM } },
  { at: '.wb-when', text: { size: 11, color: INK_DIM, align: 'end', whole: true } },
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
  { at: '.wm-line, .wc-line, .wf-line', when: SHORT, box: { display: 'none' } },
  { at: '.war-mode', when: SHORT, box: { padding: [5, 10] } },
  { at: '#vcard[data-war="on"] .vc-body', when: SHORT, box: { gap: [8, 18] } },
  { at: '#vcard[data-war="on"] :is(.vc-field, .war-host, .war-board)', when: SHORT, box: { gap: 6 } },
  { at: '#vcard[data-war="on"] #btn-start', when: SHORT_OR_UPRIGHT, box: { padding: [10, 24] }, text: { size: 20 } },
];
