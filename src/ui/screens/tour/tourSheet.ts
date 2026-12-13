// The village tour's caption, title card and Skip button drawn by the engine (ui/kit's sheet), rule for rule from
// `_tour.scss`: the caption at the foot of the window (its width held within it, one or two lines, sized down on a
// short screen), the title fading in over the middle, Skip in the top right corner (a finger's height on touch, its
// key hidden there). Sizes are px of the lobby's scale.
import { CONTROLS, SHORT, TOUCH } from '../../controlsSheet';
import { accent } from '../../diagFrame';
import { finger, windowShare } from '../../modalSheet';
import { ACCENT, FRAME, INK } from '../../kit/theme';
import { Panel, layer } from '../../kit/panel';
import { SheetTree, type Sheet } from '../../kit/sheet';
import { uiScales } from '../../scale';

/** the layer (`z-index: 48`, as photo mode's) */
const LAYER = 48;

// Keep the picture at full size while the wind clips its parent from the right.
function titleWidth(): number {
  const { w, h } = windowShare(1);
  return Math.min(560, w * 0.94, h * 0.78);
}
/** The same rectangle in screen pixels for the engine's particle layer. */
export function titleBox(): DOMRect {
  const width = titleWidth() * uiScales.ui;
  return new DOMRect((innerWidth - width) / 2, innerHeight * 0.42 - width / 4, width, width / 2);
}

const TOUR: Sheet = [
  ...CONTROLS,
  { at: '#tour', flex: true, box: { position: 'absolute', inset: 0 } },
  {
    at: '#tour .tour-caption',
    box: () => {
      const k = uiScales.ui || 1;
      const width = Math.min(46 * 20, windowShare(0.88).w);
      return { position: 'absolute', inset: ['auto', 'auto', (innerHeight * (SHORT() ? 0.05 : 0.07)) / k,
        (innerWidth / k - width) / 2], width, padding: [8, 16] };
    },
    look: { fill: 'rgba(8,6,4,.55)', radius: 4 },
    text: () => ({ face: 'display', weight: 600, size: SHORT() ? 15 : 20, line: 1.4, color: INK, align: 'center' }),
  },
  { at: '#tour .tour-title[style]', flex: true,
    box: (el) => {
      const width = titleWidth();
      const remaining = Number((el as HTMLElement).style.getPropertyValue('--remaining') || 1);
      return { position: 'absolute', inset: [windowShare(0.42).h - width / 4, 'auto', 'auto', windowShare(0.5).w - width / 2],
        width: width * remaining, height: width / 2, overflow: 'hidden' };
    },
    look: (el) => ({ opacity: Number((el as HTMLElement).style.opacity || 0) }) },
  { at: '#tour .tour-title svg', box: () => ({ position: 'absolute', inset: [0, 'auto', 'auto', 0],
    width: titleWidth(), height: titleWidth() / 2 }), picture: () => [titleWidth(), titleWidth() / 2] },
  { at: '#tour .tour-play', hits: true,
    box: () => {
      const { w, h } = windowShare(1);
      const width = Math.min(300, w * 0.88), height = Math.max(finger(48), 54);
      return { position: 'absolute', inset: [(h - height) / 2, 'auto', 'auto', (w - width) / 2], width, height, border: 1 };
    },
    look: { fill: 'rgba(18,12,8,.94)', border: '#dfae64', radius: 4, shadow: { blur: 12, color: 'rgba(0,0,0,.8)' } },
    text: { face: 'display', weight: 700, size: 18, color: '#ffe2a0', align: 'center', whole: true },
    hover: { look: { fill: '#382611', border: '#ffe2a0' } } },
  {
    at: '#tour .tour-skip',
    flex: true,
    hits: true,
    box: () => ({ position: 'absolute', inset: [14, 14, 'auto', 'auto'], direction: 'row', alignItems: 'center', gap: 7,
      padding: [0, 12], height: TOUCH() ? Math.max(finger(44), 32) : Math.max(32, 36 / (uiScales.ui || 1)), border: 1 }),
    look: { fill: 'rgba(18,12,8,.82)', border: FRAME, radius: 3, shadow: { blur: 10, color: 'rgba(0,0,0,.7)' } },
    text: { face: 'display', weight: 700, size: 14, spacing: 0.4, color: INK, whole: true },
    hover: { look: { fill: 'rgba(40,28,16,.9)', border: ACCENT } },
  },
  { at: '#tour .tour-skip .k', box: { minWidth: 18, padding: [0, 4], border: 1 }, look: { border: FRAME, radius: 2 },
    text: () => ({ size: 12, color: accent(), align: 'center' }) },
  { at: '#tour .tour-skip .k', when: TOUCH, box: { display: 'none' } },
];

let tree: SheetTree | null = null;

/** The tour's layer drawn by the engine from now on, the page's own out of sight. */
export function drawTour(): void {
  if (tree) return;
  const page = document.getElementById('tour');
  if (!page) return;
  page.classList.add('kit-mirror');
  const room = new Panel(layer(LAYER), { position: 'absolute', inset: 0 }, {}, 'ui');
  tree = new SheetTree(page, TOUR, 'ui', room);
}
