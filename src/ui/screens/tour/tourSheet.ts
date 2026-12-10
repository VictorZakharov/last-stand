// The village tour's caption, title card and Skip button drawn by the engine (ui/kit's sheet), rule for rule from
// `_tour.scss`: the caption at the foot of the window (its width held within it, one or two lines, sized down on a
// short screen), the title fading in over the middle, Skip in the top right corner (a finger's height on touch, its
// key hidden there). Sizes are px of the lobby's scale.
import { CONTROLS, SHORT, TOUCH } from '../../controlsSheet';
import { accent } from '../../diagFrame';
import { finger, windowShare } from '../../modalSheet';
import { ACCENT, FRAME, INK, INK_DIM } from '../../kit/theme';
import { Panel, layer } from '../../kit/panel';
import { SheetTree, type Sheet } from '../../kit/sheet';
import { uiScales } from '../../scale';

/** the layer (`z-index: 48`, as photo mode's) */
const LAYER = 48;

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
  // (the dark a cut into a room is made under)
  {
    at: '#tour .tour-fade',
    box: { position: 'absolute', inset: 0 },
    look: (element) => ({ fill: '#000', opacity: element.classList.contains('on') ? 1 : 0 }),
    ease: 0.3,
  },
  // (the title card: a band over the picture, the place's name over the title, a rule under it)
  {
    at: '#tour .tour-veil',
    box: () => ({ position: 'absolute', inset: [(innerHeight * (SHORT() ? 0.17 : 0.2)) / (uiScales.ui || 1), 0, 'auto', 0],
      height: (innerHeight * (SHORT() ? 0.42 : 0.38)) / (uiScales.ui || 1) }),
    look: (element) => ({ fill: 'rgba(0,0,0,.5)', opacity: element.classList.contains('on') ? 1 : 0 }),
    ease: 2.2,
  },
  {
    at: '#tour .tour-place',
    box: () => ({ position: 'absolute', inset: [(innerHeight * (SHORT() ? 0.2 : 0.24)) / (uiScales.ui || 1), 0, 'auto', 0] }),
    look: (element) => ({ opacity: element.classList.contains('on') ? 1 : 0 }),
    ease: 2.2,
    text: () => ({ face: 'display', weight: 600, size: SHORT() ? 14 : 22, spacing: SHORT() ? 7 : 11, color: INK, align: 'center' }),
  },
  {
    at: '#tour .tour-title',
    box: () => ({ position: 'absolute', inset: [(innerHeight * (SHORT() ? 0.26 : 0.3)) / (uiScales.ui || 1), 0, 'auto', 0] }),
    look: (element) => ({ opacity: element.classList.contains('on') ? 1 : 0 }),
    ease: 2.2,
    text: () => ({ face: 'display', weight: 700, size: SHORT() ? 56 : 104, spacing: SHORT() ? 10 : 20, color: ACCENT, align: 'center' }),
  },
  {
    at: '#tour .tour-rule',
    box: () => {
      const k = uiScales.ui || 1;
      return { position: 'absolute', inset: [(innerHeight * (SHORT() ? 0.54 : 0.53)) / k, innerWidth / k * 0.3, 'auto', innerWidth / k * 0.3], height: 2 };
    },
    look: (element) => ({ fill: ACCENT, opacity: element.classList.contains('on') ? 1 : 0 }),
    ease: 2.2,
  },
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
  void INK_DIM;
}
