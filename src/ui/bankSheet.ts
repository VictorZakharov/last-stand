// Only a successful bank gets this layout. The same modal serves training,
// deaths and trials. The inventory receipt and exit stay outside the scroller.
import { bankTrim, chest, laurels, reward } from './bankArt';
import { binding } from './coopArt';
import { SHORT, TOUCH } from './controlsSheet';
import { finger, windowShare } from './modalSheet';
import { bevel, ruleLine, spine, warmEdge } from './pauseArt';
import { ACCENT, FRAME, INK, alpha } from './kit/theme';
import type { Sheet } from './kit/sheet';

const tight = () => SHORT() || windowShare(.94).h < 610;
const narrow = () => windowShare(.94).w < 760;
const icon = () => tight() ? 44 : 48;

export const BANK_SHEET: Sheet = [
  { ...binding, at: '.banked .modal-box', look: { ...binding.look, border: '#4c2d15' },
    ring: '#d29c58', marks: bankTrim, box: () => ({ width: 840,
    padding: tight() ? [10, 19, 12, 19] : [18, 26, 22, 26], gap: tight() ? 6 : 12 }) },
  { at: '.banked .sm-title', flex: true, paint: laurels,
    box: () => ({ height: tight() ? 38 : 56, direction: 'row', alignItems: 'center', justify: 'center' }) },
  { at: '.banked .sm-title svg', picture: () => tight() ? [285, 38] : [420, 56] },
  { at: '#summary:not(.banked) .bank-rule', box: { display: 'none' } },
  { at: '.bank-rule', paint: ruleLine, box: { height: 10, margin: [-5, 0, -3, 0] } },
  { at: '.banked .sm-stats', box: { gap: 0, alignItems: 'center' } },
  { at: '.banked .sm-stats div', box: { basis: 0, grow: 1, minWidth: 0 },
    text: { size: 13, spacing: 1.6, color: ACCENT } },
  { at: '.banked .sm-stats div + div', marks: [{ ...spine, inset: [0, 'auto', 0, -4] }] },
  { at: '.banked .sm-stats b', text: () => ({ size: tight() ? 23 : 30, line: 1.1, color: '#ffebc2' }) },
  { at: '.banked .sm-items', scrolls: 'bar', box: () => ({ gap: tight() ? 5 : 9, alignItems: 'stretch',
    padding: tight() ? [6, 0] : [12, 0], border: [1, 0, 1, 0] }), look: { border: alpha(FRAME, .42) } },
  { at: '.banked .sm-items:empty', box: { display: 'none' } },
  { at: '.banked .chip', flex: true, paint: reward,
    box: () => ({ direction: 'row', alignItems: 'center', gap: 12, width: '49%', minWidth: 0,
      border: 0, padding: tight() ? [5, 10] : [7, 14], minHeight: TOUCH() || SHORT() ? finger(42) : 0 }),
    look: { fill: 'transparent' }, hover: { lit: 1.28 }, text: { align: 'start', whole: false } },
  { at: '.banked .item-icon', picture: () => [icon(), icon()] },
  { at: '.bank-gear', flex: true, box: { direction: 'column', gap: 2, minWidth: 0, grow: 1, basis: 0 } },
  { at: '.bank-name', text: { size: 18, line: 1.15, weight: 700 } },
  { at: '.bank-power', text: { size: 15, color: '#d0bda4' } },
  { at: '.banked .chip.cache', box: () => ({ direction: 'column', justify: 'center', gap: 3,
    width: '23.6%', padding: tight() ? [5, 2] : [10, 4] }),
    text: () => ({ size: narrow() ? 16 : 19, weight: 700, align: 'center' }) },
  { at: '.bank-chest', paint: chest, box: () => ({ width: tight() ? 64 : 80, height: tight() ? 56 : 70 }) },
  { at: '.banked .sm-sub', text: { size: 17, color: INK } },
  { at: '.banked .sm-sub .red', text: { color: '#ff9380', weight: 600 } },
  { at: '.banked #btn-summary', paint: bevel, marks: warmEdge, ring: () => '',
    // A numeric width alone makes the kit paint a square, flattening the bevel at both ends.
    box: () => ({ width: '100%', maxWidth: 388, alignSelf: 'center', padding: tight() ? [8, 14] : [12, 20],
      minHeight: TOUCH() || SHORT() ? finger(44) : 0 }),
    look: { fill: ['#78450a', '#210f02'], radius: 9 }, text: { size: 19 } },
];
