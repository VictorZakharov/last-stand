// One strip of controls at the foot of the 3D room. Only stored pieces need buttons.
import { SHORT, TOUCH, framed } from '../../controlsSheet';
import { drawModal, finger, windowShare } from '../../modalSheet';
import { ACCENT, DANGER } from '../../kit/theme';

const compact = () => SHORT() || windowShare(1).w < 680;
const gap = () => compact() ? 4 : 7;

export function drawArrange(): void {
  drawModal('arrange', [
    { at: '#arrange', box: () => ({ justify: 'end', padding: compact() ? 4 : 12 }),
      look: { fill: 'rgba(0,0,0,0)' } },
    { at: '.ar-tools, aside, .ar-stored, .ar-finishes, .ar-actions', flex: true,
      box: () => ({ direction: 'column', alignItems: 'center', gap: gap() }) },
    { at: 'nav, aside, footer, [role=status]', ...framed('rgba(16,12,9,.94)'), hits: true },
    { at: 'aside', scrolls: true, box: () => ({ padding: gap(), maxHeight: windowShare(.62).h, overflow: 'scroll' }) },
    { at: 'nav', flex: true, box: () => ({ position: 'absolute', inset: [gap(), 'auto', 'auto', 'auto'],
      direction: 'row', padding: 3, gap: 3, width: Math.min(252, windowShare(.75).w) }) },
    { at: 'nav [aria-pressed=true]', look: { fill: ['#714c20', '#432b10'] }, text: { color: ACCENT } },
    { at: 'footer', flex: true, box: () => ({ direction: 'row', padding: gap(), gap: gap(),
      width: Math.min(windowShare(.96).w, compact() ? 405 : 520) }) },
    { at: '.btn', hits: true, box: () => ({ minHeight: Math.max(TOUCH() ? finger(38) : 0, compact() ? 32 : 40),
      padding: [3, 2], justify: 'center', shrink: 0 }),
      text: () => ({ size: compact() ? 14 : 17, face: 'body', weight: 600, spacing: 0, whole: false, align: 'center' }) },
    { at: 'nav .btn, footer .btn', box: { grow: 1, basis: 0, minWidth: 0 } },
    { at: 'aside .btn', box: { width: 196 } },
    { at: '.btn:disabled', look: { opacity: .46 } },
    { at: '[role=status]', box: () => ({ padding: [3, 12], maxWidth: windowShare(.96).w }),
      text: () => ({ size: compact() ? 15 : 17, align: 'center', color: ACCENT }) },
    { at: '[data-blocked]', text: { color: DANGER } },
  ]);
}
