// A wax seal, gilt trim and a ruled page. All measures except the finger
// targets are in lobby units. The binding and tabs stay put as the page scrolls.
import { SHORT, TOUCH } from '../../controlsSheet';
import { drawModal, finger, windowShare } from '../../modalSheet';
import { safeInsets } from '../../kit/safeArea';
import type { Painted, Sheet } from '../../kit/sheet';
import { FRAME } from '../../kit/theme';

const narrow = () => windowShare(0.94).w < 710;
const ink = '#37291b';
const faint = '#664c33';
const red = '#8b2819';
const seal: Painted = {
  key: 'Highwarden ledger seal', size: [100, 100],
  paint(c) {
    const wax = c.createRadialGradient(32, 28, 3, 45, 48, 50);
    wax.addColorStop(0, '#bd5e39'); wax.addColorStop(1, '#601e16');
    c.fillStyle = wax;
    c.strokeStyle = '#e0aa65';
    c.lineWidth = 3;
    c.beginPath(); c.arc(50, 50, 46, 0, 2 * Math.PI); c.fill(); c.stroke();
    c.beginPath(); c.arc(50, 50, 37, 0, 2 * Math.PI); c.stroke();
    c.fillStyle = '#f4cd85';
    c.beginPath();
    for (let i = 0; i < 16; ++i) {
      const r = i % 2 ? 10 : i % 4 ? 20 : 29;
      const a = Math.PI * i / 8;
      c.lineTo(50 + r * Math.sin(a), 50 + r * Math.cos(a));
    }
    c.fill();
  },
};

// One paper surface, with a sewn gutter and a thin ruled margin. Share a
// small texture between the two bindings rather than baking full screen art.
const paper: Painted = {
  key: 'Ledger paper', shared: true, size: [384, 384],
  paint(c) {
    const g = c.createLinearGradient(0, 0, 384, 0);
    for (const [stop, colour] of [[0, '#a27743'], [.014, '#d3b37e'], [.055, '#eedbb0'],
      [.52, '#f7ebcd'], [.96, '#f2e2bc'], [1, '#dbbe8a']] as const) g.addColorStop(stop, colour);
    c.fillStyle = g;
    c.fillRect(0, 0, 384, 384);
    let seed = 31;
    const next = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    c.fillStyle = '#66452210';
    for (let i = 0; i < 12200; ++i) c.fillRect(384 * next(), 384 * next(), 1.8, .8);
    c.fillStyle = '#8a392650';
    c.fillRect(12, 6, .55, 372);
    c.fillRect(14, 6, .55, 372);
  },
};

const rules: Sheet = [
  { at: '.qm-book', paint: () => paper, box: () => {
    const room = windowShare(.94), safe = safeInsets();
    const w = Math.min(room.w, finger(innerWidth - 2 * Math.max(safe.left, safe.right)));
    const h = Math.min(room.h, finger(innerHeight - 2 * Math.max(safe.top, safe.bottom)));
    return { width: Math.min(w, 842), maxHeight: Math.min(h, 700), border: 6, gap: SHORT() ? 5 : 10,
      padding: SHORT() || narrow() ? [9, 12, 8, 24] : [21, 30, 18, 48] };
  }, look: { border: '#4f2d1d', radius: 5 }, ring: FRAME, text: { color: ink } },
  { at: '.qm-head, .qm-tabs, .qm-foot', flex: true, box: { direction: 'row', gap: 12, alignItems: 'center' } },
  { at: '.qm-seal', box: { width: 58, height: 58, shrink: 0 }, paint: () => seal },
  { at: '.qm-seal', when: () => narrow() || SHORT(), box: { display: 'none' } },
  { at: '.qm-mast', flex: true, box: { direction: 'column', grow: 1, minWidth: 0, gap: 2 }, text: { align: 'start' } },
  { at: '.qm-place', text: { size: 15, weight: 700, spacing: 1.6, upper: true, color: red } },
  { at: '.qm-title', text: () => ({ size: narrow() ? 22 : 31, face: 'display', weight: 700, color: ink }) },
  { at: '.qm-book button', hits: true, box: () => ({ minHeight: Math.max(42, finger(TOUCH() ? 40 : 32)),
      padding: [5, 6], shrink: 0, justify: 'center' }),
    text: { face: 'display', size: 17, weight: 700, align: 'center', color: faint }, hover: { look: { fill: '#8c58201e' } } },
  { at: '.qm-close', box: () => ({ width: Math.max(42, finger(40)), border: 1 }),
    text: { size: 25, color: red }, look: { border: '#865e3880', radius: 3 } },
  { at: '.qm-tabs', box: { gap: 0, border: [1, 0, 1, 0] }, look: { border: '#977852' } },
  { at: '.qm-tabs button', box: { grow: 1, basis: 0, minWidth: 0 } },
  { at: '.qm-tabs .primary', look: { fill: '#713124' }, text: { color: '#fff0c8' }, hover: { look: { fill: '#873c2a' } } },
  { at: '.qm-paper', flex: true, scrolls: 'bar',
    box: { direction: 'column', shrink: 1, minHeight: 0, overflow: 'scroll', padding: [0, 8, 0, 0] },
    text: { align: 'start', size: 19, line: 1.23, weight: 500, color: '#292b30' } },
  { at: '.qm-paper > *', box: { shrink: 0 } },
  { at: '.qm-row, .qm-line', flex: true, box: () => ({ direction: 'row', alignItems: 'center',
    border: [0, 0, 1, 0], padding: SHORT() ? [4, 6] : [5, 6] }), look: { border: '#74431c45' } },
  { at: '.qm-row', when: narrow, box: { wrap: true, padding: 6 } },
  { at: '.qm-item', flex: true, box: { direction: 'column', grow: 1.65, basis: 0, minWidth: 0 } },
  { at: '.qm-item', when: narrow, box: { direction: 'row', gap: 8, alignItems: 'baseline', basis: '100%' } },
  { at: '.qm-figure', box: { grow: 1, basis: 0, minWidth: 0 }, text: { weight: 600, size: 20, align: 'center' } },
  { at: '.qm-warn', look: { fill: '#8b28191d' }, text: { color: red, weight: 700 } },
  { at: '.qm-key, .qm-section', text: { color: faint, weight: 700, size: 17 } },
  { at: '.qm-key .qm-figure', text: () => ({ size: narrow() ? 14 : 16 }) },
  { at: '.qm-key .qm-item', when: narrow, box: { display: 'none' } },
  { at: '.qm-section', box: { padding: [5, 6] }, text: { upper: true, spacing: 1.5, size: 15 } },
  { at: '.qm-name', text: { weight: 700 } },
  { at: '.qm-unit, .qm-day', text: { size: 15, color: faint } },
  { at: '.qm-gloss', box: { padding: [12, 6, 5, 6] }, text: { size: 17, italic: true, color: faint } },
  { at: '.qm-line', box: () => ({ gap: 10, padding: SHORT() ? [8, 6] : [13, 6] }) },
  { at: '.qm-stamp', box: { width: 92, shrink: 0 }, text: { size: 20, weight: 700, color: red } },
  { at: '.qm-next', look: { fill: '#9b622718' } },
  { at: '.qm-arrivals .qm-stamp', text: { size: 24 } },
  { at: '.qm-body', flex: true, box: { direction: 'column', grow: 1, basis: 0, gap: 3, minWidth: 0 } },
  { at: '.qm-note', text: { size: 18, italic: true, color: faint } },
  { at: '.qm-foot', box: { border: [1, 0, 0, 0], padding: [8, 0, 0, 0] }, look: { border: '#977852' } },
  { at: '.qm-time', text: { size: 18, weight: 700, color: red } },
  { at: '.qm-task', box: { grow: 1, minWidth: 0 }, text: { size: 17, color: faint, align: 'start' } },
];

export function drawLedger(): void {
  drawModal('castle-ledger', rules);
  drawModal('delivery-book', rules);
}
