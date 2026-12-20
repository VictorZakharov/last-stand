// The Versus bar drawn by the engine (ui/kit's sheet; #973), rule for rule from `_versus.scss`: at the screen's foot,
// the foe's moves as a skill bar (each slot its key, its name, its cooldown) and under it what the mob player does now,
// with on touch Possess and Let go a finger's height. The markup is `versus.ts`'s, written and listened to there. Sizes
// are px of the lobby's scale.
import { CONTROLS, TOUCH } from '../../controlsSheet';
import { finger } from '../../modalSheet';
import { FRAME, INK, INK_DIM, alpha } from '../../kit/theme';
import { Panel, layer } from '../../kit/panel';
import { SheetTree, type Sheet } from '../../kit/sheet';
import { barTopNow } from '../../bagBook';
import { uiScales } from '../../scale';

/** the bar's layer (`z-index: 30` among the page's) */
const BAR_LAYER = 30;
const FILL = 'rgba(18,12,8,.86)';

/** How far up the bar stands (px of its scale): over the bottom bar where a foe played has it (a desktop's), else at
 *  the screen's foot. */
function footRoom(): number {
  const top = barTopNow();
  if (top === null || TOUCH()) return 16;
  return (innerHeight - top) / uiScales.ui + 4;
}

const BAR: Sheet = [
  ...CONTROLS,
  { at: '#versus-bar', flex: true, box: () => ({ position: 'absolute', inset: ['auto', 0, footRoom(), 0],
    direction: 'column', alignItems: 'center', gap: 6 }) },
  { at: '#versus-bar .vs-moves', flex: true, box: { direction: 'row', gap: 6, wrap: true, justify: 'center' } },
  // (on a desktop the moves are the bottom bar's slots: versus.ts)
  { at: '#versus-bar .vs-moves', when: () => !TOUCH(), box: { display: 'none' } },
  {
    at: '#versus-bar .vs-move',
    flex: true,
    hits: true,
    box: () => ({ direction: 'column', alignItems: 'center', justify: 'center', width: 76,
      height: TOUCH() ? Math.max(finger(44), 58) : 58, border: 1, gap: 1 }),
    look: { fill: FILL, border: alpha(FRAME, 0.7), radius: 3, shadow: { blur: 8, color: 'rgba(0,0,0,.6)' } },
    text: { face: 'display', weight: 700, size: 13, color: INK, align: 'center', whole: true },
    hover: { look: { fill: 'rgba(40,28,16,.92)', border: FRAME } },
  },
  { at: '#versus-bar .vs-move.cooling', look: { border: alpha(FRAME, 0.3) }, text: { color: INK_DIM } },
  { at: '#versus-bar .vs-cd', text: { size: 12, color: INK_DIM } },
  {
    at: '#versus-bar .vs-box',
    flex: true,
    hits: true,
    box: { direction: 'row', alignItems: 'center', gap: 8, padding: [6, 12], border: 1, maxWidth: '96%' },
    look: { fill: 'rgba(18,12,8,.82)', border: alpha(FRAME, 0.7), radius: 3, shadow: { blur: 10, color: 'rgba(0,0,0,.7)' } },
    text: { face: 'display', weight: 700, size: 14, spacing: 0.4, color: INK, whole: false },
  },
  { at: '#versus-bar .vs-what', box: { shrink: 1, minWidth: 0 } },
  { at: '#versus-bar .btn', box: { display: 'none' } },
  { at: '#versus-bar .btn', when: TOUCH, box: () => ({ display: 'flex', minHeight: finger(44), padding: [0, 14] }) },
  { at: '#versus-bar .btn.hidden', box: { display: 'none' } },
];

let tree: SheetTree | null = null;

/** The bar drawn by the engine from now on, the page's own out of sight. */
export function drawVersusBar(page: HTMLElement): void {
  if (tree) return;
  page.classList.toggle('kit-mirror', true);
  const room = new Panel(layer(BAR_LAYER), { position: 'absolute', inset: 0 }, {}, 'ui');
  tree = new SheetTree(page, BAR, 'ui', room);
}
