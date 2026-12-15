// Keep the floor draggable between controls. Only Furnish opens a panel over the room.
import { SHORT, TOUCH, framed } from '../../controlsSheet';
import { safeInsets } from '../../kit/safeArea';
import type { Painted } from '../../kit/sheet';
import { ACCENT, DANGER, INK } from '../../kit/theme';
import { drawModal, finger, windowShare } from '../../modalSheet';

const narrow = () => windowShare(1).w < 760;
const compact = () => SHORT() || narrow();
const gap = () => compact() ? 4 : 7;
const edge = () => (compact() ? 10 : 30) + finger(Math.max(safeInsets().left, safeInsets().right));
const height = () => Math.max(TOUCH() ? finger(42) : 0, compact() ? 38 : 44);

function glyph(path: string, color = ACCENT): () => Painted {
  return () => ({
    key: 'arrange ' + path, size: [48, 48],
    paint: c => {
      c.scale(2, 2);
      c.strokeStyle = color;
      c.lineWidth = 2;
      c.lineJoin = c.lineCap = 'round';
      c.stroke(new Path2D(path));
    },
  });
}

export function drawArrange(): void {
  drawModal('arrange', [
    { at: '#arrange', box: { justify: 'end' }, look: { fill: 'rgba(0,0,0,0)' } },
    { at: '.ar-tools, aside, .ar-stored, .ar-finishes, .ar-actions', flex: true,
      box: () => ({ direction: 'column', alignItems: 'center', gap: gap() }) },
    { at: '.ar-tools', hits: false, box: () => ({ width: windowShare(1).w }) },
    { at: 'aside', ...framed('rgba(16,12,9,.94)'), hits: true, scrolls: true,
      box: () => ({ alignSelf: 'start', margin: [0, 0, 0, edge()], padding: gap(), border: 2,
        maxHeight: windowShare(.55).h, overflow: 'scroll' }) },
    { at: 'button', hits: true, box: () => ({ minHeight: height(), justify: 'center', shrink: 0 }),
      text: () => ({ size: narrow() ? 19 : 17, face: 'display', weight: 700, spacing: .4, color: INK,
        whole: true, align: 'center' }), hover: { lit: 1.3 } },
    { at: 'button:disabled', look: { opacity: .46 } },
    { at: 'aside .btn', box: { width: 208, padding: [3, 2] },
      text: { face: 'body', weight: 600, spacing: 0, whole: false } },

    { at: 'nav', flex: true, box: () => ({ position: 'absolute', inset: [finger(safeInsets().top) + gap(), 'auto', 'auto', 'auto'],
      direction: 'row', width: 254 }), look: { fill: 'rgba(12,9,6,.88)', radius: 3 } },
    { at: 'nav button', box: { width: 127, border: [0, 0, 2, 0] },
      text: () => ({ size: narrow() ? 18 : 16 }), look: { border: '#594937' } },
    { at: 'nav [aria-pressed=true]', look: { border: ACCENT, fill: ['#21180f', '#4e361b'] }, text: { color: ACCENT } },

    { at: 'footer, .ar-side, footer button', flex: true, box: { direction: 'row', alignItems: 'center' } },
    { at: 'footer', box: () => ({ width: windowShare(1).w,
      padding: [gap(), edge(), (compact() ? 6 : 18) + finger(safeInsets().bottom), edge()] }),
      look: { fill: ['rgba(6,4,3,0)', 'rgba(6,4,3,.96)'] } },
    { at: '.ar-side', box: () => ({ grow: 1, basis: 0, minWidth: 0, gap: narrow() ? 2 : 16 }) },
    { at: '.ar-end', box: { justify: 'end' } },
    { at: 'footer button', box: () => ({ gap: gap(), minWidth: height(), padding: [0, narrow() ? 5 : 10] }),
      text: { shadows: [{ x: 0, y: 1, blur: 3, color: '#000' }] } },
    { at: 'footer i', box: () => ({ width: narrow() ? 29 : 23, height: narrow() ? 29 : 23 }) },
    { at: '.ar-chair', paint: glyph('M6 12V5Q12 1 18 5V12M4 12H20V16H4ZM6 16L5 22M18 16L19 22M10 7V9M14 7V9') },
    { at: '.ar-undo', paint: glyph('M9 3L3 9L9 15M4 9H14C19 9 21 13 21 19') },
    { at: '.ar-turn', paint: glyph('M20 10A8.5 8.5 0 1 0 19 17M14 10H21V3') },
    { at: '.ar-check', paint: glyph('M4 12L10 18L21 5', '#352008') },
    { at: '.ar-angle', text: () => ({ face: 'body', size: narrow() ? 22 : 18, color: ACCENT }) },
    { at: '.ar-name', box: { margin: [0, 6, 0, 0] } },
    { at: '.ar-name, [data-action=undo] span, .ar-check', when: narrow, box: { display: 'none' } },
    { at: '[data-action=save]', box: () => ({ width: narrow() ? 88 : 116, border: 1 }),
      look: { fill: ['#f6d998', '#c28d44'], border: '#ffe4a7', radius: 3 },
      text: { color: '#301e0d', shadows: [] }, hover: { lit: 1.12 } },
    { at: '[role=status]', box: () => ({ padding: [5, 12], maxWidth: windowShare(.96).w }),
      look: { fill: 'rgba(12,9,6,.9)', radius: 3 },
      text: { size: 17, align: 'center', color: ACCENT } },
    { at: '[data-blocked]', text: { color: DANGER } },
  ]);
}
