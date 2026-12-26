// The developer mode's pieces drawn by the engine (ui/kit's sheet; #973), from `dev.scss` rule for rule: the panel
// (F8) down the screen's left edge, scrolling within the window; the DEV tab that opens it; the free camera's hint
// and its touch buttons; the question before an agent is let in and the badge while one is connected, the owner's drawing for it. The panel, the
// tab, the question and the badge stay on the page out of sight (`.kit-mirror`), their buttons pressed where the
// engine draws them (`kit/forward.ts`: a select's list is the game's own, `altSelectSheet.ts`). The free camera's
// layer stays laid out on the page, painting nothing (`.kit-ghost`): it takes the drags and the wheel as they come,
// their movement and all. Loaded with the mode's module alone, as `dev.scss` is. Sizes are px of the lobby's scale.
import { CONTROLS, TOUCH } from '../ui/controlsSheet';
import { finger } from '../ui/modalSheet';
import { ACCENT, FRAME, HIGHLIGHT, INK, INK_DIM, WELL, WELL_LIT, alpha } from '../ui/kit/theme';
import { Panel } from '../ui/kit/panel';
import { layer } from '../ui/kit/panelLayers';
import { SheetTree, type Rule, type Sheet } from '../ui/kit/sheet';
import { seeThrough } from '../ui/kit/forward';
import { uiScales } from '../ui/scale';
import { TALLEST_SLOT, atlasSide } from '../ui/overlay/atlas';
import { G } from '../state';
import { paintStrokes } from './agentDraw';
import type { PanelStyle } from '../engine/ui';

/** the panel's and the tab's layer (`z-index: 44`), the fly's (`32`), the question's and the badge's (`60`, `61`),
 *  the owner's drawing for the agent under the badge (`60`) */
const PANEL_LAYER = 44;
const FLY_LAYER = 32;
const ASK_LAYER = 60;
const BADGE_LAYER = 61;
const DRAW_LAYER = 60;
/** the panel's most width (px) */
const PANEL_WIDTH = 360;
/** `$panel`'s colour, its alpha the panel's opacity (`--dev-opacity`) */
const PANEL_RGB = '12,11,14';
/** a free camera button's least size (css px: `touch(56px)` by `touch(48px)`) */
const FLY_BUTTON = { width: 56, height: 48 };
/** the brightest of the stats' figures, and the first ones' green */
const FIGURE = '#f6fff9';
const FIGURE_FIRST = '#b5f3cc';
/** the freeze button's blues, off and on */
const FREEZE = { ink: '#8fd8ff', border: '#4e88aa', inkOn: '#c9f4ff', fillOn: ['#19435a', '#102b3b'] as [string, string] };

/** The panel's opacity now (`--dev-opacity`, its slider's: 0.5 to 1). */
function opacity(): number {
  return parseFloat(document.body.style.getPropertyValue('--dev-opacity')) || 0.95;
}

/** The window's size in px of the lobby's scale. */
const windowWide = (): number => innerWidth / (uiScales.ui || 1);
const windowTall = (): number => innerHeight / (uiScales.ui || 1);

/** A select's words: its option chosen and the arrow a dropdown shows. */
function chosen(element: Element): string {
  const select = element as HTMLSelectElement;
  return `${select.selectedOptions[0]?.text ?? ''}  ▾`;
}

/** A control's well: the dark fill, a thin frame, rounded a little. */
const WELL_LOOK = { fill: WELL, border: alpha(FRAME, 0.55), radius: 3 };

/** A part of a grid row (`grid-template-columns: repeat(n, minmax(0, 1fr))`): a share of its row a little under
 *  its own, so `count` and their gaps fit a row and the next wraps, each grown alike to fill what the gaps leave. */
function column(count: number): PanelStyle {
  const share = Math.floor(100 / count) - 3;
  return { grow: 1, shrink: 0, basis: `${share}%`, minWidth: 0 };
}

const PANEL_SHEET: Sheet = [
  ...CONTROLS,
  {
    at: '#dev-panel',
    flex: true,
    hits: true,
    scrolls: 'bar',
    box: () => ({ position: 'absolute', inset: [0, 'auto', 'auto', 0], width: Math.min(PANEL_WIDTH, windowWide()),
      maxHeight: windowTall(), direction: 'column', padding: [6, 10, 10, 10], border: [0, 1, 1, 0] }),
    look: () => ({ fill: `rgba(${PANEL_RGB},${opacity()})`, border: alpha(FRAME, 0.6) }),
    text: { face: 'body', size: 15, color: INK },
  },
  { at: '#dev-panel details', flex: true, box: { direction: 'column', padding: [4, 0], border: [1, 0, 0, 0] },
    look: { border: alpha(FRAME, 0.3) } },
  { at: '#dev-panel details:not([open]) > :not(summary)', box: { display: 'none' } },
  { at: '#dev-panel summary', hits: true, box: { padding: [3, 0] },
    text: { face: 'display', weight: 700, size: 12, spacing: 2, upper: true, color: ACCENT } },
  { at: '#dev-panel details[open] > summary', before: { says: '▾  ', text: { size: 10 } } },
  { at: '#dev-panel details:not([open]) > summary', before: { says: '▸  ', text: { size: 10 } } },
  { at: '#dev-panel .dv-perf-head', flex: true,
    box: { direction: 'row', alignItems: 'center', justify: 'between', gap: 8, minHeight: 18 } },
  { at: '#dev-panel .dv-perf-head .dv-stats',
    text: { face: 'body', size: 10, spacing: 0, upper: false, color: INK_DIM, align: 'end', whole: true } },
  // (each control faded by the panel's opacity on its own, so the one pointed at shows whole while its neighbours
  // keep the slider's value: a fade of the whole panel would cap it)
  { at: '#dev-panel :is(button, select, input[type=number])', hits: true, box: { border: 1, shrink: 0 },
    look: () => ({ ...WELL_LOOK, opacity: opacity() }), text: { color: INK } },
  { at: '#dev-panel button', box: { padding: [3, 8], height: 28 }, text: { whole: true, align: 'center' },
    hover: { look: { border: HIGHLIGHT, opacity: 1 } } },
  { at: '#dev-panel button.on', look: { fill: WELL_LIT, border: HIGHLIGHT }, text: { color: HIGHLIGHT } },
  { at: '#dev-panel button:disabled', look: { opacity: 0.4 }, hover: { look: { border: alpha(FRAME, 0.55) } } },
  { at: '#dev-panel select', box: { padding: [3, 4], height: 28, maxWidth: '100%', overflow: 'hidden' },
    says: chosen, text: { whole: true }, hover: { look: { border: HIGHLIGHT } } },
  { at: '#dev-panel input[type=number]', box: { width: 64, padding: [3, 4], height: 28 } },
  { at: '#dev-panel input[type=checkbox]', hits: true, box: { width: 13, height: 13, margin: [3, 3, 3, 4], shrink: 0 } },
  { at: '#dev-panel input[type=range]', hits: true, box: { width: 100, height: 16, shrink: 0 } },
  { at: '#dev-panel label', flex: true, hits: true, box: { direction: 'row', alignItems: 'center', gap: 4 } },
  { at: '#dev-panel label', when: TOUCH, box: () => ({ minHeight: finger(28) }) },
  // the head
  { at: '.dv-head', flex: true,
    box: { direction: 'row', wrap: true, alignItems: 'center', justify: 'between', gap: 8, padding: [0, 0, 4, 0] } },
  { at: '.dv-head > b', text: { face: 'display', weight: 700, size: 14, spacing: 2, color: ACCENT } },
  { at: '.dv-opacity', box: { margin: [0, 0, 0, 'auto'] }, text: { size: 11, color: INK_DIM } },
  { at: '.dv-opacity input[type=range]', box: { width: 80 } },
  { at: '.dv-opacity output', box: { minWidth: 28 } },
  // the rows
  { at: '.dv-row', flex: true, box: { direction: 'row', wrap: true, alignItems: 'center', gap: 5, margin: [5, 0] } },
  { at: '.dv-speed-row', box: { wrap: false, gap: 4 } },
  { at: '.dv-speed-row button', box: { grow: 1, basis: 0, minWidth: 0, padding: [3, 4] } },
  { at: '.dv-speed-row :is([data-act=freeze], [data-act=step])', box: { grow: 0, basis: 'auto' } },
  { at: '#dev-panel .dv-freeze', look: { border: FREEZE.border }, text: { color: FREEZE.ink } },
  { at: '#dev-panel .dv-freeze.on', look: { fill: FREEZE.fillOn, border: FREEZE.ink }, text: { color: FREEZE.inkOn } },
  { at: '.dv-camera-row', box: { wrap: false, gap: 4 } },
  { at: '.dv-camera-row button', box: { grow: 1, basis: 0, minWidth: 0, padding: [3, 3] } },
  { at: '.dv-camera-row button:last-child', box: { grow: 0.75 } },
  { at: '.dv-profile', box: { margin: [0, 0, 0, 'auto'] } },
  { at: '.dv-label', text: () => ({ color: alpha(INK_DIM, opacity()) }) },
  { at: '.dv-note', box: { minHeight: 12 }, text: { size: 12, color: INK_DIM } },
  { at: '.dv-styles', flex: true, box: { direction: 'row', wrap: true, gap: 5 } },
  { at: '.dv-gear-pick [data-in=base]', box: { grow: 1, basis: 0, minWidth: 65 } },
  { at: ':is(.dv-gear-note, .dv-spawn-note, .dv-fly-speed):empty', box: { display: 'none' } },
  // the performance's figures
  { at: '.dv-perf-info', flex: true, box: { direction: 'row', wrap: true, gap: [6, 1], margin: [4, 0] },
    text: { size: 11, line: 14 / 11, color: INK_DIM } },
  { at: '.dv-perf-info > span', box: column(4), text: { whole: true } },
  { at: ':is(.dv-stats, .dv-perf-info) strong', text: { weight: 700, color: FIGURE } },
  { at: '.dv-stats strong:first-child, .dv-perf-info span:nth-child(2) strong', text: { color: FIGURE_FIRST } },
  { at: '.dv-parts', flex: true, box: { direction: 'row', wrap: true, gap: [8, 4], margin: [4, 0] } },
  { at: '.dv-dials', flex: true, box: { direction: 'column', gap: 4, margin: [4, 0] } },
  { at: '#dev-panel .dv-dial', flex: true, box: { direction: 'row', alignItems: 'center', gap: 6 } },
  { at: '.dv-dial-name', box: { grow: 1, basis: 0, minWidth: 0, overflow: 'hidden' }, text: { size: 13, whole: true } },
  { at: '#dev-panel .dv-dial input[type=range]', box: { width: 120 } },
  { at: '.dv-dial output', box: { width: 34, shrink: 0 }, text: { size: 12, align: 'end', whole: true } },
  { at: '.dv-tune-note:empty', box: { display: 'none' } },
  { at: '.dv-part', box: { ...column(2), overflow: 'hidden' } },
  { at: '.dv-part-name', box: { grow: 1, minWidth: 0, overflow: 'hidden' }, text: { whole: true } },
  { at: '.dv-ms', box: { margin: [0, 0, 0, 'auto'], padding: [0, 0, 0, 4], shrink: 0 }, text: { color: INK_DIM, whole: true } },
  { at: '.dv-ms:empty', box: { display: 'none' } },
  { at: '.dv-ms.faint', look: { opacity: 0.55 } },
  // (the cue that more is below, at the foot of what shows: the panel scrolled by the kit, its foot followed)
  { at: '.dv-scroll-cue', box: { display: 'none' } },
  // the agent's section
  { at: '.dv-agent-code', box: { wrap: false } },
  { at: 'input[data-agent=command]', box: { grow: 1, minWidth: 0, width: 'auto', height: 28, padding: [3, 6] },
    text: { face: 'mono', size: 12 } },
  // (the profiler draws the scene alone)
  { at: 'body.profiling #dev-panel', box: { display: 'none' } },
];

/** the fly's layer gone while the profiler runs (it draws the scene alone) */
const HIDDEN_PROFILING: Rule = { at: 'body.profiling *', box: { display: 'none' } };

const TAB_SHEET: Sheet = [
  ...CONTROLS,
  {
    at: '#dev-tab',
    hits: true,
    box: () => ({ position: 'absolute', inset: TOUCH() ? ['auto', 'auto', 12, 0] : [windowTall() / 2, 'auto', 'auto', 0],
      margin: TOUCH() ? 0 : [-24, 0, 0, 0], width: 22, padding: [10, 6], border: [1, 1, 1, 0],
      alignItems: 'center', justify: 'center' }),
    look: { fill: `rgba(${PANEL_RGB},.92)`, border: alpha(FRAME, 0.6), radius: [0, 4, 4, 0], opacity: 0.7 },
    // (its word down the tab a letter a line, as `writing-mode: vertical-rl` stands it)
    says: 'D E V',
    text: { face: 'display', weight: 700, size: 11, line: 1.15, color: ACCENT, align: 'center' },
    hover: { look: { opacity: 1 } },
  },
  { at: 'body.profiling #dev-tab', box: { display: 'none' } },
  // (a harness's pictures of the game as players see it: the lab's `readme`)
  { at: '#dev-tab.hidden', box: { display: 'none' } },
];

const FLY_SHEET: Sheet = [
  ...CONTROLS,
  // (a column whose foot holds the hint, centred: `left: 50%; translate: -50% 0`)
  { at: '#dev-fly', flex: true, box: { display: 'none', position: 'absolute', inset: 0, direction: 'column',
    justify: 'end', alignItems: 'center' } },
  { at: 'body.dev-flying #dev-fly', box: { display: 'flex' } },
  {
    at: '#dev-fly .df-hint',
    box: () => ({ maxWidth: windowWide() * 0.94, padding: [4, 10], margin: [0, 0, 8, 0] }),
    look: { fill: 'rgba(0,0,0,.45)', radius: 4 },
    text: { face: 'body', size: 12, color: INK, align: 'center' },
  },
  { at: '#dev-fly .df-hint b', text: { color: HIGHLIGHT } },
  { at: '#dev-fly .df-pad', box: { display: 'none' } },
  { at: '#dev-fly.touch .df-hint', box: { display: 'none' } },
  { at: '#dev-fly.touch .df-pad', flex: true, box: { display: 'flex', position: 'absolute', inset: ['auto', 12, 12, 12],
    direction: 'row', justify: 'between', alignItems: 'end' } },
  { at: '#dev-fly .df-move', flex: true, box: () => ({ direction: 'row', wrap: true, gap: 6,
    width: finger(FLY_BUTTON.width) * 3 + 12 }) },
  { at: '#dev-fly .df-acts', flex: true, box: { direction: 'column', gap: 6 } },
  {
    at: '#dev-fly button',
    hits: true,
    box: () => ({ minWidth: finger(FLY_BUTTON.width), minHeight: finger(FLY_BUTTON.height), border: 1,
      alignItems: 'center', justify: 'center' }),
    look: { fill: `rgba(${PANEL_RGB},.7)`, border: alpha(FRAME, 0.6), radius: 6 },
    text: { face: 'body', weight: 700, size: 14, color: INK, whole: true },
  },
  { at: '#dev-fly button.on', look: { border: HIGHLIGHT }, text: { color: HIGHLIGHT } },
  HIDDEN_PROFILING,
];

const ASK_SHEET: Sheet = [
  ...CONTROLS,
  { at: '#dev-agent-ask', flex: true, hits: true, box: { position: 'absolute', inset: 0, alignItems: 'center',
    justify: 'center' }, look: { fill: 'rgba(0,0,0,.55)' }, text: { face: 'body', size: 15, color: INK } },
  { at: '.da-box', flex: true, box: () => ({ direction: 'column', width: Math.min(440, windowWide() - 24),
    maxHeight: windowTall() - 24, padding: [14, 16], border: 1 }), scrolls: 'bar',
  look: { fill: `rgba(${PANEL_RGB},.92)`, border: HIGHLIGHT, radius: 6 } },
  { at: '.da-box b', text: { face: 'display', weight: 700, size: 15, spacing: 2, upper: true, color: ACCENT } },
  { at: '.da-box p', box: { margin: [8, 0, 0, 0] }, text: { line: 1.35 } },
  { at: '.da-cloud', text: { color: HIGHLIGHT } },
  { at: '.da-cloud:empty', box: { display: 'none' } },
  { at: '.da-acts', flex: true, box: { direction: 'row', gap: 8, justify: 'end', margin: [12, 0, 0, 0] } },
  ...agentButtons('#dev-agent-ask'),
];

const BADGE_SHEET: Sheet = [
  ...CONTROLS,
  { at: '#dev-agent-badge', flex: true, hits: true,
    // (centred at the top by its room, a column: `left: 50%; translate: -50% 0`)
    box: { margin: [6, 0, 0, 0], direction: 'row', alignItems: 'center', gap: 8, padding: [4, 6, 4, 10], border: 1 },
    look: { fill: `rgba(${PANEL_RGB},.92)`, border: HIGHLIGHT, radius: 16 },
    text: { face: 'body', weight: 700, size: 13, color: HIGHLIGHT, whole: true } },
  { at: '#dev-agent-badge > span', before: { says: '●  ' } },
  ...agentButtons('#dev-agent-badge'),
];

/** The question's and the badge's buttons (`:is(#dev-agent-ask, #dev-agent-badge) button`). */
function agentButtons(at: string): Rule[] {
  return [
    { at: `${at} button`, hits: true, box: () => ({ padding: [3, 10], border: 1, minHeight: TOUCH() ? finger(28) : 0 }),
      look: WELL_LOOK, text: { color: INK, whole: true }, hover: { look: { border: HIGHLIGHT } } },
    { at: `${at} button.on`, look: { fill: HIGHLIGHT, border: HIGHLIGHT }, text: { color: `rgb(${PANEL_RGB})` } },
  ];
}

/** the most canvas pixels the strokes' picture is painted across and down, a few under the atlas's tallest slot
 *  and its side: painted at the window's whole size, in full screen it passed the tallest slot, which is never
 *  drawn, and the strokes went as the window went full screen (from play: "disappears after going full screen") */
const DRAW_MOST = 8;

/** whether the strokes are painted within the atlas (`lab invite`'s canary paints them at the window's whole
 *  size, as before: in full screen they go) */
export const DRAW_FIT = { fitted: true };

/** How much of the window's size `w` by `h` (px) the strokes are painted at: all of it, or as much as keeps the
 *  picture inside the atlas's tallest slot and its side. */
function drawnShare(w: number, h: number): number {
  if (!DRAW_FIT.fitted) return 1;
  const ratio = G.renderer.getPixelRatio() * (uiScales.ui || 1);
  const across = (atlasSide() - DRAW_MOST) / (w * ratio);
  const down = (TALLEST_SLOT - DRAW_MOST) / (h * ratio);
  return Math.min(1, across, down);
}

/** The owner's strokes for the agent (`agentDraw.ts`), over the whole window: the canvas lies laid out on the page
 *  painting nothing, taking the pointer while drawing is on, and its `data-drawn` counts up as a stroke changes.
 *  Painted no larger than the atlas holds and drawn stretched over the window (`drawnShare`). */
const DRAW_SHEET: Sheet = [
  { at: '#dev-agent-draw', box: { display: 'none' } },
  {
    at: '#dev-agent-draw:not(.hidden)',
    box: { display: 'flex', position: 'absolute', inset: 0 },
    paint: (element, w, h) => {
      const share = drawnShare(w, h);
      return {
        key: `${(element as HTMLElement).dataset.drawn ?? 0} ${w}x${h} ${share.toFixed(3)}`,
        size: [w * share, h * share],
        paint: (c) => {
          c.scale(share, share);
          // (its lines' widths are css px: a px of the lobby's scale is `uiScales.ui` of them)
          paintStrokes(c, w, h, 1 / (uiScales.ui || 1));
        },
      };
    },
  },
];

/** `id`'s element drawn by `sheet` on layer `z`, kept out of sight on the page (`mirror`) or laid out there painting
 *  nothing (`ghost`). */
function drawn(id: string, sheet: Sheet, z: number, way: 'kit-mirror' | 'kit-ghost', room: PanelStyle = WHOLE): Panel {
  const page = document.getElementById(id);
  if (!page) throw new Error(`dev: no #${id} to draw`);
  page.classList.add(way);
  // (a ghost lies over the engine's canvas, so over every screen the kit draws: a press where one of theirs is drawn
  // is theirs, as the panel over the fly's layer took its clicks on the page; anywhere else it's the ghost's own)
  if (way === 'kit-ghost') seeThrough(page);
  const panel = new Panel(layer(z), room, {}, 'ui');
  new SheetTree(page, sheet, 'ui', panel);
  return panel;
}

/** the room the owner's strokes are drawn in, once drawn */
let drawRoom: Panel | null = null;

/** The owner's strokes drawn on the screen, or left out of the frames till they're shown again: the agent's
 *  picture of his view paints them itself (or not, asked for plain), and the frame it's taken from has them
 *  drawn by the kit since they're painted within the atlas. */
export function drawingShown(shown: boolean): void {
  drawRoom?.show(shown);
}

/** a room over the whole window, and one that centres what's in it at its top */
const WHOLE: PanelStyle = { position: 'absolute', inset: 0 };
const TOP_MIDDLE: PanelStyle = { position: 'absolute', inset: 0, direction: 'column', alignItems: 'center',
  justify: 'start' };

/** The developer mode's pieces drawn by the engine from now on (the panel, its tab, the fly's layer, the agent's
 *  question and badge: each made already). */
export function drawDev(): void {
  drawn('dev-panel', PANEL_SHEET, PANEL_LAYER, 'kit-mirror');
  drawn('dev-tab', TAB_SHEET, PANEL_LAYER, 'kit-mirror');
  drawn('dev-fly', FLY_SHEET, FLY_LAYER, 'kit-ghost');
  drawn('dev-agent-ask', ASK_SHEET, ASK_LAYER, 'kit-mirror');
  drawn('dev-agent-badge', BADGE_SHEET, BADGE_LAYER, 'kit-mirror', TOP_MIDDLE);
  drawRoom = drawn('dev-agent-draw', DRAW_SHEET, DRAW_LAYER, 'kit-ghost');
}
