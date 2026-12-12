// The war table's challenges' reward card drawn by the engine (ui/kit's sheet), under the board of best times in the
// Challenges' right column (ui/warReward.ts writes it): the Marshal's Medallion's picture beside its kicker, name and
// count, the line on how it's won, a pip for each challenge (lit green as it's cleared, all gold once it waits on
// Hollis or is his). The count says how many are cleared and left, or where to go now. In the war table's own look
// (ui/warTableSheet.ts), read into the village card's sheet after it (ui/villageCardPanel.ts). Sizes are px of the
// lobby's scale.
import type { Sheet } from './kit/sheet';
import { SHORT } from './controlsSheet';
import { accent } from './diagFrame';
import { FRAME, WELL, alpha } from './kit/theme';

const CREAM = '#ffe7b0';
const NOTE = '#f0c88a';
/** a cleared challenge's green, as the war table's */
const CLEARED = '#8fd08a';
/** the medallion's picture (px: its own drawing's middle, the disc and its bale and drop) */
const ICON: [number, number] = [40, 48];

export const WAR_REWARD_SHEET: Sheet = [
  {
    at: '#war-reward',
    flex: true,
    box: { direction: 'column', gap: 6, padding: [8, 12], border: 1, margin: [2, 0, 0, 0] },
    look: { fill: ['rgba(92,64,30,.42)', 'rgba(14,11,10,.9)'], radial: { y: 0, stop: 1 }, border: alpha(FRAME, 0.55),
      radius: 4 },
    ring: 'rgba(255,230,170,.1)',
  },
  // (waiting on Hollis: its frame lit and glowing as a held tile's)
  { at: '#war-reward.ready', look: { fill: ['rgba(122,86,38,.6)', 'rgba(28,21,14,.95)'], border: 'rgba(240,200,138,.9)',
    radius: 4, shadow: { blur: 18, color: 'rgba(240,190,90,.32)' } } },
  { at: '.wr-top', flex: true, box: { direction: 'row', alignItems: 'center', gap: 10 } },
  { at: '.wr-icon', flex: true, box: { width: ICON[0], height: ICON[1], shrink: 0, alignItems: 'center', justify: 'center' } },
  { at: '.wr-icon svg', picture: ICON },
  { at: '.wr-text', flex: true, box: { direction: 'column', alignItems: 'start', gap: 1, grow: 1, minWidth: 0 } },
  { at: '.wr-kicker', text: () => ({ size: 10, spacing: 2, upper: true, color: accent() }) },
  { at: '.wr-name', text: { face: 'display', size: 16, color: CREAM, line: 1.15,
    shadows: [{ x: 0, y: 0, blur: 10, color: alpha('#f0be5a', 0.4) }] } },
  { at: '.wr-line', text: { size: 12, line: 1.35, italic: true, color: NOTE, align: 'start' } },
  // (a pip a challenge, in a row across the card)
  { at: '.wr-pips', flex: true, box: { direction: 'row', gap: 3 } },
  { at: '.wr-pip', box: { height: 6, basis: 0, grow: 1, minWidth: 0, border: 1 },
    look: { fill: WELL, border: alpha(FRAME, 0.35), radius: 3 } },
  { at: '.wr-pip.on', look: { fill: CLEARED, border: alpha(CLEARED, 0.9), radius: 3 } },
  { at: '#war-reward:is(.ready, .done) .wr-pip', look: { fill: ['#f6d27a', '#b07a28'], border: '#ffe9b8', radius: 3 } },
  { at: '.wr-count', box: { margin: [2, 0, 0, 0] }, text: { face: 'display', size: 13, color: CREAM, align: 'start' } },
  { at: '#war-reward.ready .wr-count', text: () => ({ color: accent(),
    shadows: [{ x: 0, y: 0, blur: 8, color: alpha('#f0be5a', 0.5) }] }) },
  { at: '#war-reward.done .wr-count', text: { color: CLEARED } },
  { at: '.wr-line', when: SHORT, box: { display: 'none' } },
  { at: '#war-reward', when: SHORT, box: { gap: 5, padding: [6, 10] } },
];
