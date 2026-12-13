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

// Size the whole lockup from one measure so its two lines and rule stay together on a narrow screen.
function titleSize(): number {
  const { w, h } = windowShare(1);
  return Math.min(100, w * 0.102, h * 0.116);
}
function band(offset: number): number {
  return windowShare(0.42).h + offset * titleSize();
}
const opacity = (element: Element): number => Number((element as HTMLElement).style.opacity || 0);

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
  // The tour clock drives all fades. Include [style] so the kit follows their inline opacity.
  { at: '#tour .tour-fade[style]', box: { position: 'absolute', inset: 0 },
    look: (el) => ({ fill: '#000', opacity: opacity(el) }) },
  { at: '#tour .tour-veil[style]',
    box: () => ({ position: 'absolute', inset: [band(-1.14), 0, 'auto', 0], height: titleSize() * 2.28 }),
    look: (el) => ({ fill: 'rgba(12,9,7,.72)', opacity: opacity(el) }) },
  { at: '#tour .tour-place[style]',
    box: () => ({ position: 'absolute', inset: [band(-0.82), 0, 'auto', 0] }),
    look: (el) => ({ opacity: opacity(el) }),
    text: () => ({ face: 'display', weight: 600, size: titleSize() * 0.24, line: 1.2,
      spacing: titleSize() * 0.085, color: INK, align: 'center', whole: true }) },
  { at: '#tour .tour-title[style]',
    box: () => ({ position: 'absolute', inset: [band(-0.48), 0, 'auto', 0] }),
    look: (el) => ({ opacity: opacity(el) }),
    text: () => ({ face: 'display', weight: 700, size: titleSize(), line: 1.14,
      spacing: titleSize() * 0.105, color: '#f4cf86', align: 'center', whole: true }) },
  { at: '#tour .tour-rule[style]',
    box: () => {
      const edge = windowShare(0.5).w - 2.35 * titleSize();
      return { position: 'absolute', inset: [band(0.81), edge, 'auto', edge], height: 2 };
    },
    look: (el) => ({ fill: '#d5a45f', opacity: opacity(el) }) },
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
