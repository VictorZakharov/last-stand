// Keep the floor draggable between controls. Only Furnish opens a panel over the room.
import { homeArt } from '../../homeArt';
import { SHORT, TOUCH, framed } from '../../controlsSheet';
import { shelfArt } from './shelf';
import { homePicture } from '../../../furniture/world/homePictures';
import type { Frame } from '../../../furniture/data/gallery';
import { curioPicture } from '../../curioPictureSheet';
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
    key: 'arrange ' + path + color, size: [48, 48],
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
    { at: '.ar-quick, aside .ar-fold', flex: true, box: { direction: 'row', alignItems: 'center', gap: 12,
      border: 1, padding: [4, 12] }, look: { fill: ['#302518', '#1e1812'], border: '#80623a', radius: 3 },
      text: { face: 'body', size: 18, color: ACCENT, spacing: 0 } },
    { at: '.ar-quick', box: () => ({ position: 'absolute',
      inset: [finger(safeInsets().top) + gap(), edge(), 'auto', 'auto'], gap: 7, padding: [3, 9] }) },
    { at: '.ar-quick.ready, aside .ar-fold[aria-expanded=true]', look: { fill: ['#26312b','#14221f'], border: '#998054' } },
    { at: '.ar-parcel, .ar-sliders', box: { width: 24, height: 24, shrink: 0 } },
    { at: '.ar-parcel', paint: glyph('M3 7L12 2L21 7V17L12 22L3 17ZM3 7L12 12L21 7M12 12V22M7.5 4.5L16.5 9.5V14') },
    { at: '.ar-sliders', paint: glyph('M3 7H6M12 7H21M3 17H12M18 17H21M6 7a3 3 0 1 0 6 0a3 3 0 1 0 -6 0M12 17a3 3 0 1 0 6 0a3 3 0 1 0 -6 0') },
    { at: '.ar-chevron', box: { width: 20, height: 20, shrink: 0 }, paint: glyph('M4 8L12 16L20 8') },
    { at: '[aria-expanded=true] .ar-chevron', paint: glyph('M4 16L12 8L20 16') },
    { at: '.ar-label', box: { grow: 1 }, text: { size: 19, weight: 700, align: 'start', color: '#ffe6b7' } },
    { at: '.ar-quick.ready span, .ar-ready', text: { color: '#a4dfb7', weight: 700 } },
    { at: '.ar-next, .ar-grid-state, .ar-ready', text: { size: 17 } },
    { at: '.ar-grid-state', text: { color: '#d9c4a2' } },
    { at: '[aria-expanded=true] .ar-grid-state', box: { display: 'none' } },
    { at: '.ar-orders', flex: true, scrolls: true, box: () => ({ width: shelf(), maxHeight: Math.min(212, windowShare(.42).h),
      overflow: 'scroll', padding: [0, 10], shrink: 0 }), look: { fill: '#14100d' } },
    { at: '.ar-order', flex: true, box: { direction: 'row', alignItems: 'center', gap: 14, padding: [7, 0],
      minHeight: 68, border: [0, 0, 1, 0], shrink: 0 }, look: { border: '#443421' },
      text: { face: 'body', size: 19, color: INK, weight: 600 } },
    { at: '.ar-thumb', box: { width: 52, height: 52, border: 1, shrink: 0 },
      look: { border: '#73583a', radius: 3 }, paint: curioPicture },
    { at: '.ar-thumb img', box: { display: 'none' } },
    { at: '.ar-detail', flex: true, box: { direction: 'column', grow: 1, basis: 0, minWidth: 0, gap: 6 } },
    { at: '.ar-track', flex: true, box: { height: 3 }, look: { fill: '#483923' } },
    { at: '.ar-track i', box: el => ({ height: 3, width: ((el as HTMLElement).style.width || '0%') as `${number}%` }),
      look: { fill: '#dfac5e' } },
    { at: '.ready .ar-track i', look: { fill: '#73b594' } },
    { at: '.ar-order b', box: { shrink: 0, width: 62 }, text: { color: ACCENT, weight: 700, align: 'end' } },
    { at: '.ar-order.ready b', text: { color: '#a4dfb7' } },
    { at: '.ar-head, .ar-options, .ar-choices, .ar-pages, .ar-context', flex: true,
      box: () => ({ direction: 'row', width: shelf(), gap: 6, alignItems: 'center' }) },
    { at: '.ar-emblem', box: { width: 32, height: 32 },
      paint: glyph('M3 10L12 2L21 10M5 10V20H19V10M10 20V13H14V20M18 6V3M3 21H21') },
    { at: '.ar-heading', box: { grow: 1 }, text: { face: 'display', weight: 700, size: 21, color: '#ffe2ab' } },
    { at: '.ar-heading', when: () => shelf() < 392, box: { display: 'none' } },
    { at: '.ar-head .btn', box: () => ({ width: Math.min(112, (shelf() - 46) / 2), border: 1 }), text: { color: ACCENT },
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
    { at: '.ar-finishes', box: () => ({ width: shelf() }) },
    { at: '.ar-samples', flex: true, scrolls: true, box: () => ({ direction: 'row', wrap: true, gap: 6,
      width: shelf(), padding: [2, 6], maxHeight: Math.min(300, windowShare(.34).h), overflow: 'scroll' }) },
    { at: '.ar-samples .ar-chip', flex: true, box: () => ({ direction: 'row', alignItems: 'center',
      justify: 'start', gap: 8, width: Math.floor((shelf() - 24) / 2), border: 1, padding: [4, 7] }),
      look: { fill: '#211910', border: '#654e35', radius: 5 }, text: { size: 16, align: 'start' } },
    { at: '.ar-swatch', box: { width: 22, height: 22, shrink: 0, border: 1 },
      look: el => ({ fill: (el as HTMLElement).dataset.hex!, radius: 4, border: '#dfc093' }) },
    { at: '.ar-picture', box: { width: 54, height: 54, shrink: 0 },
      paint(el) {
        const { frame, choice } = (el as HTMLElement).dataset;
        return { key: 'painting-' + frame + choice, shared: true, size: [96, 96],
          paint: c => homePicture(frame as Frame, Number(choice))(c, 96, 96) };
      } },
    { at: '.ar-finishes [aria-pressed=true]', look: { fill: ['#634827', '#392715'], border: '#ffce79' },
      text: { color: '#ffe2a1' } },
    { at: '.ar-finishes', scrolls: true, box: () => ({ maxHeight: windowShare(.53).h, overflow: 'scroll' }) },
    { at: '.ar-collections .btn', text: { size: 16 } },
    { at: '.ar-picture', when: compact, box: { width: 42, height: 42 } },

    { at: '.ar-plans, .ar-list', flex: true, box: () => ({ direction: 'column', width: shelf(), gap: gap() }) },
    { at: '.ar-tabs', flex: true, box: { direction: 'row', width: '100%', gap: 6 } },
    { at: '.ar-tabs .btn', box: { grow: 1, basis: 0, minWidth: 0, width: 'auto' } },
    { at: '[data-action=record]', look: { fill: ['#f4d496', '#c58a42'], border: '#f6d695' }, text: { color: '#25170a' } },
    { at: '.ar-list .btn', box: { width: '100%', padding: [4, 10] }, text: { align: 'start', anywhere: true } },
    { at: '.ar-list [aria-pressed=true]', look: { fill: ['#553819','#312113'], border: ACCENT }, text: { color: ACCENT } },
    { at: '.ar-plans input', hits: true, box: () => ({ width: '100%', height: height(), padding: [5, 9], border: 1 }),
      look: { fill: '#0a0908', border: '#916e41', radius: 3 }, text: { size: 16, align: 'start', color: INK } },
    { at: '.ar-caption, .ar-note', box: { width: '100%', padding: [4, 2] }, text: { size: 14, color: ACCENT, align: 'center' } },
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
    { at: 'footer button', box: () => ({ gap: gap(), minHeight: Math.max(height(), finger(41)), minWidth: height(), padding: [0, narrow() ? 5 : 10] }),
      text: { shadows: [{ x: 0, y: 1, blur: 3, color: '#000' }] } },
    { at: 'footer i', box: () => ({ width: narrow() ? 29 : 23, height: narrow() ? 29 : 23 }) },
    { at: '.ar-chair', paint: glyph('M6 12V5Q12 1 18 5V12M4 12H20V16H4ZM6 16L5 22M18 16L19 22M10 7V9M14 7V9') },
    { at: '[data-action=put]', look: { fill: '#2f2115', border: '#956d38', radius: 3 },
      box: { border: 1 }, text: { size: 15, color: ACCENT } },
    { at: '.ar-side [data-action=more] span', when: narrow, box: { display: 'none' } },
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
    { at: '.ar-leave', hits: true, flex: true,
      box: { position: 'absolute', inset: 0, alignItems: 'center', justify: 'center' },
      look: { fill: 'rgba(5,3,2,.73)' } },
    { at: '.ar-dialog', ...framed(['#251b13', '#100e0c']), flex: true, scrolls: true,
      box: () => ({ width: Math.min(418, windowShare(.92).w), maxHeight: windowShare(.96).h,
        overflow: 'scroll', direction: 'column', padding: 16, gap: 8, border: 2, alignItems: 'stretch' }) },
    { at: '.ar-dialog b', text: { face: 'display', weight: 700, size: 24, color: ACCENT, align: 'center' } },
    { at: '.ar-dialog span', text: { size: 17, color: INK, align: 'center' }, box: { margin: [0, 0, 6, 0] } },
    { at: '.ar-dialog [data-action=discard]', text: { size: 16, color: DANGER } },
    ...homeArt,
  ]);
}
