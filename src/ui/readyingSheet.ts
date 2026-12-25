// The fight's loading bar drawn by the engine (ui/kit's sheet; #973), rule for rule from `styles/_readying.scss`: the
// lobby dimmed, a small framed panel in its middle saying what it readies, and the loading screen's bar filling under
// it. Over the lobby (`z-index: 30`), and a co-op guest's joining its host's run over the dialogs too (45); hidden
// while the save slots or a modal show, unless it's a guest's. It's `readying.ts`'s markup, written there as before:
// its `on` and `join` classes, its label, the line under the bar, and how far along it is (`--p`), the fill gliding to
// it (`--glide`, else 0.3 s) and creeping on between (`--creeps`; readyingPace.ts). Sizes are px of the lobby's scale.
import { Panel, layer, onFrame } from './kit/panel';
import { SheetTree, type Sheet } from './kit/sheet';
import { coverFrame } from '../game/fightCover';
import type { SheetText } from './kit/sheetRules';
import { FRAME_DARK, INK, PANEL } from './kit/theme';
import { OUTLINE } from './overlay/paint';
import { uiScales } from './scale';
import { hasKept } from './domCache';
import { barFrame } from './readyingDrawn';
import { barPaced, beginsAgain } from './readyingPace';

/** its layers: over the lobby, and a guest's join over the hall of heroes, the save slots and the dialogs */
const LAYER = 30;
const JOIN_LAYER = 45;
/** the fill's glide where the page sets none (`transition: transform .3s ease-out`), s */
const GLIDE = 0.3;

/** its label's words, as drawn (the lab counts its lines by them: `lab ui --states readying`) */
export const LABEL_TEXT: SheetText = { face: 'display', weight: 700, size: 14, spacing: 2.8, upper: true,
  align: 'center', color: INK, shadows: OUTLINE };

/** the line under the bar's words, as drawn: what's being done now (at 13 in the dim ink, a review couldn't read it on
 *  an upright phone) */
export const STEP_TEXT: SheetText = { size: 15, align: 'center', color: INK, shadows: OUTLINE };

/** what a harness holds (`lab ui --states readying --canary`): `labelWide` gives the label that width (px of the
 *  lobby's scale), so its words wrap; 0 leaves it as wide as its words */
export const READYING_HOLD = { labelWide: 0 };

/** Whether the bar shows: on, and (but for a guest's join) no save slots or modal over it (`_base.scss`). */
function shown(page: HTMLElement): boolean {
  if (!hasKept(page, 'on')) return false;
  if (hasKept(page, 'join')) return true;
  return !document.querySelector(':is(#saves, .modal).kit-mirror:not(.hidden)');
}

/** how far the fill stands now (0 to 1), gliding to the page's `--p` */
let filled = 0;

/** The fill's gradient across it (`linear-gradient(90deg, #5a0e06, #c2300e 55%, #ff8a3a 92%, #ffe0a0)`), painted
 *  at the fill's box, which grows as the page's `scaleX` stretched it. */
function paintFill() {
  return {
    key: 'readying fill',
    size: [64, 4] as [number, number],
    paint: (c: CanvasRenderingContext2D): void => {
      const across = c.createLinearGradient(0, 0, 64, 0);
      across.addColorStop(0, '#5a0e06');
      across.addColorStop(0.55, '#c2300e');
      across.addColorStop(0.92, '#ff8a3a');
      across.addColorStop(1, '#ffe0a0');
      c.fillStyle = across;
      c.fillRect(0, 0, 64, 4);
    },
  };
}

const READYING: Sheet = [
  { at: '#readying', flex: true, box: () => ({ position: 'absolute', inset: 0, padding: 16 / uiScales.ui,
    alignItems: 'center', justify: 'center' }), look: { fill: 'rgba(0,0,0,.55)' } },
  // (a duel's arena till its first round, hidden whole: no hero seen where he stood before it, `showDuelWait`)
  { at: '#readying.duel', look: { fill: '#07080b' } },
  // (a run's arena till its first frames are drawn, `coverBattle`; the dark alone where no bar led into it)
  { at: '#readying.covers', look: { fill: '#07080b' } },
  { at: '#readying .rd-box', flex: true, box: { direction: 'column', alignItems: 'center', gap: 10, maxWidth: '100%',
    padding: [16, 24], border: 1 }, look: { fill: PANEL, border: FRAME_DARK,
    shadow: { blur: 30, y: 8, color: 'rgba(0,0,0,.6)' } }, ring: () => 'rgba(160,124,70,.35)' },
  { at: '#readying.bare .rd-box', box: { display: 'none' } },
  { at: '#readying .rd-sub', text: LABEL_TEXT,
    box: () => (READYING_HOLD.labelWide ? { width: READYING_HOLD.labelWide } : {}) },
  // (`min(320px, 100vw - 80px)`, its ring a border of the ring's colour)
  { at: '#readying .rd-bar', flex: true, box: () => ({ direction: 'row', width: Math.min(320, (innerWidth - 80)
    / uiScales.ui), height: 6, border: 1, overflow: 'hidden' }),
    look: { fill: ['#000000', '#140606'], border: '#3a1a14', radius: 3 } },
  { at: '#readying .rd-step', text: STEP_TEXT },
  // (a wait with nothing to say, a duel's for its players: no empty line's room under the bar)
  { at: '#readying .rd-step:empty', box: { display: 'none' } },
  { at: '#readying .rd-fill', box: () => ({ width: `${filled * 100}%`, height: '100%' }), paint: paintFill },
];

/** The fill moved on `seconds` towards `target`, over the page's glide (`--glide`, ms) or 0.3 s, and creeping on
 *  where the page says so; under reduced motion, there at once and never creeping. */
function glide(page: HTMLElement, target: number, seconds: number): void {
  const set = parseFloat(page.style.getPropertyValue('--glide'));
  const pace = { glide: Number.isFinite(set) && set > 0 ? set / 1000 : GLIDE,
    creeps: page.style.getPropertyValue('--creeps') === '1' };
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  filled = reduced ? target : barPaced(filled, target, seconds, pace);
}

/** The fight's loading bar drawn by the engine from now on, its page element out of sight. */
export function drawReadying(): void {
  const page = document.getElementById('readying');
  if (!page) return;
  page.classList.toggle('kit-mirror', true);
  const rooms = new Map<number, Panel>();
  const roomAt = (z: number): Panel => {
    let room = rooms.get(z);
    if (!room) rooms.set(z, (room = new Panel(layer(z), { position: 'absolute', inset: 0 }, {}, 'ui')));
    return room;
  };
  let tree: SheetTree | null = null;
  let treeAt = -1;
  let last = performance.now();
  let wasShown = false;
  let labelled = '';
  onFrame(() => {
    const now = performance.now();
    coverFrame(now);
    const target = Math.min(1, Math.max(0, parseFloat(page.style.getPropertyValue('--p')) || 0));
    const show = shown(page);
    if (show) {
      const label = page.style.getPropertyValue('--labelled');
      if (beginsAgain(filled, target, !wasShown, label !== labelled)) filled = 0;
      labelled = label;
      glide(page, target, (now - last) / 1000);
    }
    wasShown = show;
    barFrame(now, show ? filled : null);
    last = now;
    const z = hasKept(page, 'join') ? JOIN_LAYER : LAYER;
    if (tree && (!show || z !== treeAt)) {
      tree.remove();
      tree = null;
    }
    if (show && !tree) {
      tree = new SheetTree(page, READYING, 'ui', roomAt(z));
      treeAt = z;
    }
  });
}
