// A partner inspected in the village drawn by the engine (ui/kit's sheet; #973), rule for rule from `_inspect.scss`:
// the window (a modal: his portrait, name, class and stats over a row a slot of what he wears, the line saying why a
// button is off, Trade, Add friend and Close; on a short screen the rows in two columns and the window wider), and
// a partner's ask to be friends at the top's middle of the screen, over the modals, hidden while the window is up.
// Each is `inspect.ts`'s markup, written and listened to there as before (an item's tooltip by its square's hover or
// tap). Sizes are px of the lobby's scale. Not drawn: a long name's ellipsis (cut at its box).
import { CONTROLS, SHORT, TOUCH } from '../../controlsSheet';
import { covered } from '../../coopRoomSheet';
import { accent } from '../../diagFrame';
import { HELP_TEXT } from '../../helpTextSheet';
import { DIALOG_ART } from '../../dialogArt';
import { drawModal, finger } from '../../modalSheet';
import { INK, INK_DIM, FRAME, alpha, mix } from '../../kit/theme';
import { Panel, LAYERS, layer } from '../../kit/panel';
import { SheetTree, type Sheet } from '../../kit/sheet';
import { popup } from '../../popupLook';
import { uiScales } from '../../scale';

/** the ask's top (px of the lobby's scale: a little under a trade's, so the two never lie on one another) */
const ASK_TOP = 206;
const ASK_TOP_SHORT = 120;
const ASK_LAYER = LAYERS.modal + 2;

/** An item's colour, as the page writes it (`--c`). */
const colourOf = (element: Element): string =>
  (element as HTMLElement).style.getPropertyValue('--c').trim() || '#555';

/** A slot's square's side (`34px`, 30 on a short screen). */
const squareSide = (): number => (SHORT() ? 30 : 34);

/** Whether the inspect window is up (the ask waits under it; `lab-shown`, a lab canary's, shows it over the
 *  window all the same: tools/lab/page/uiInspect.ts). */
const inspecting = (): boolean => !!document.querySelector('#inspect:not(.hidden)')
  && !document.querySelector('#befriend-ask.lab-shown');

/** The window: its head, the rows of what he wears, the line and the buttons. */
const WINDOW: Sheet = [
  ...HELP_TEXT,
  ...DIALOG_ART,
  { at: '#inspect .modal-box', box: () => ({ width: SHORT() ? 720 : 460, gap: SHORT() ? 6 : 10,
    padding: SHORT() ? [8, 12] : [16, 20] }) },
  // (the head's grid, `auto minmax(0, 1fr) auto`: the portrait, the name taking the rest, the stats)
  { at: '.in-head', flex: true, box: { direction: 'row', alignItems: 'center', gap: 12 } },
  { at: '.in-face', flex: true, box: () => ({ width: SHORT() ? 40 : 52, height: SHORT() ? 40 : 52, border: 1,
    shrink: 0, overflow: 'hidden' }), look: { fill: 'rgba(0,0,0,.4)', border: alpha(FRAME, 0.6) } },
  { at: '.in-face > img', box: { width: '100%', height: '100%' }, paint: covered },
  { at: '.in-face > svg', box: { width: '100%', height: '100%' }, picture: () => (SHORT() ? [38, 38] : [50, 50]) },
  { at: '.in-who', flex: true, box: { direction: 'column', grow: 1, basis: 0, minWidth: 0 } },
  { at: '.in-who .sm-title', box: { minWidth: 0, overflow: 'hidden' },
    text: () => ({ size: SHORT() ? 18 : 22, whole: true, align: 'center' }) },
  // (an inline line under the name, centred as the window's text is)
  { at: '.in-who small', box: { alignSelf: 'center' }, text: (element) => ({ size: 13, spacing: 1,
    color: (element as HTMLElement).style.color || INK }) },
  { at: '.in-stats', flex: true, box: { direction: 'row', gap: 12, shrink: 0 } },
  { at: '.in-stats .coop-stat', flex: true, box: { direction: 'column', alignItems: 'center', minWidth: 58 } },
  { at: '.in-stats .coop-stat b', text: () => ({ face: 'display', weight: 700, size: 20, color: accent(), line: 1.1 }) },
  { at: '.in-stats .coop-stat small', text: { face: 'body', size: 11, spacing: 1, upper: true, color: INK_DIM,
    whole: true } },
  // (the rows' grid, one column, two on a short screen)
  { at: '.in-gear', flex: true, box: () => ({ direction: 'row', wrap: true, gap: [SHORT() ? 12 : 0, 3], margin: 0,
    padding: 4, border: 1 }), look: { fill: '#0d0906', border: alpha(FRAME, 0.55), radius: 6 } },
  { at: '.in-slot:nth-child(odd)', look: { fill: '#e5b3640d', radius: 4 } },
  { at: '.in-slot', flex: true, box: () => ({ direction: 'row', alignItems: 'center', gap: 10,
    minHeight: SHORT() ? 30 : 36, width: SHORT() ? '48%' : '100%', shrink: 0 }) },
  {
    at: '.in-slot > .sitem',
    flex: true,
    hits: true,
    box: () => ({ width: squareSide(), height: squareSide(), padding: 3, border: 1, shrink: 0,
      alignItems: 'center', justify: 'center' }),
    look: (element) => ({ fill: [mix(colourOf(element), 0.22, '#151315'), '#080708'], radial: { y: 0.45, stop: 0.78 },
      border: '#000' }),
    ring: colourOf,
    hover: { lit: 1.35 },
  },
  { at: '.in-slot > .sitem .item-icon', picture: () => [squareSide() - 8, squareSide() - 8] },
  { at: '.in-slot > .in-empty', hits: false, look: { opacity: 0.4 }, ring: () => 'rgba(0,0,0,0)' },
  { at: '.in-slot-name', flex: true, box: { direction: 'column', minWidth: 0, grow: 1, basis: 0 } },
  { at: '.in-slot-name small', text: { size: 11, spacing: 1, upper: true, color: INK_DIM, align: 'start' } },
  { at: '.in-slot-name b', box: { minWidth: 0, overflow: 'hidden' },
    text: (element) => ({ size: 14, weight: 700, whole: true, align: 'start',
      color: (element as HTMLElement).style.color || INK }) },
  { at: '.in-slot-name b.none', text: { weight: 400, color: INK_DIM } },
  // the line and the buttons
  { at: '.in-line', box: () => ({ margin: 0, minHeight: (SHORT() ? 13 : 14) * 1.3 }),
    text: () => ({ size: SHORT() ? 13 : 14, color: INK, align: 'center' }) },
  { at: '.in-buttons', flex: true, box: { direction: 'row', wrap: true, justify: 'center', gap: 10 } },
  { at: '.in-buttons .btn', box: () => ({ minWidth: 120,
    minHeight: TOUCH() ? finger(SHORT() ? 36 : 44) : undefined }) },
  // (still under the pointer, as the page's disabled button is: a press on it does nothing, `press.ts`)
  { at: '.in-buttons .btn:disabled', look: { opacity: 0.45 } },
];

/** A partner's ask to be friends: a framed row at the top's middle, Accept and Not now. */
const ASK: Sheet = [
  ...CONTROLS,
  {
    at: '#befriend-ask',
    flex: true,
    box: () => ({ direction: 'row', wrap: true, alignItems: 'center', justify: 'center', gap: [10, 6],
      maxWidth: (innerWidth - 16) / uiScales.ui, padding: [9, 12, 9, 12], border: 1,
      margin: [SHORT() ? ASK_TOP_SHORT : ASK_TOP, 0, 0, 0], display: inspecting() ? 'none' : 'flex' }),
    text: { size: 14, color: INK },
  },
  { at: '#befriend-ask.hidden', box: { display: 'none' } },
  { at: '#befriend-ask .btn', hits: true, box: () => ({ padding: [5, 12], minHeight: TOUCH() ? finger(40) : undefined }),
    text: { size: 13 } },
  { at: '#befriend-ask-text', box: { minWidth: 0 } },
  ...popup('#befriend-ask'),
];

let ask: SheetTree | null = null;

/** The inspect window and the ask to be friends drawn by the engine from now on, the page's own out of sight. */
export function drawInspect(): void {
  if (ask) return;
  drawModal('inspect', WINDOW);
  const page = document.getElementById('befriend-ask');
  if (!page) return;
  page.classList.toggle('kit-mirror', true);
  const room = new Panel(layer(ASK_LAYER),
    { position: 'absolute', inset: 0, direction: 'column', alignItems: 'center', justify: 'start' }, {}, 'ui');
  ask = new SheetTree(page, ASK, 'ui', room);
}
