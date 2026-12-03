// A foe's own picture made into an ink engraving for its plate (#964, world/foePlate.ts; from Victor on the plate
// drawn by hand: "study foes PR needs work", a few flat blobs and a plain stroke tail, blurred). The picture is the
// guide's of the foe's own model (ui/guide/portraits.ts: 320 px, its matte in its alpha), and the engraving is drawn
// at the plate's own resolution from it, a pixel at a time, so its lines stay sharp however much larger the plate is:
// - its outline, a line of even weight along the silhouette, placed by the matte's distance from its half (its value
//   less a half over its slope: under a picture's pixel, smooth at the plate's);
// - its inner edges, where its tone steps (an edge thinned to a pixel of the picture first, as a Canny's is), a finer
//   line;
// - its shade by hatching: lines whose weight grows with the dark, a second set across them where it's darker and a
//   third in the darkest, each bent a little by the tone itself so they follow the form, and none in the lights.
// What it makes is the ink alone, on a canvas the plate draws over its parchment.
import { canvasOf, ctx2d } from '../core/textures';

/** the ink's colour (r, g, b) */
const INK = [46, 29, 12] as const;
/** the outline's and the inner lines' half widths (px of the plate) */
const OUTLINE_HALF = 1.5;
/** the hatching: a line every `gap` px of the plate, its sets' angles (rad), how far the tone bends a line (in gaps),
 *  and the darkness each set begins at (0 white, 1 black) */
const HATCH = { gap: 5.6, angles: [0.72, -0.55, 1.75], bend: 2.2, from: [0.2, 0.56, 0.84] };
/** an inner edge's strength (tone a picture's pixel) where its line begins and where it's full */
const EDGE = { from: 0.08, full: 0.2 };
/** the matte's value counted inside the foe */
const INSIDE = 0.5;
/** the picture's own alpha spread to a matte between these (its alpha is how much of the foe shows over its card,
 *  0.3 to 0.7 through a dark body and full only where it shines: cut at a half, the stag's legs and antlers and the
 *  Voidling's limbs were lost) */
const MATTE = { from: 0.03, full: 0.15 };
/** the share of the figure's tones left out at each end before they're spread from white to black */
const TONE_CLIP = 0.04;
/** how the dark is eased before it's hatched (over 1 keeps the middle tones lighter: a dark foe was hatched black) */
const DARK_EASE = 1.5;
/** a hatching line's half width (plate px): its least, and how much it grows with the dark */
const LINE_HALF = { least: 0.3, grows: 0.9 };
/** the matte counted as part of the picture for its pieces, and the least share of the largest piece's pixels a piece
 *  needs to be kept: the rest are a foe's sparks, embers and spores, which drew as flecks round it and widened its box */
const PIECE = { from: 0.5, least: 0.04 };

/** A picture's alpha and tone as grids of its pixels. */
interface Grids { w: number; h: number; alpha: Float32Array; tone: Float32Array; edge: Float32Array }

/** The box (picture px) round what of the picture is the foe, and its grids. */
export interface Source { grids: Grids; box: { x: number; y: number; w: number; h: number } }

/** The picture's grids: its alpha, its tone (luminance spread over the figure's own range, smoothed a little) and
 *  its edges, thinned. */
function gridsOf(picture: HTMLCanvasElement): Grids {
  const w = picture.width;
  const h = picture.height;
  const data = ctx2d(picture).getImageData(0, 0, w, h).data;
  const alpha = new Float32Array(w * h);
  const lum = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    alpha[i] = Math.min(1, Math.max(0, (data[i * 4 + 3] / 255 - MATTE.from) / (MATTE.full - MATTE.from)));
    lum[i] = (0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2]) / 255;
  }
  keepTheBody(alpha, w, h);
  // (the matte smoothed: spread over one of the picture's pixels, its edge drew stairs at the plate's; smoothed twice,
  // the Voidling's claws were lost)
  alpha.set(smoothed(alpha, w, h));
  const tone = spread(smoothed(lum, w, h), alpha);
  return { w, h, alpha, tone, edge: thinEdges(tone, alpha, w, h) };
}

/** The matte's small pieces apart from the body cleared (a foe's sparks and embers), in place. */
function keepTheBody(alpha: Float32Array, w: number, h: number): void {
  const piece = new Int32Array(w * h).fill(-1);
  const sizes: number[] = [];
  const queue = new Int32Array(w * h);
  for (let start = 0; start < w * h; start++) {
    if (piece[start] >= 0 || alpha[start] < PIECE.from) continue;
    const id = sizes.length;
    let head = 0;
    let tail = 0;
    queue[tail++] = start;
    piece[start] = id;
    while (head < tail) {
      const i = queue[head++];
      const x = i % w;
      const neighbours = [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w];
      for (const n of neighbours) {
        if (n < 0 || n >= w * h || piece[n] >= 0 || alpha[n] < PIECE.from) continue;
        piece[n] = id;
        queue[tail++] = n;
      }
    }
    sizes.push(tail);
  }
  const least = Math.max(0, ...sizes) * PIECE.least;
  for (let i = 0; i < w * h; i++) {
    const id = piece[i];
    if (id >= 0 && sizes[id] < least) alpha[i] = 0;
  }
}

/** `grid` blurred by a 3 by 3 box. */
function smoothed(grid: Float32Array, w: number, h: number): Float32Array {
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let sum = 0;
      let n = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const sx = x + dx;
          const sy = y + dy;
          if (sx < 0 || sy < 0 || sx >= w || sy >= h) continue;
          sum += grid[sy * w + sx];
          n++;
        }
      }
      out[y * w + x] = sum / n;
    }
  }
  return out;
}

/** The luminance inside the foe spread from black to white over its own range (a dark foe's picture is all darks). */
function spread(lum: Float32Array, alpha: Float32Array): Float32Array {
  const inside: number[] = [];
  for (let i = 0; i < lum.length; i++) if (alpha[i] > INSIDE) inside.push(lum[i]);
  inside.sort((a, b) => a - b);
  const low = inside[Math.floor(inside.length * TONE_CLIP)] ?? 0;
  const high = inside[Math.floor(inside.length * (1 - TONE_CLIP))] ?? 1;
  const range = Math.max(high - low, 0.05);
  return lum.map((v) => Math.min(1, Math.max(0, (v - low) / range)));
}

/** The tone's edges inside the foe, each thinned to a pixel across (kept where it's the strongest along its slope). */
function thinEdges(tone: Float32Array, alpha: Float32Array, w: number, h: number): Float32Array {
  const gx = new Float32Array(w * h);
  const gy = new Float32Array(w * h);
  const at = (x: number, y: number): number => tone[Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      gx[y * w + x] = (at(x + 1, y - 1) + 2 * at(x + 1, y) + at(x + 1, y + 1)
        - at(x - 1, y - 1) - 2 * at(x - 1, y) - at(x - 1, y + 1)) / 8;
      gy[y * w + x] = (at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1)
        - at(x - 1, y - 1) - 2 * at(x, y - 1) - at(x + 1, y - 1)) / 8;
    }
  }
  const edge = new Float32Array(w * h);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      // (the matte's own edge is the outline's: an inner edge only well inside)
      if (alpha[i] < 0.98) continue;
      const strength = Math.hypot(gx[i], gy[i]);
      if (strength < EDGE.from) continue;
      const sx = Math.round(gx[i] / strength);
      const sy = Math.round(gy[i] / strength);
      const ahead = Math.hypot(gx[i + sy * w + sx], gy[i + sy * w + sx]);
      const behind = Math.hypot(gx[i - sy * w - sx], gy[i - sy * w - sx]);
      if (strength >= ahead && strength >= behind) edge[i] = strength;
    }
  }
  return edge;
}

/** The foe's picture read for its engraving: its grids and the box round the foe in it, or null where it shows
 *  nothing. */
export function engravingSource(picture: HTMLCanvasElement): Source | null {
  const grids = gridsOf(picture);
  let [left, top, right, bottom] = [grids.w, grids.h, -1, -1];
  for (let y = 0; y < grids.h; y++) {
    for (let x = 0; x < grids.w; x++) {
      if (grids.alpha[y * grids.w + x] < 0.1) continue;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
  }
  if (right < left) return null;
  return { grids, box: { x: left, y: top, w: right - left + 1, h: bottom - top + 1 } };
}

/** `grid` read at (x, y) of its pixels, between them as a bilinear filter reads, clamped to its edges. */
function sample(grid: Float32Array, w: number, h: number, x: number, y: number): number {
  const fx = Math.min(w - 1.001, Math.max(0, x - 0.5));
  const fy = Math.min(h - 1.001, Math.max(0, y - 0.5));
  const x0 = Math.floor(fx);
  const y0 = Math.floor(fy);
  const tx = fx - x0;
  const ty = fy - y0;
  const i = y0 * w + x0;
  const top = grid[i] + (grid[i + 1] - grid[i]) * tx;
  const bottom = grid[i + w] + (grid[i + w + 1] - grid[i + w]) * tx;
  return top + (bottom - top) * ty;
}

/** How much ink a line `half` px wide either side covers at `away` px from its middle (a pixel's edge eased). */
const covered = (away: number, half: number): number => Math.min(1, Math.max(0, half - away + 0.5));

/** The ink of hatching set `k` at the plate's (x, y), the tone `tone` (0 dark, 1 light) and bent by `bend`. */
function hatched(k: number, x: number, y: number, dark: number, bend: number): number {
  const from = HATCH.from[k];
  if (dark <= from) return 0;
  const angle = HATCH.angles[k];
  const along = (x * Math.cos(angle) + y * Math.sin(angle)) / HATCH.gap + bend * (k === 1 ? -1 : 1);
  const away = Math.abs(along - Math.round(along)) * HATCH.gap;
  const weight = Math.min(1, (dark - from) / (1 - from));
  return covered(away, LINE_HALF.least + weight * LINE_HALF.grows);
}

/**
 * The foe engraved at `scale` plate px a picture's pixel, its box `source.box` filling the canvas returned (its size
 * the box's times `scale`, with `pad` px round it): ink alone, on nothing.
 */
export function engrave(source: Source, scale: number, pad: number): HTMLCanvasElement {
  const { grids, box } = source;
  const { w: gw, h: gh, alpha, tone, edge } = grids;
  const width = Math.ceil(box.w * scale) + pad * 2;
  const height = Math.ceil(box.h * scale) + pad * 2;
  const canvas = canvasOf(width, height);
  const cx = ctx2d(canvas);
  const image = cx.createImageData(width, height);
  const out = image.data;
  const step = 1 / scale;
  for (let py = 0; py < height; py++) {
    const sy = box.y + (py + 0.5 - pad) * step;
    for (let px = 0; px < width; px++) {
      const sx = box.x + (px + 0.5 - pad) * step;
      const a = sample(alpha, gw, gh, sx, sy);
      if (a < 0.02) continue;
      // (the outline: the matte's half found by its slope, in plate px)
      const slope = Math.hypot(sample(alpha, gw, gh, sx + 0.5, sy) - sample(alpha, gw, gh, sx - 0.5, sy),
        sample(alpha, gw, gh, sx, sy + 0.5) - sample(alpha, gw, gh, sx, sy - 0.5));
      const fromEdge = slope > 1e-4 ? ((a - INSIDE) / slope) * scale : (a > INSIDE ? 99 : -99);
      let ink = covered(Math.abs(fromEdge), OUTLINE_HALF);
      if (fromEdge > 0) {
        const t = sample(tone, gw, gh, sx, sy);
        const dark = (1 - t) ** DARK_EASE;
        const bend = t * HATCH.bend;
        let hatch = 0;
        for (let k = 0; k < HATCH.from.length; k++) hatch = Math.max(hatch, hatched(k, px, py, dark, bend));
        const line = sample(edge, gw, gh, sx, sy);
        const inner = Math.min(1, Math.max(0, (line - EDGE.from) / (EDGE.full - EDGE.from)));
        // (a faint wash under it all, darker in the shade, so the foe reads as a body and not lines in air)
        const wash = 0.06 + dark * 0.1;
        ink = Math.max(ink, hatch * 0.92, inner * 0.7, wash);
      }
      const o = (py * width + px) * 4;
      out[o] = INK[0];
      out[o + 1] = INK[1];
      out[o + 2] = INK[2];
      out[o + 3] = Math.round(ink * 255);
    }
  }
  cx.putImageData(image, 0, 0);
  return canvas;
}

/** The silhouette's outermost point on the row `y` (plate px of `engrave`'s canvas), from the left or the right, or
 *  null where the row has none of it. */
export function edgeOnRow(source: Source, scale: number, pad: number, y: number, fromLeft: boolean): number | null {
  const { grids, box } = source;
  const sy = box.y + (y - pad) / scale;
  const row = Math.round(sy - 0.5);
  if (row < 0 || row >= grids.h) return null;
  const xs: number[] = [];
  for (let x = box.x; x < box.x + box.w; x++) if (grids.alpha[row * grids.w + x] > INSIDE) xs.push(x);
  if (!xs.length) return null;
  const at = fromLeft ? xs[0] : xs[xs.length - 1] + 1;
  return (at - box.x) * scale + pad;
}
