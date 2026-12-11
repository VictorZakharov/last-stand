// The Trials' card drawn by the engine (ui/kit's sheet; #973), rule for rule from `_trials.scss`: the Waking Stone's
// card in the modals' frame, cold blue for the stone's light, its picture (the page's inline SVG, drawn), the class's
// trial, what waits below, what it earns, the note that one is under way, and Begin and Leave (a finger's height on
// touch). The page's `#trials` is `trials.ts`'s markup, written and listened to there as before. Sizes are px of the
// lobby's scale.
import { SHORT, TOUCH } from '../../controlsSheet';
import { accent } from '../../diagFrame';
import { drawModal, finger, windowShare } from '../../modalSheet';
import { INK, INK_DIM } from '../../kit/theme';
import type { Sheet } from '../../kit/sheet';

/** the stone's cold blue, for the card's ring and its kicker */
const STONE_BLUE = 'rgba(111,216,255,.75)';
/** the picture's size (px), and on a short screen */
const ART: [number, number] = [300, 180];
const ART_SHORT: [number, number] = [150, 90];
/** the card's width (px), at most the window's less a margin */
const WIDTH = 440;

const CARD: Sheet = [
  { at: '#trials .tr-box', box: () => ({ width: Math.min(WIDTH, windowShare(1).w - 24), alignItems: 'center',
    gap: SHORT() ? 4 : 8, padding: SHORT() ? [10, 26] : [22, 26] }), ring: STONE_BLUE },
  { at: '.tr-kicker', text: { face: 'display', weight: 700, size: 13, line: 1.2, spacing: 2, upper: true,
    color: '#8fe4ff' } },
  { at: '.tr-art', picture: () => (SHORT() ? ART_SHORT : ART),
    box: () => ({ width: (SHORT() ? ART_SHORT : ART)[0], height: (SHORT() ? ART_SHORT : ART)[1] }) },
  { at: '.tr-name', text: () => ({ face: 'display', weight: 900, size: 22, line: 1.15, color: accent() }) },
  { at: '.tr-says', text: () => ({ size: SHORT() ? 13 : 15, line: 1.4, color: INK, align: 'center' }) },
  { at: '.tr-who', text: { size: 13, line: 1.4, italic: true, color: INK_DIM, align: 'center' } },
  { at: '.tr-earn', text: { face: 'body', weight: 600, size: 13, line: 1.35, color: '#9fffe8', align: 'center' } },
  { at: '.tr-shut', box: { margin: [2, 0, 0, 0], padding: [6, 10], border: 1 },
    look: { fill: 'rgba(20,40,52,.6)', border: 'rgba(111,216,255,.4)', radius: 3 },
    text: { size: 13, line: 1.35, color: '#cfefff', align: 'center' } },
  { at: '.tr-buttons', flex: true, box: { direction: 'row', gap: 10, justify: 'center', margin: [6, 0, 0, 0],
    shrink: 0 } },
  { at: '.tr-buttons .btn', box: () => ({ minWidth: 140, minHeight: TOUCH() ? finger(44) : undefined }) },
];

/** The Trials' card drawn by the engine from now on, the page's own out of sight. */
export function drawTrials(): void {
  drawModal('trials', CARD);
}
