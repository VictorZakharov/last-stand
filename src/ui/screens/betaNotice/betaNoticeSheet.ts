// A word about a beta feature drawn by the engine (ui/kit's sheet; #973), rule for rule from `_betaNotice.scss`: the
// modal, what the feature is, where it's switched on or off, and its one or two buttons, side by side while they fit.
// It's `betaNotice.ts`'s markup, written and listened to there. Sizes are px of the lobby's scale.
import { SHORT, TOUCH } from '../../controlsSheet';
import { DIALOG_ART } from '../../dialogArt';
import { HELP_TEXT } from '../../helpTextSheet';
import { ACCENT, INK } from '../../kit/theme';
import { drawModal, finger, windowShare } from '../../modalSheet';
import type { Sheet } from '../../kit/sheet';

const NOTICE: Sheet = [
  ...HELP_TEXT,
  ...DIALOG_ART,
  { at: '#beta-notice .bn-box', box: () => ({ width: Math.min(500, windowShare(0.94).w), gap: SHORT() ? 6 : 10,
    padding: SHORT() ? [14, 18] : [22, 26] }) },
  { at: '#beta-notice .sm-title', when: SHORT, text: { size: 24 } },
  { at: '#beta-notice .bn-what', text: { size: 17, line: 1.4, color: INK, align: 'center' } },
  { at: '#beta-notice .bn-where', text: { size: 16, line: 1.4, color: ACCENT, align: 'center' } },
  { at: '#beta-notice .bn-way', text: { whole: true } },
  { at: '#beta-notice .bn-buttons', flex: true, box: { direction: 'row', wrap: true, gap: 10, justify: 'center',
    margin: [4, 0, 0, 0] } },
  { at: '#beta-notice .bn-buttons .btn', box: () => ({ grow: 1, shrink: 1, basis: 170, maxWidth: 240,
    minHeight: TOUCH() ? finger(44) : undefined }) },
];

/** The window drawn by the engine from now on, the page's own out of sight. */
export function drawBetaNotice(): void {
  drawModal('beta-notice', NOTICE);
}
