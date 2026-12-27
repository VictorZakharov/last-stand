// The Versus bar drawn by the engine (ui/kit's sheet; #973), rule for rule from `_versus.scss`: at the screen's foot,
// the foe's moves as a skill bar (each slot its key, its name, its cooldown) and under it what the mob player does now,
// with on touch Possess and Let go a finger's height. The markup is `versus.ts`'s, written and listened to there. Sizes
// are px of the lobby's scale.
import { CONTROLS, TOUCH } from '../../controlsSheet';
import { bevel } from '../../pauseArt';
import { inkWash } from '../../warTableTrim';
import { BRASS_BUTTONS } from '../../coopArt';
import { finger } from '../../modalSheet';
import { FRAME, INK, INK_DIM, alpha } from '../../kit/theme';
import { Panel, layer } from '../../kit/panel';
import { SheetTree, type Sheet } from '../../kit/sheet';
import { besideCards, overCards } from '../warband/warbandSheet';
import { barTopNow } from '../../bagBook';
import { uiScales } from '../../scale';

/** the bar's layer (`z-index: 30` among the page's) */
const BAR_LAYER = 30;

/** the room Possess takes in the corner by touch, a foe in the middle of the view (px) */
const CORNER_W = 126;

/** How far up the bar stands (px of its scale): choosing a foe, over the cards, or touch's Possess
 *  beside them where there's room; over the bottom bar where a foe played has it (a desktop's), else at the screen's
 *  foot. */
function footRoom(): number {
  const top = FOOT_KEPT.over ? barTopNow() : null;
  const { classList } = document.getElementById('versus-bar')!;
  if (classList.contains('corner')) return besideCards(CORNER_W);
  if (classList.contains('bare')) return overCards();
  if (top === null || TOUCH()) return 16;
  return (innerHeight - top) / uiScales.ui + 4;
}

/** A lab canary's switch: off, the line stands at the screen's foot over the bottom bar's keys, as it did. */
export const FOOT_KEPT = { over: true };
/** the foot's room as the tree last laid the bar out by */
let footLaid = -1;

const BAR: Sheet = [
  ...CONTROLS,
  ...BRASS_BUTTONS,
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
    paint: bevel,
    look: { fill: ['#382312', '#130b05'], border: '#130b05', radius: 6, shadow: { blur: 8, color: 'rgba(0,0,0,.6)' } },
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
    paint: bevel,
    look: { fill: ['#2a1a0ff0', '#0d0906f0'], border: '#130b05', radius: 6, shadow: { blur: 10, color: 'rgba(0,0,0,.7)' } },
    text: { face: 'display', weight: 700, size: 14, spacing: 0.4, color: INK, whole: false },
  },
  { at: '#versus-bar.bare .vs-box', paint: inkWash, box: { padding: [2, 30], border: 0 },
    look: { fill: 'rgba(0,0,0,0)', radius: 0, shadow: undefined },
    text: { face: 'body', weight: 500, size: 14.5, spacing: 0, color: '#e6d9bd' } },
  { at: '#versus-bar.silent .vs-box', box: { display: 'none' } },
  { at: '#versus-bar.corner', box: { alignItems: 'end' } },
  { at: '#versus-bar.corner .vs-box', paint: () => null, box: { padding: [0, 12, 0, 0] } },
  { at: '#versus-bar.corner .vs-what', box: { display: 'none' } },
  { at: '#versus-bar .vs-what', flex: true, box: { direction: 'row', alignItems: 'center', gap: 5, shrink: 1,
    minWidth: 0 } },
  { at: '#versus-bar .gd-mouse', picture: [12, 17] },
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

/** The bar laid out again where the bottom bar's top moved (lent to a foe played, given back, the window resized): its
 *  tree follows the page only when told, and the line stood at the screen's foot over the keys it lent, worked out
 *  before the bar was shown (from play, a screenshot of "Playing The Elder Thornheart" over LMB, RMB and 1). */
export function followVersusFoot(): void {
  const room = footRoom();
  if (!tree || room === footLaid) return;
  footLaid = room;
  tree.refresh();
}
