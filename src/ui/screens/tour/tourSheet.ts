// Keep the tour's caption clear of the shared hold prompt and the title above.
import { CONTROLS, SHORT } from '../../controlsSheet';
import { skipMargin } from '../../holdToSkip';
import { safeInsets } from '../../kit/safeArea';
import { finger, windowShare } from '../../modalSheet';
import { INK } from '../../kit/theme';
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
      const beside = innerWidth - 2 * skipMargin();
      const stack = beside < 320;
      const width = Math.min(46 * 20, stack ? windowShare(0.88).w : beside / k);
      const bottom = safeInsets().bottom + (stack ? 82 * uiScales.hud : innerHeight * (SHORT() ? 0.05 : 0.07));
      return { position: 'absolute', inset: ['auto', 'auto', bottom / k,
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
