// What the castle's maps are drawn with: its stones, slates and grounds as its places wear them, and the few ways a thing is
// laid on one (a frame of its own, a shape through points, stones laid in rows, a cone or a slope of slates). In metres,
// `metre` px each, lit from the top left as every minimap's props are (ui/minimapPropKit.ts).
import type { Frame, Spot } from '../../../data/castlePlan';
import { canvasOf, readCtx2d } from '../../../core/textures';
import { light, lightFor, tone } from '../../../ui/minimapPropKit';
import { mulberry, TAU } from '../../../util';

export type Ctx = CanvasRenderingContext2D;
export type Metre = number;

export const INK = {
  // --- stone ---
  walk: '#a89d88', cream: '#d8cdb3', stone: '#8d8474', paleFlag: '#bdb29b', joint: 'rgba(62,54,42,.55)', edge: 'rgba(18,14,10,.88)',
  slate: '#5d7596', slateDark: '#465a78', coneSlate: '#5a6878', thatch: '#c19a4c',
  // --- ground ---
  earth: '#6d5a3f', courtEarth: '#786446', grass: '#56743a', cobble: '#b69a63', kerb: '#d5c59e', sand: '#cdb07a', rail: '#6b4a2b',
  lawn: '#4d7736', hedge: '#2c4a25', gravel: '#c3ad7c',
  wild: '#46573a', road: '#8b7752',
  // --- wood, cloth, water, iron ---
  oak: '#8a6238', oakDark: '#5b3f25', water: '#6ea3b8', iron: '#33322f', red: '#a83a32', blue: '#3f649c', linen: '#e2d8c2',
  portal: '#7fb4ff', lampGlass: '#f2d48c',
} as const;

/** `draw` in `frame`'s own metres: x to its left, z out of it. */
export function inPlace(c: Ctx, { x, z, turn }: Frame, draw: () => void): void {
  c.save();
  c.translate(x, z);
  c.rotate(-turn);
  lightFor(-turn);
  draw();
  lightFor(0);
  c.restore();
}

/** A shape through `spots`, closed. */
export function through(...lines: readonly (readonly Spot[])[]): Path2D {
  const path = new Path2D();
  for (const line of lines) {
    line.forEach(([x, z], k) => (k ? path.lineTo(x, z) : path.moveTo(x, z)));
    path.closePath();
  }
  return path;
}
/** A box from its least corner to its greatest. */
export function boxed(x0: number, z0: number, x1: number, z1: number, corner = 0): Path2D {
  const path = new Path2D();
  if (corner) path.roundRect(x0, z0, x1 - x0, z1 - z0, corner);
  else path.rect(x0, z0, x1 - x0, z1 - z0);
  return path;
}
export function circle(r: number, x = 0, z = 0): Path2D {
  const path = new Path2D();
  path.arc(x, z, r, 0, TAU);
  return path;
}

/** a low thing's shadow in layers from its soft edge in: how wide each is stroked (a share of its softness), and how dark. Where its
 *  edge is more px than they hide it's laid as a tall one's: two rings stood round every lamp and turret brought closer */
const LOW = { dark: 0.28, layers: [[1.7, 0.09], [0.8, 0.13]], px: 10 } as const;
/** a tall one's, from this height (m): how dark, how far its edge reaches out (a share of its softness), and its layers, each so
 *  many px wide between the least and the most of them: brought closer, the keep's was bands across the court */
const TALL = { from: 4, dark: 0.36, out: 0.85, layers: { least: 8, most: 18, wide: 2 } };
/** What a canvas that keeps shapes can fill besides: a shape whose edge is whole `inner` inside it and gone `outer` outside. */
interface SoftFills { softFill(path: Path2D, inner: number, outer: number): void }
/** The shadow of `shape` standing `high` m, down to the right on the picture however the frame is turned: laid in layers, as
 *  a canvas's own blurred one took the ward 1.1 s to paint, and the keep's roof 0.4 of it in one step. */
function shaded(c: Ctx, metre: Metre, shape: Path2D, high: number): void {
  const { softFill } = c as Partial<SoftFills>;
  const { a, b, c: d, d: e, e: left, f: top } = c.getTransform();
  const [soft, off] = [Math.min(1.4, 0.18 + high * 0.12), metre * Math.min(1.1, high * 0.13)];
  c.save();
  c.setTransform(a, b, d, e, left + off, top + off);
  c.lineJoin = 'round';
  // (kept as shapes, its edge is soft at any size, and one shape)
  if (softFill) {
    c.fillStyle = `rgba(0,0,0,${high < TALL.from ? LOW.dark : TALL.dark})`;
    softFill.call(c, shape, 0, soft * TALL.out);
  } else if (high < TALL.from && soft * TALL.out * metre < LOW.px) {
    for (const [share, dark] of LOW.layers) {
      c.lineWidth = soft * share;
      c.strokeStyle = `rgba(0,0,0,${dark})`;
      c.stroke(shape);
    }
    c.fillStyle = `rgba(0,0,0,${LOW.dark})`;
    c.fill(shape);
  } else {
    const all = boxed(-500, -500, 500, 500), outside = new Path2D(all);
    outside.addPath(shape);
    // (cut by the clip its edge's layers are cut by, turned about: a clip goes by whole pixels, and beside it the soft edge of a
    //  plain fill left a bright line a pixel wide along every tall thing's shadow)
    c.save();
    c.clip(shape);
    c.fillStyle = `rgba(0,0,0,${TALL.dark})`;
    c.fill(all);
    c.restore();
    // (its edge's layers outside it alone, or they'd darken a rim of it past the rest. A clip masks the whole picture, a ms or
    //  more each: every low thing's too took a step of the ward from 4 ms to 13)
    c.clip(outside, 'evenodd');
    const { least, most, wide } = TALL.layers;
    const layers = Math.min(most, Math.max(least, Math.round((soft * TALL.out * metre) / wide)));
    c.strokeStyle = `rgba(0,0,0,${1 - (1 - TALL.dark) ** (1 / layers)})`;
    for (let nth = 1; nth <= layers; nth++) {
      c.lineWidth = (soft * TALL.out * 2 * nth) / layers;
      c.stroke(shape);
    }
  }
  c.restore();
}

/** `shape` standing `high` m over what's under it: its shadow down to the right, its face, its dark edge. */
export function standing(c: Ctx, metre: Metre, shape: Path2D, fill: string | CanvasGradient | CanvasPattern, high: number, edge = 0.07): void {
  shaded(c, metre, shape, high);
  c.fillStyle = fill;
  c.fill(shape);
  outlined(c, metre, shape, edge);
}
export function outlined(c: Ctx, metre: Metre, shape: Path2D, wide = 0.07, ink: string = INK.edge): void {
  c.lineWidth = Math.max(0.8 / metre, wide);
  c.strokeStyle = ink;
  c.stroke(shape);
}
/** A line through `spots`, open. */
export function lined(c: Ctx, spots: readonly Spot[], wide: number, ink: string): void {
  c.beginPath();
  spots.forEach(([x, z], k) => (k ? c.lineTo(x, z) : c.moveTo(x, z)));
  c.lineWidth = wide;
  c.strokeStyle = ink;
  c.stroke();
}

/** Stones in rows `size` m deep, each a tone of its own about `hex`, as a fill. */
export function stonesOf(c: Ctx, metre: Metre, hex: string, size: number, { spread = 0.13, seed = 7, joint = INK.joint as string, long = [0.9, 2] as readonly [number, number] } = {}): CanvasPattern {
  const [rows, row] = [8, Math.max(3, Math.round(size * metre))];
  const side = rows * row, rng = mulberry(seed);
  const tile = readCtx2d(canvasOf(side));
  tile.fillStyle = tone(hex, 0.98);
  tile.fillRect(0, 0, side, side);
  const gap = Math.max(0.5, row * 0.05);
  for (let k = 0; k < rows; k++) {
    let [x, left] = [Math.floor(rng() * row), side];
    while (left > 0) {
      let wide = Math.round(row * (long[0] + rng() * (long[1] - long[0])));
      if (left - wide < row * long[0]) wide = left;
      tile.fillStyle = tone(hex, 1 + (rng() - 0.5) * 2 * spread);
      for (const at of [x - side, x]) tile.fillRect(at, k * row, wide, row);
      tile.fillStyle = joint;
      for (const at of [x - side, x]) tile.fillRect(at, k * row, gap, row);
      x = (x + wide) % side;
      left -= wide;
    }
    tile.fillStyle = joint;
    tile.fillRect(0, k * row, side, gap);
  }
  return tiled(c, tile.canvas, metre);
}
/** A tile painted `metre` px a metre as a fill in metres. */
export function tiled(c: Ctx, tile: HTMLCanvasElement, metre: Metre): CanvasPattern {
  const pattern = c.createPattern(tile, 'repeat')!;
  pattern.setTransform(new DOMMatrix([1 / metre, 0, 0, 1 / metre, 0, 0]));
  return pattern;
}

/** Battlements along the line from (x0, z0) to (x1, z1): cream blocks with gaps between them. */
export function battlements(c: Ctx, metre: Metre, [x0, z0]: Spot, [x1, z1]: Spot, deep = 0.5): void {
  const long = Math.hypot(x1 - x0, z1 - z0), count = Math.max(1, Math.round(long / 1.5)), each = long / count;
  c.save();
  c.translate(x0, z0);
  c.rotate(Math.atan2(z1 - z0, x1 - x0));
  c.fillStyle = tone(INK.stone, 0.95);
  c.fillRect(0, -deep / 2, long, deep);
  const blocks = new Path2D();
  for (let k = 0; k < count; k++) blocks.rect((k + 0.17) * each, -deep / 2, each * 0.66, deep);
  c.fillStyle = INK.cream;
  c.fill(blocks);
  outlined(c, metre, blocks, 0.04, 'rgba(40,32,22,.6)');
  c.restore();
}
/** Battlements all round a tower's top, `r` m out. */
export function crowned(c: Ctx, metre: Metre, r: number, deep = 0.5): void {
  const count = Math.round((TAU * r) / 1.5);
  c.lineWidth = deep;
  c.strokeStyle = tone(INK.stone, 0.95);
  c.stroke(circle(r - deep / 2));
  for (let k = 0; k < count; k++) {
    const [from, to] = [(k + 0.17) / count, (k + 0.83) / count];
    const block = new Path2D();
    block.arc(0, 0, r, from * TAU, to * TAU);
    block.arc(0, 0, r - deep, to * TAU, from * TAU, true);
    block.closePath();
    c.fillStyle = INK.cream;
    c.fill(block);
    outlined(c, metre, block, 0.04, 'rgba(40,32,22,.6)');
  }
}

/** A cone of slates `r` m round (x, z), its courses rings, lit from the top left. */
export function cone(c: Ctx, metre: Metre, r: number, x: number, z: number, high: number): void {
  const lit = c.createConicGradient(Math.atan2(light.z, light.x), x, z);
  for (const [at, k] of [[0, 1.16], [0.2, 1], [0.38, 0.8], [0.5, 0.72], [0.62, 0.8], [0.8, 1], [1, 1.16]]) lit.addColorStop(at, tone(INK.coneSlate, k));
  standing(c, metre, circle(r, x, z), lit, high);
  for (let ring = r - 0.42; ring > 0.3; ring -= 0.42) outlined(c, metre, circle(ring, x, z), 0.05, 'rgba(18,26,44,.38)');
  c.fillStyle = INK.cream;
  c.fill(circle(0.2, x, z));
}

/** A slope of slates (or straw) over a box: courses across it, shaded from its ridge at `z0` down to its eave at `z1`. */
export function slope(c: Ctx, metre: Metre, x0: number, z0: number, x1: number, z1: number, hex: string, high: number, seed = 5, lit = 1): void {
  const shape = boxed(x0, Math.min(z0, z1), x1, Math.max(z0, z1));
  const shade = c.createLinearGradient(0, z0, 0, z1);
  shade.addColorStop(0, tone(hex, 1.16 * lit));
  shade.addColorStop(1, tone(hex, 0.86 * lit));
  if (high) standing(c, metre, shape, shade, high);
  else { c.fillStyle = shade; c.fill(shape); }
  const rng = mulberry(seed), way = Math.sign(z1 - z0), course = 0.46;
  c.save();
  c.clip(shape);
  for (let z = z0 + way * course; (z1 - z) * way > 0.05; z += way * course) {
    lined(c, [[x0, z], [x1, z]], 0.06, 'rgba(14,18,30,.34)');
    for (let x = x0 + rng() * 0.6; x < x1; x += 0.45 + rng() * 0.45) {
      if (rng() < 0.3) { c.fillStyle = tone(hex, rng() < 0.5 ? 1.25 : 0.75, 0.4); c.fillRect(x, z - way * course, 0.5, way * course); }
      lined(c, [[x, z - way * course], [x, z]], 0.04, 'rgba(14,18,30,.24)');
    }
  }
  c.restore();
  outlined(c, metre, shape);
}

/** Steps across the way they go: `count` treads from (x0, z0) along x or z, each darker at its foot. */
export function steps(c: Ctx, metre: Metre, x0: number, z0: number, x1: number, z1: number, along: 'x' | 'z', going: number, hex: string = INK.cream): void {
  const shape = boxed(Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1));
  c.fillStyle = hex;
  c.fill(shape);
  const [from, to] = along === 'x' ? [x0, x1] : [z0, z1], way = Math.sign(to - from), count = Math.max(1, Math.round(Math.abs(to - from) / going));
  for (let k = 0; k < count; k++) {
    const [a, b] = [from + ((to - from) * k) / count, from + ((to - from) * (k + 1)) / count];
    c.fillStyle = tone(hex, 1.04 - (0.3 * k) / count);
    const wide = (b - a) * 0.72;
    if (along === 'x') c.fillRect(Math.min(a, a + wide), Math.min(z0, z1), Math.abs(wide), Math.abs(z1 - z0));
    else c.fillRect(Math.min(x0, x1), Math.min(a, a + wide), Math.abs(x1 - x0), Math.abs(wide));
    const line = b - way * 0.02;
    lined(c, along === 'x' ? [[line, z0], [line, z1]] : [[x0, line], [x1, line]], Math.max(0.05, 0.6 / metre), 'rgba(40,30,20,.55)');
  }
  outlined(c, metre, shape, 0.06);
}
