// Game in progress drawn by the engine (ui/kit's sheet; #973), rule for rule from `_inProgress.scss`: the modal (the
// party's wave and battleground, Spectate and Stay in the village, side by side while they fit) and Match in
// progress · Spectate, a small button under the room's badge while the party's run lasts, in the village prompts'
// look (its key hidden on touch, a finger's height there). Both are `inProgress.ts`'s markup, written and listened
// to there as before; the button's place is the page's (its `top` and `left`, the middle it's centred on). Sizes
// are px of the lobby's scale.
import { CONTROLS, SHORT, TOUCH } from '../../controlsSheet';
import { accent } from '../../diagFrame';
import { HELP_TEXT } from '../../helpTextSheet';
import { DIALOG_ART } from '../../dialogArt';
import { drawModal, finger, windowShare } from '../../modalSheet';
import { FRAME, INK, INK_DIM } from '../../kit/theme';
import { Panel, layer } from '../../kit/panel';
import { SheetTree, type Sheet } from '../../kit/sheet';
import { drawnSeen, shownBox } from '../../kit/press';
import { bevel, warmEdge } from '../../pauseArt';
import { uiScales } from '../../scale';
import type { PanelStyle } from '../../../engine/ui';

/** the button's layer (`z-index: 30` among the page's) */
const BUTTON_LAYER = 30;

const POPUP: Sheet = [
  ...HELP_TEXT,
  ...DIALOG_ART,
  { at: '#in-progress .ip-box', box: () => ({ width: Math.min(500, windowShare(0.94).w), gap: SHORT() ? 6 : 10,
    padding: SHORT() ? [14, 18] : [22, 26] }) },
  { at: '#in-progress .sm-title', when: SHORT, text: { size: 24 } },
  { at: '#in-progress .ip-what', text: { size: 17, line: 1.4, color: INK, align: 'center' } },
  { at: '#in-progress .ip-then', text: { size: 14, line: 1.4, color: INK_DIM, align: 'center' } },
  { at: '#in-progress .ip-buttons', flex: true, box: { direction: 'row', wrap: true, gap: 10, justify: 'center',
    margin: [4, 0, 0, 0] } },
  { at: '#in-progress .ip-buttons .btn', box: () => ({ grow: 1, shrink: 1, basis: 170, maxWidth: 240,
    minHeight: TOUCH() ? finger(44) : undefined }) },
];

/** Where the button stands (px of the lobby's scale): its top the page's, its middle on the page's `left`. */
function placed(button: Element): PanelStyle {
  const k = uiScales.ui || 1;
  const style = (button as HTMLElement).style;
  const top = parseFloat(style.top) || 64;
  const middle = parseFloat(style.left) || innerWidth / 2;
  const width = drawnSeen(button) ? shownBox(button).width : 0;
  return { position: 'absolute', inset: [top / k, 'auto', 'auto', (middle - width / 2) / k] };
}

const BUTTON: Sheet = [
  ...CONTROLS,
  {
    at: '#watch-run',
    flex: true,
    hits: true,
    box: (button) => ({ ...placed(button), direction: 'row', alignItems: 'center', gap: 7, padding: [0, 12],
      height: TOUCH() ? Math.max(finger(44), 30) : 30, border: 1 }),
    look: { fill: ['#2a1a0ff0', '#0d0906f0'], border: '#090604', radius: 6,
      shadow: { blur: 12, y: 3, color: 'rgba(0,0,0,.7)' } },
    paint: bevel,
    marks: warmEdge,
    text: { face: 'display', weight: 700, size: 14, spacing: 0.4, color: INK, whole: true },
    hover: { look: { fill: ['#4a2d12f5', '#1a1008f5'] } },
  },
  { at: '#watch-run b', text: () => ({ color: accent() }) },
  { at: '#watch-run .wr-dot', text: { color: INK_DIM } },
  { at: '#watch-run .k', box: { minWidth: 18, padding: [0, 4], border: 1 }, look: { border: FRAME, radius: 2 },
    text: () => ({ size: 12, color: accent(), align: 'center' }) },
  { at: '#watch-run .k', when: TOUCH, box: { display: 'none' } },
];

let button: SheetTree | null = null;

/** The popup and the button drawn by the engine from now on, the page's own out of sight. */
export function drawInProgress(): void {
  if (button) return;
  drawModal('in-progress', POPUP);
  const page = document.getElementById('watch-run');
  if (!page) return;
  page.classList.toggle('kit-mirror', true);
  const room = new Panel(layer(BUTTON_LAYER), { position: 'absolute', inset: 0 }, {}, 'ui');
  button = new SheetTree(page, BUTTON, 'ui', room);
}
