// The party's scores drawn by the engine (ui/kit's sheet; #973, #1295), rule for rule from `_scoreboard.scss`: the
// board over the screen's middle while Tab is held (pinned by its button on touch), a row a player, each player's
// round trips graphed beside its ping. The page's `#scoreboard` is `scoreboard.ts`'s markup, written there as before
// and kept out of sight; it was the last panel the page painted itself. The graph is painted with the canvas from
// the row's own numbers (`data-pings`), never an SVG: its points change each second a row, and a picture of the
// page's SVG loads on the browser's time. Sizes are px of the HUD's scale.
import { Panel, layer } from './kit/panel';
import { SheetTree, type Painted, type Sheet } from './kit/sheet';
import { mediaQuery } from './controlsSheet';
import { DANGER, FRAME, HIGHLIGHT, INK, INK_DIM, alpha } from './kit/theme';
import { binding } from './coopArt';
import { flanked } from './dialogArt';
import { uiScales } from './scale';

/** the board's layer (`z-index: 12` among the page's: over the HUD, under the lobby's panels) */
const BOARD_LAYER = 12;
/** the board's most width, and the shares of the window it's held to across and down */
const BOARD_WIDTH = 860;
const WINDOW_ACROSS = 0.96;
const WINDOW_DOWN = 0.92;
/** a number's column, the latest round trip's least width, and the graph's size, and on a short or narrow screen */
const NUMBER_WIDTH = 76;
const LATEST_WIDTH = 54;
export const GRAPH: [number, number] = [96, 26];
const GRAPH_NARROW: [number, number] = [64, 26];
/** a cell's padding either side, and the room between the latest round trip and its graph */
const CELL_PAD = 8;
const GRAPH_GAP = 8;
/** the seconds a graph spans, the least round trip at its top (ms), and the round trip its dashed line marks */
export const GRAPH_SPAN = 60;
const GRAPH_TOP = 300;
/** round trips under these are good and fair, ms (over: poor) */
export const GOOD_PING = 120;
export const FAIR_PING = 250;
/** `$ally-text`: a partner's name */
const ALLY_TEXT = '#9ccfff';
/** a round trip's colour by how good it is (`.q-good`, `.q-fair`, `.q-poor`, `.q-none`) */
const QUALITY: Record<string, string> = { good: '#7fe08a', fair: '#f0c860', poor: DANGER, none: INK_DIM };

/** CSS's `(max-height: 520px), (max-width: 760px)`: a phone held sideways or a narrow window, where the lesser
 *  columns give way */
const NARROW = mediaQuery('(max-height: 520px), (max-width: 760px)');

/** How good a round trip is, by its name: `good`, `fair`, `poor`, or `none` before the first. */
export function quality(ms: number | null): string {
  if (ms === null) return 'none';
  if (ms < GOOD_PING) return 'good';
  return ms < FAIR_PING ? 'fair' : 'poor';
}

/** The graph's size now. */
const graphSize = (): [number, number] => (NARROW() ? GRAPH_NARROW : GRAPH);

/** The ping's column's width now: the latest round trip, its graph and the cell's padding. */
const pingWidth = (): number => LATEST_WIDTH + GRAPH_GAP + graphSize()[0] + CELL_PAD * 2;

/** An element's quality's colour (its `q-` class). */
function qualityColour(element: Element): string {
  const named = [...element.classList].find((name) => name.startsWith('q-'));
  return QUALITY[named?.slice(2) ?? 'none'] ?? INK_DIM;
}

/** Where a round trip of `ms` stands down a graph `h` tall whose top is `top` ms. */
const down = (ms: number, top: number, h: number): number => h - 1 - (ms / top) * (h - 3);

/**
 * A row's last minute of round trips as a line, the latest at the right, filled faintly under it, with a dashed line
 * at the round trip where fair ends. Its numbers are the element's `data-pings` (ms, oldest first); fewer than two
 * draw nothing.
 */
function graph(element: Element, w: number, h: number): Painted | null {
  const told = (element as HTMLElement).dataset.pings ?? '';
  const pings = told ? told.split(',').map(Number) : [];
  if (pings.length < 2) return null;
  const colour = qualityColour(element);
  return {
    key: `scores graph ${colour} ${w}x${h} ${told}`,
    paint: (c) => {
      const top = Math.max(GRAPH_TOP, ...pings);
      const step = w / (GRAPH_SPAN - 1);
      const start = w - (pings.length - 1) * step;
      const fair = down(FAIR_PING, top, h);
      c.strokeStyle = alpha(DANGER, 0.35);
      c.lineWidth = 1;
      c.setLineDash([3, 3]);
      c.beginPath();
      c.moveTo(0, fair);
      c.lineTo(w, fair);
      c.stroke();
      c.setLineDash([]);
      c.beginPath();
      pings.forEach((ms, at) => c.lineTo(start + at * step, down(ms, top, h)));
      c.strokeStyle = colour;
      c.lineWidth = 1.5;
      c.stroke();
      c.lineTo(w, h);
      c.lineTo(start, h);
      c.closePath();
      c.globalAlpha = 0.18;
      c.fillStyle = colour;
      c.fill();
      c.globalAlpha = 1;
    },
  };
}

/** The board's width now: its most, held to the window's share. */
const boardWidth = (): number => Math.min(BOARD_WIDTH, (innerWidth * WINDOW_ACROSS) / uiScales.hud);

const SCORES: Sheet = [
  { ...binding, at: '#scoreboard', flex: true,
    box: () => ({ direction: 'column', width: boardWidth(), maxHeight: (innerHeight * WINDOW_DOWN) / uiScales.hud,
      padding: [12, 16, 10, 16], border: 1 }),
    look: { ...binding.look, shadow: { blur: 30, y: 8, color: 'rgba(0,0,0,.7)' } },
    text: { face: 'body', size: 16, color: INK } },
  { at: '.sb-head', box: { margin: [0, 0, 8, 0] }, paint: flanked(165),
    text: { face: 'display', size: 20, weight: 700, spacing: 1, color: '#ffe5ac', align: 'center' } },
  // Clip the rows inside the binding on short screens.
  { at: '.sb-table', flex: true, box: { direction: 'column', overflow: 'hidden', shrink: 1, minHeight: 0 } },
  { at: '.sb-row', flex: true, box: { direction: 'row', alignItems: 'stretch', border: [0, 0, 1, 0] },
    look: { border: alpha(FRAME, 0.18) } },
  { at: '.sb-row.sb-titles', look: { border: alpha(FRAME, 0.75) } },
  { at: '.sb-row:nth-child(even)', look: { fill: '#00000040' } },
  { at: '.sb-row.me', look: { fill: ['#72411366', '#45250b55'], border: '#a07239' } },
  { at: '.sb-row:is(.st-fallen, .st-in, .st-banked)', look: { opacity: 0.6 } },
  // (a cell: its value and what's said under it, at its right edge and half way down the row)
  { at: '.sb-cell', flex: true, box: { direction: 'column', alignItems: 'end', justify: 'center',
    padding: [7, CELL_PAD], width: NUMBER_WIDTH, shrink: 0 }, text: { whole: true } },
  { at: '.sb-titles .sb-cell', box: { padding: [0, CELL_PAD, 6, CELL_PAD] },
    text: { size: 12, weight: 600, spacing: 0.6, upper: true, color: '#d9ba89' } },
  { at: '.sb-cell.sb-who', box: { alignItems: 'start', width: 'auto', grow: 1, shrink: 1, basis: 0, minWidth: 0 } },
  { at: '.sb-cell.sb-ping', box: () => ({ alignItems: 'start', width: pingWidth() }) },
  { at: '.sb-cell.sb-minor', when: NARROW, box: { display: 'none' } },
  { at: '.sb-name', text: { face: 'display', size: 16, weight: 600, color: ALLY_TEXT } },
  { at: '.sb-row.me .sb-name', text: { color: HIGHLIGHT } },
  { at: '.sb-sub', text: { size: 11, color: '#c5b69d' } },
  { at: '.sb-row.st-down .sb-who .sb-sub', text: { color: DANGER } },
  { at: '.sb-rtt', flex: true, box: { direction: 'row', alignItems: 'center', gap: GRAPH_GAP } },
  { at: '.sb-ms', box: { minWidth: LATEST_WIDTH }, text: (element) => ({ color: qualityColour(element) }) },
  { at: '.sb-graph', box: () => ({ width: graphSize()[0], height: graphSize()[1], shrink: 0 }),
    look: { fill: 'rgba(0,0,0,.35)', radius: 3 }, paint: graph },
  { at: '.sb-foot', box: { margin: [8, 0, 0, 0] }, text: { size: 12, color: INK_DIM, align: 'center' } },
  { at: '.sb-foot', when: NARROW, box: { display: 'none' } },
];

/** the board's room: the whole window, the board in its middle */
const MIDDLE = {
  position: 'absolute', inset: 0, direction: 'column', alignItems: 'center', justify: 'center',
} as const;

let drawn = false;

/** The board drawn by the engine from now on, the page's own out of sight. */
export function drawScores(page: HTMLElement): void {
  if (drawn) return;
  drawn = true;
  page.classList.toggle('kit-mirror', true);
  const room = new Panel(layer(BOARD_LAYER), MIDDLE, {}, 'hud');
  new SheetTree(page, SCORES, 'hud', room);
}
