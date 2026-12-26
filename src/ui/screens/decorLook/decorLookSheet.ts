// The price card beside Odo's stand, or below it on an upright screen. The shot uses the same margins.
import { SHORT, TOUCH, mediaQuery } from '../../controlsSheet';
import { FRAME, INK, INK_DIM, alpha } from '../../kit/theme';
import { drawModal, finger } from '../../modalSheet';
import { uiScales } from '../../scale';
import { TAG } from '../decor/decorSheet';
import { DIALOG_ART } from '../../dialogArt';

const upright = mediaQuery('(orientation: portrait)');
const margin = 14;
const width = (): number => Math.min(420, innerWidth / uiScales.ui * (upright() ? 0.92 : 0.44));
const top = (): number => TOUCH() && !upright() ? finger(58) : 0;

/** Fraction of the screen kept for the card, including a margin around the frame. */
export function cardSpace(): { side: number; foot: number } {
  return upright()
    ? { side: 0, foot: Math.min(0.48, 360 * uiScales.ui / innerHeight) }
    : { side: (width() + 2 * margin) * uiScales.ui / innerWidth, foot: 0 };
}

/** Draw the details with the same price tag as the buying screen. */
export function drawDecorLook(): void {
  drawModal('decor-look', [
    ...TAG,
    ...DIALOG_ART,
    { at: '#decor-look', hits: false, look: { fill: 'transparent' }, box: () => ({
      justify: upright() ? 'end' : 'center', alignItems: upright() ? 'center' : 'end', padding: [top(), 0, 0, 0],
    }) },
    { at: '.dl-box', hits: true, box: () => ({ width: width(), margin, gap: SHORT() ? 8 : 14,
      padding: SHORT() ? 16 : 24, maxHeight: innerHeight / uiScales.ui * (upright() ? 0.48 : 1) - top() - 2 * margin }),
      text: { align: 'start' } },
    { at: '.dl-heading', flex: true, box: { direction: 'row', alignItems: 'center', gap: 8 } },
    { at: '.dl-step', box: () => {
      const side = TOUCH() ? finger(44) : 34;
      return { width: side, height: side, minWidth: 0, minHeight: 0, padding: 0, shrink: 0 };
    }, text: { size: 14, line: 1, color: '#ffe7b0' } },
    { at: '#dl-name', box: { grow: 1, basis: 0, minWidth: 0 },
      text: () => ({ face: 'display', size: SHORT() || TOUCH() ? 21 : 25, weight: 700, color: '#ffe7b0',
        align: 'center', line: 1.15 }) },
    { at: '#dl-story', text: { size: 18, line: 1.35, color: INK } },
    { at: '.dl-view', flex: true, box: { direction: 'row', alignItems: 'center', gap: 8 },
      text: { size: 16, color: INK_DIM } },
    { at: '.dl-view span:first-child', box: { grow: 1 } },
    { at: '.dl-view .btn', box: () => ({ width: TOUCH() ? finger(44) : 40, minHeight: TOUCH() ? finger(44) : 36,
      padding: 0 }), text: { size: 22 } },
    { at: '.dl-price', flex: true, box: { direction: 'row', justify: 'between', alignItems: 'center',
      border: [1, 0], padding: [10, 0] }, look: { border: alpha(FRAME, 0.4) }, text: { size: 16, color: INK_DIM } },
    { at: '.db-tag b', text: { size: 17 } },
    { at: '.dl-actions', flex: true, box: { direction: 'row', gap: 10 } },
    { at: '.dl-actions .btn', box: () => ({ minHeight: TOUCH() ? finger(44) : 44, padding: [8, 12] }) },
    { at: '.dl-talk', box: { grow: 1 } },
  ]);
}
