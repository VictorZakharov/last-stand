// The village's minimap close up (`villageMinimap.ts`): what's drawn on its plan once it's drawn finer than about a
// metre in a few pixels, zoomed in round the hero (`minimapZoom.ts`; from the owner, of the closest zoom's flat
// paving and grass: "we def need more detail here"): the paving laid in stones, the meadow mottled with tufts, the
// wood darker, the roofs in courses of tiles, the fountain's rim in blocks round its rippled water. Each is a small
// tile painted once and filled as a pattern at the plan's scale, so a plan drawn again costs a fill each.
import { keptByMaker } from '../core/canvasMaker';
import { canvasOf, readCtx2d } from '../core/textures';
import { mulberry } from '../util';

/** the plan's pixels a metre from which its detail is drawn: under it a stone is a pixel or two, and reads as noise */
export const DETAIL_FROM = 6;

/** the paving's stones: a row's height (m), how many rows a tile holds, a row's px, their widths in rows (the least
 *  and the most), their tones about the paving's ink, the joints */
const STONES = {
  size: 0.6, across: 8, px: 16, least: 0.8, most: 1.9, ink: [198, 176, 128], spread: 16,
  joint: 'rgba(92,74,46,.85)',
};
/** the meadow's and the wood's ground: a tile's size (m), its pixels, its tones and the tufts' strokes */
const GRASS = {
  size: 7, px: 192, base: '#3f5530', tones: ['#4a6338', '#37492a', '#55703f', '#33452a'], tuft: '#2c3b22',
};
const WOOD = { size: 7, px: 192, base: '#22301b', tones: ['#283a20', '#1c2816', '#2e4024'], tuft: '#16200f' };
/** a roof's courses of tiles: how far apart (m) and their line */
const COURSES = { apart: 0.42, line: 'rgba(20,12,6,.32)' };
/** the fountain's rim: its blocks' length round it (m) and their joints, the water's ripples */
const RIM = { block: 1.1, joint: 'rgba(30,26,22,.45)', ripple: 'rgba(230,244,255,.22)', basin: '#8d8a82' };

/** The tiles, painted as first asked for. */
interface Tiles { stones?: HTMLCanvasElement; grass?: HTMLCanvasElement; wood?: HTMLCanvasElement }
const tilesHere = keptByMaker((): Tiles => ({}));

/** A row's stones' widths (px), `side` px in all: each between the least and the most, the last made up to fit. */
function rowWidths(rng: () => number, side: number): number[] {
  const { px, least, most } = STONES;
  const widths: number[] = [];
  let left = side;
  while (left > most * px) {
    const width = Math.round(px * (least + rng() * (most - least)));
    widths.push(width);
    left -= width;
  }
  if (left < least * px && widths.length) widths[widths.length - 1] += left;
  else widths.push(left);
  return widths;
}

/** The paving's tile: rows of flagstones of many widths, each its own tone, each row begun somewhere else along,
 *  soft joints between. */
function stonesTile(): HTMLCanvasElement {
  const { across, px, ink, spread } = STONES;
  const side = across * px;
  const c = readCtx2d(canvasOf(side));
  const rng = mulberry(4401);
  c.fillStyle = STONES.joint;
  c.fillRect(0, 0, side, side);
  for (let row = 0; row < across; row++) {
    let x = Math.floor(rng() * px * 1.5);
    for (const width of rowWidths(rng, side)) {
      const shade = (rng() - 0.5) * spread;
      const [r, g, b] = ink.map((v) => Math.round(v + shade + (rng() - 0.5) * 6));
      c.fillStyle = `rgb(${r},${g},${b})`;
      // (each stone again a tile along, so a row begun along it meets itself)
      for (const along of [x - side, x]) {
        c.beginPath();
        c.roundRect(along + 0.8, row * px + 0.8, width - 1.6, px - 1.6, 4);
        c.fill();
      }
      x += width;
    }
  }
  return c.canvas;
}

/** A ground's tile: its base, soft blots of its tones, and short dark tufts, seeded by `seed`. */
function groundTile(look: typeof GRASS | typeof WOOD, seed: number): HTMLCanvasElement {
  const side = look.px;
  const c = readCtx2d(canvasOf(side));
  const rng = mulberry(seed);
  c.fillStyle = look.base;
  c.fillRect(0, 0, side, side);
  for (let i = 0; i < 260; i++) {
    const x = rng() * side;
    const y = rng() * side;
    const r = 2 + rng() * 6;
    c.globalAlpha = 0.2 + rng() * 0.25;
    c.fillStyle = look.tones[Math.floor(rng() * look.tones.length)];
    // (each blot repeated round the tile's edges only where it intersects the tile, so the tile meets itself)
    for (const [dx, dy] of [[0, 0], [side, 0], [0, side], [side, side], [-side, 0], [0, -side], [-side, -side]]) {
      const cx = x + dx, cy = y + dy;
      if (cx + r < 0 || cx - r > side || cy + r < 0 || cy - r > side) continue;
      c.beginPath();
      c.arc(cx, cy, r, 0, Math.PI * 2);
      c.fill();
    }
  }
  c.globalAlpha = 0.4;
  c.strokeStyle = look.tuft;
  c.lineWidth = 1.2;
  c.lineCap = 'round';
  for (let i = 0; i < 280; i++) {
    const x = 2 + rng() * (side - 4);
    const y = 2 + rng() * (side - 4);
    const turn = rng() * Math.PI;
    c.beginPath();
    c.moveTo(x - Math.cos(turn) * 2, y - Math.sin(turn) * 2);
    c.lineTo(x + Math.cos(turn) * 2, y + Math.sin(turn) * 2);
    c.stroke();
  }
  c.globalAlpha = 1;
  return c.canvas;
}

/** `tile` as a pattern `metres` across on `c`, whose units are `s` a metre. */
function patternOf(c: CanvasRenderingContext2D, tile: HTMLCanvasElement, metres: number, s: number): CanvasPattern {
  const pattern = c.createPattern(tile, 'repeat')!;
  const k = (metres * s) / tile.width;
  pattern.setTransform(new DOMMatrix([k, 0, 0, k, 0, 0]));
  return pattern;
}

/** how large a stone is drawn (its pixels) where its pattern starts to show, and where it shows whole: drawn small,
 *  a view of the square at 32 m read as a brick wall */
const STONES_SHOWN = { from: 6, whole: 20, least: 0.3 };

/** The paving drawn on `layer` (its shapes in one colour) laid in stones where they lie, `s` a metre, the stones
 *  fainter the smaller they're drawn. */
export function paveInStones(layer: CanvasRenderingContext2D, s: number, reach: number): void {
  const tiles = tilesHere();
  tiles.stones ??= stonesTile();
  const turned = layer.getTransform();
  const drawn = STONES.size * s * Math.hypot(turned.a, turned.b);
  const shown = (drawn - STONES_SHOWN.from) / (STONES_SHOWN.whole - STONES_SHOWN.from);
  layer.save();
  layer.globalAlpha = Math.min(1, Math.max(STONES_SHOWN.least, shown));
  layer.globalCompositeOperation = 'source-atop';
  layer.fillStyle = patternOf(layer, tiles.stones, STONES.size * STONES.across, s);
  layer.fillRect(-reach * s, -reach * s, reach * 2 * s, reach * 2 * s);
  layer.restore();
}

/** Pre-build the cached minimap ground & stone pattern tiles in yielded steps before painting the village map. */
export function* warmMinimapTilesSteps(): Generator<void, void, undefined> {
  const tiles = tilesHere();
  if (!tiles.wood) { tiles.wood = groundTile(WOOD, 2207); yield; }
  if (!tiles.grass) { tiles.grass = groundTile(GRASS, 3319); yield; }
  if (!tiles.stones) { tiles.stones = stonesTile(); yield; }
}

/** The ground: the wood mottled over everything `reach` m round the middle, then the meadow inside `inside` (a path
 *  already traced on `c`), `s` a metre. */
export function mottleGround(c: CanvasRenderingContext2D, s: number, reach: number, inside: () => void): void {
  const tiles = tilesHere();
  tiles.wood ??= groundTile(WOOD, 2207);
  tiles.grass ??= groundTile(GRASS, 3319);
  c.save();
  c.fillStyle = patternOf(c, tiles.wood, WOOD.size, s);
  c.fillRect(-reach * s, -reach * s, reach * 2 * s, reach * 2 * s);
  inside();
  c.fillStyle = patternOf(c, tiles.grass, GRASS.size, s);
  c.fill();
  c.restore();
}

/** A roof's courses of tiles across its box (half sides `hx` and `hz` m, its units `s` a metre, turned already),
 *  running along its ridge. */
export function roofCourses(c: CanvasRenderingContext2D, s: number, hx: number, hz: number): void {
  const alongX = hx >= hz;
  const half = alongX ? hz : hx;
  const reach = alongX ? hx : hz;
  c.strokeStyle = COURSES.line;
  c.lineWidth = Math.max(0.6, 0.05 * s);
  c.beginPath();
  for (let o = COURSES.apart; o < half; o += COURSES.apart) {
    for (const side of [-o, o]) {
      if (alongX) {
        c.moveTo(-reach * s, side * s);
        c.lineTo(reach * s, side * s);
      } else {
        c.moveTo(side * s, -reach * s);
        c.lineTo(side * s, reach * s);
      }
    }
  }
  c.stroke();
}

/** the water's radius as drawn (its pixels) under which the fountain has no detail: at the whole village's view its
 *  joints drew it as a cog */
const FOUNTAIN_SHOWN = 24;

/** The fountain's stonework at the origin, its water `r` m across its radius, `s` a metre: the rim's blocks' joints, a
 *  ripple or two on the water, the basin in its middle; none where it's drawn small. */
export function fountainDetail(c: CanvasRenderingContext2D, s: number, r: number, rimWidth: number): void {
  const turned = c.getTransform();
  if (r * s * Math.hypot(turned.a, turned.b) < FOUNTAIN_SHOWN) return;
  const rimR = r * s + rimWidth / 2;
  const blocks = Math.max(8, Math.round((Math.PI * 2 * (r + rimWidth / (2 * s))) / RIM.block));
  c.strokeStyle = RIM.joint;
  c.lineWidth = Math.max(0.5, 0.06 * s);
  c.beginPath();
  for (let i = 0; i < blocks; i++) {
    const turn = (i / blocks) * Math.PI * 2;
    c.moveTo(Math.cos(turn) * (rimR - rimWidth / 2), Math.sin(turn) * (rimR - rimWidth / 2));
    c.lineTo(Math.cos(turn) * (rimR + rimWidth / 2), Math.sin(turn) * (rimR + rimWidth / 2));
  }
  c.stroke();
  c.strokeStyle = RIM.ripple;
  c.lineWidth = Math.max(0.5, 0.07 * s);
  for (const share of [0.55, 0.8]) {
    c.beginPath();
    c.arc(0, 0, r * s * share, 0, Math.PI * 2);
    c.stroke();
  }
  c.fillStyle = RIM.basin;
  c.beginPath();
  c.arc(0, 0, r * s * 0.28, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = RIM.joint;
  c.stroke();
}
