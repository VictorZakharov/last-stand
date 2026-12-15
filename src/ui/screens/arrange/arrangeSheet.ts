// The house gets the centre of the sheet. The list scrolls independently on a short touch screen.
import { SHORT, TOUCH, mediaQuery } from '../../controlsSheet';
import { drawModal, finger, windowShare } from '../../modalSheet';
import { ACCENT, DANGER, HIGHLIGHT, INK, INK_DIM } from '../../kit/theme';
import type { Painted } from '../../kit/sheet';

const upright = mediaQuery('(max-aspect-ratio: 6/5)');
const compact = () => SHORT() || windowShare(1).w < 980;
const gap = () => compact() ? 5 : 10;
const height = () => Math.max(TOUCH() ? finger(42) : 0, compact() ? 34 : 41);

export function drawArrange(plan: (w: number, h: number) => Painted): void {
  drawModal('arrange', [
    { at: '.ar-frame', box: () => ({ width: windowShare(.94).w, height: windowShare(.94).h,
      padding: compact() ? 8 : 18, gap: gap(), overflow: 'hidden' }) },
    { at: 'header, footer, .ar-rooms', flex: true,
      box: () => ({ direction: 'row', alignItems: 'center', gap: gap() }) },
    { at: 'h2, [role=status]', box: { grow: 1, basis: 0, minWidth: 0 },
      text: { align: 'start', size: 17, color: INK } },
    { at: 'h2', text: () => ({ face: 'display', weight: 700, size: compact() ? 19 : 25, color: ACCENT }) },
    { at: '[data-blocked]', text: { color: DANGER } },
    { at: '.ar-work', flex: true, box: () => ({ direction: 'row', gap: gap(), grow: 1, basis: 0, minHeight: 0 }) },
    { at: '.ar-view', flex: true, box: { direction: 'column', grow: 1, basis: 0, minWidth: 0 } },
    { at: '.ar-plan', flex: true, hits: true, box: { grow: 1, basis: 0, minHeight: 0 },
      paint: (_, w, h) => plan(w, h) },
    { at: '.ar-rooms', box: () => ({ display: upright() ? 'none' : 'flex', padding: [4, 0] }) },
    { at: '.ar-rooms span', box: { grow: 1, basis: 0 }, text: { face: 'display', color: ACCENT, size: 15 } },
    { at: 'nav, aside', flex: true, scrolls: true, box: () => ({ direction: 'column', gap: gap(),
      width: upright() ? '23%' : '16%', padding: 4, overflow: 'scroll' }) },
    { at: '.btn', hits: true, box: () => ({ minHeight: height(), padding: [4, compact() ? 6 : 12],
      shrink: 0, justify: 'center' }), text: () => ({ size: compact() ? 14 : 16, face: 'body',
      weight: 600, spacing: 0, whole: false, align: 'center' }) },
    { at: 'nav .btn', box: { grow: 1 } },
    { at: '[aria-pressed=true]', ring: HIGHLIGHT, look: { fill: ['#62401d', '#2e2012'] }, text: { color: HIGHLIGHT } },
    { at: '.btn:disabled', look: { opacity: .42 } },
    { at: '[data-stored]', text: { italic: true } },
    { at: 'strong', box: { padding: [6, 0] }, text: { size: 18, face: 'display', color: ACCENT } },
    { at: '.ar-help', box: () => ({ padding: 6, display: compact() ? 'none' : 'flex' }),
      text: { size: 16, line: 1.3, color: INK_DIM } },
  ]);
}
