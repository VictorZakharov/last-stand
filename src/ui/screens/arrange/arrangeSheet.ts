// Keep the floor draggable between controls. Only Furnish opens a panel over the room.
import { SHORT, TOUCH, framed } from '../../controlsSheet';
import { shelfArt } from './shelf';
import { safeInsets } from '../../kit/safeArea';
import type { Painted } from '../../kit/sheet';
import { ACCENT, DANGER, INK } from '../../kit/theme';
import { drawModal, finger, windowShare } from '../../modalSheet';

const shelf = () => Math.min(418, windowShare(.94).w - 44);
const card = () => Math.floor((shelf() - 10) / 2);
const narrow = () => windowShare(1).w < 760;
const compact = () => SHORT() || narrow();
const gap = () => compact() ? 4 : 7;
const edge = () => (compact() ? 10 : 30) + finger(Math.max(safeInsets().left, safeInsets().right));
const height = () => Math.max(TOUCH() ? finger(42) : 0, compact() ? 38 : 44);
export const pageSize = () => windowShare(1).h - height() * 7 < 460 ? 2 : 4;
const artHeight = () => Math.min(155, Math.max(78, Math.floor((windowShare(1).h - height() * 7 - 118) / (pageSize() / 2)) - 72));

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
    { at: 'aside', ...framed(['#251b13', '#100e0c']), hits: true, scrolls: true,
      box: () => ({ alignSelf: 'start', margin: [0, 0, 0, edge()], padding: 13, border: 2, gap: gap(),
        maxHeight: windowShare(1).h - 2 * height() - 62, overflow: 'scroll' }) },
    { at: 'button', hits: true, box: () => ({ minHeight: height(), justify: 'center', shrink: 0 }),
      text: () => ({ size: narrow() ? 19 : 17, face: 'display', weight: 700, spacing: .4, color: INK,
        whole: true, align: 'center' }), hover: { lit: 1.3 } },
    { at: 'button:disabled', look: { opacity: .46 } },
    { at: 'aside .btn', box: () => ({ width: shelf(), padding: [3, 2] }),
      text: { face: 'body', weight: 600, spacing: 0, whole: false } },
    { at: '[data-action=deliveries]', look: { fill: '#1c2928', border: '#826b42' }, text: { color: '#ffdb92', size: 16 } },
    { at: '.ar-orders', flex: true, scrolls: true, box: () => ({ width: shelf(), maxHeight: windowShare(.25).h,
      overflow: 'scroll', padding: [3, 10] }), look: { fill: '#141211' } },
    { at: '.ar-orders div', flex: true, box: { direction: 'row', justify: 'between', alignItems: 'center', gap: 8,
      minHeight: 34, border: [0, 0, 1, 0], shrink: 0 }, look: { border: '#403223' },
      text: { face: 'body', size: 16, color: INK } },
    { at: '.ar-orders b', box: { shrink: 0 }, text: { color: ACCENT, weight: 700 } },
    { at: '.ar-orders b.ready', text: { color: '#9bddb4' } },
    { at: '.ar-head, .ar-options, .ar-choices, .ar-pages, .ar-context', flex: true,
      box: () => ({ direction: 'row', width: shelf(), gap: 6, alignItems: 'center' }) },
    { at: '.ar-emblem', box: { width: 32, height: 32 },
      paint: glyph('M3 10L12 2L21 10M5 10V20H19V10M10 20V13H14V20M18 6V3M3 21H21') },
    { at: '.ar-heading', box: { grow: 1 }, text: { face: 'display', weight: 700, size: 25, color: '#ffe2ab' } },
    { at: '.ar-head .btn', box: { width: 121, border: 1 }, text: { color: ACCENT },
      look: { fill: '#302217', border: '#876238' } },
    { at: '.ar-options .btn, .ar-choices .btn, .ar-context .btn',
      box: { basis: 0, grow: 1, minWidth: 0, width: 'auto', border: [0, 0, 2, 0] },
      text: { size: 18, color: '#ddc8ad' }, look: { fill: '#18130f', border: '#56422d', radius: 0 } },
    { at: '.ar-options .btn', box: { border: [1, 0, 0, 0] }, text: { size: 16 } },
    { at: '.ar-choices [aria-pressed=true]', look: { fill: ['#221911','#49321b'], border: ACCENT },
      text: { color: '#ffe0a2', weight: 700 } },
    { at: '.ar-pages', box: { justify: 'center', gap: 14 } },
    { at: '.ar-pages .btn', box: { width: 74, border: 0 }, look: { fill: '#211a13' } },
    { at: '.ar-pages i', box: { width: 26, height: 26 } },
    { at: '[data-action=previous] i', paint: glyph('M15 4L7 12L15 20') },
    { at: '[data-action=next] i', paint: glyph('M9 4L17 12L9 20') },
    { at: '.ar-count', box: { width: 80 }, text: { face: 'body', size: 18, color: ACCENT, align: 'center' } },
    { at: '.ar-stored', box: () => ({ width: shelf(), direction: 'row', wrap: true, shrink: 0,
      alignItems: 'start', alignContent: 'start', gap: 9 }) },
    { at: '.ar-piece', flex: true, hits: true, box: () => ({ direction: 'column', alignItems: 'center',
      width: card(), gap: 1, border: 1, padding: [0, 0, 7, 0] }),
      look: { fill: '#191511', radius: 3, border: '#59432d' },
      hover: { look: { border: ACCENT, fill: '#352518' } } },
    { at: '.ar-art', box: () => ({ width: card() - 2, height: artHeight() }), paint: shelfArt },
    { at: '.ar-art img', box: { display: 'none' } },
    { at: '.ar-title', box: () => ({ width: card() - 8, minHeight: 33, justify: 'center' }),
      text: { face: 'body', weight: 600, size: 19, line: 1.04, spacing: 0, whole: false, color: INK, align: 'center' } },
    { at: '.ar-cost', text: el => ({ face: 'body', size: 16, weight: 500, spacing: 0,
      color: (el as HTMLElement).style.color || '#cdb797' }) },
    { at: '.ar-empty', box: () => ({ width: shelf() - 20, padding: [12, 0] }),
      text: { size: 17, color: '#e4d4be', align: 'center' } },
    { at: '.ar-finishes', scrolls: true, box: () => ({ maxHeight: windowShare(.53).h, overflow: 'scroll' }) },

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
