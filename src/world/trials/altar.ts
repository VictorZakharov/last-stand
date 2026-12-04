// The altar the Waking Stone floats over (world/trials/stone.ts puts it under the stone): an ancient carved round of
// stone in three tiers, each stepping in from the one under it, their edges chiselled to a chamfer and chipped, worn
// at the rim where hands and knees wore it; the middle tier's face cut back in a band with glyphs standing in relief
// along it; cracks running down its faces; the rune circle sunk into its top, the swirl of light lying in it; moss in
// its foot's joints and on the rubble lying round it, where it meets the floor. From Kenneth's round 5 (k11): "Circular
// rock on which the rock is floating on top of, needs work as well" (an eleven-sided drum, its texture stretched round
// it). Box-mapped in metres on every face, so the granite's grain is never stretched; its colour its vertices'.
import { floats, Geometry } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { mergeGeometries } from '../../engine/api/geometry/index.ts';
import { valueNoise3 } from '../../core/patterns';
import { mulberry, TAU } from '../../util';
import { boulderGeo, boxUVs } from '../props';

/** its tiers, the lowest first: each its radius, its foot's and top's height (m) */
const TIERS: readonly (readonly [number, number, number])[] = [[2.35, 0, 0.28], [2.05, 0.28, 0.65], [1.75, 0.65, 0.95]];
/** the sides round a tier, its chamfer (m), the band cut back in the middle tier (from, to, how deep, m) */
const SIDES = 40, CHAMFER = 0.055, BAND = { from: 0.38, to: 0.56, deep: 0.045 };
/** the rune circle sunk in its top: its radius and how deep (m) */
export const SUNK = { round: 1.25, deep: 0.03 };
/** how far out it reaches at its foot (m): what a body is kept off */
export const ALTAR_ROUND = TIERS[0][0];
/** the stone's greys (linear): the faces, the band's recess, the cracks */
const GREY = 0.27, RECESS = 0.15, CRACK = 0.06;

/** A colour for the stone at `p` facing up by `up` (`base` its grey before the stone's own blotches and moss). */
function stoneShade(x: number, y: number, z: number, up: number, base: number): [number, number, number] {
  const blotch = 0.82 + 0.3 * valueNoise3(x * 1.4, y * 1.4, z * 1.4, 611);
  // (moss in its foot, on what faces up low down, in patches)
  const low = Math.max(0, 1 - y / 0.45), patch = Math.max(0, valueNoise3(x * 2.2, y * 2, z * 2.2, 612) - 0.45) * 2.2;
  const moss = Math.min(1, low * patch * (0.6 + 0.6 * Math.max(0, up)));
  const k = base * blotch;
  return [k * (1 - 0.45 * moss), k * (1 + 0.35 * moss), k * (0.95 - 0.4 * moss)];
}

/** One tier: its face round it (cut back in a band if `band`), its chamfered rim chipped, its top out to the tier over
 *  it (or, the top tier, to the sunk circle); `rng` chips its rim. */
function tier(r: number, from: number, to: number, inner: number, band: boolean, rng: () => number): Geometry {
  const ragged = Array.from({ length: SIDES }, () => 1 + (rng() - 0.5) * 0.025);
  const chip = Array.from({ length: SIDES }, () => (rng() < 0.28 ? 0.02 + rng() * 0.05 : 0));
  // (its profile out from the middle, as (radius, height, grey) up its face and in over its top)
  const profile: [number, number, number][] = band
    ? [[r, from - 0.02, GREY], [r, from + BAND.from - from, GREY], [r - BAND.deep, from + BAND.from - from, RECESS],
      [r - BAND.deep, from + BAND.to - from, RECESS], [r, from + BAND.to - from, GREY]]
    : [[r, from - 0.02, GREY], [r, (from + to) / 2, GREY]];
  profile.push([r, to - CHAMFER, GREY], [r - CHAMFER, to, GREY * 1.08], [inner, to, GREY * 1.05]);
  const pos: number[] = [], colour: number[] = [];
  const point = (i: number, k: number): [number, number, number] => {
    const a = (i % SIDES) / SIDES * TAU, [pr, py] = profile[k];
    const rim = k >= profile.length - 3 && k <= profile.length - 2;
    const worn = rim ? chip[i % SIDES] : 0;
    const rr = (pr - (k === profile.length - 2 ? worn : 0)) * (k === profile.length - 1 ? 1 : ragged[i % SIDES]);
    const y = py - (k === profile.length - 3 ? worn * 0.8 : 0);
    return [Math.sin(a) * rr, y, Math.cos(a) * rr];
  };
  for (let i = 0; i < SIDES; i++) {
    for (let k = 0; k + 1 < profile.length; k++) {
      const a = point(i, k), b = point(i + 1, k), c = point(i, k + 1), d = point(i + 1, k + 1);
      for (const q of [a, b, c, c, b, d]) {
        pos.push(...q);
        const kk = Math.min(k + 1, profile.length - 1);
        colour.push(...stoneShade(q[0], q[1], q[2], kk >= profile.length - 2 ? 1 : 0, profile[kk][2]));
      }
    }
  }
  const g = new Geometry();
  g.setAttribute('position', floats(new Float32Array(pos), 3));
  g.setAttribute('color', floats(new Float32Array(colour), 3));
  return g;
}

/** The top's sunk circle: its step down at its edge and its floor, where the swirl of runes lies. */
function sunk(top: number): Geometry {
  const pos: number[] = [], colour: number[] = [];
  const at = (i: number, r: number, y: number): [number, number, number] => {
    const a = (i % SIDES) / SIDES * TAU;
    return [Math.sin(a) * r, y, Math.cos(a) * r];
  };
  const floor = top - SUNK.deep;
  for (let i = 0; i < SIDES; i++) {
    const quads: [[number, number, number], [number, number, number], [number, number, number], [number, number, number], number][] = [
      [at(i, SUNK.round, top), at(i + 1, SUNK.round, top), at(i, SUNK.round - 0.01, floor), at(i + 1, SUNK.round - 0.01, floor), RECESS],
    ];
    for (const [a, b, c, d, k] of quads) {
      for (const q of [a, c, b, b, c, d]) {
        pos.push(...q);
        colour.push(k, k, k * 0.95);
      }
    }
    for (const q of [at(i, SUNK.round - 0.01, floor), [0, floor, 0] as [number, number, number], at(i + 1, SUNK.round - 0.01, floor)]) {
      pos.push(...q);
      colour.push(...stoneShade(q[0], q[1], q[2], 1, GREY * 0.7));
    }
  }
  const g = new Geometry();
  g.setAttribute('position', floats(new Float32Array(pos), 3));
  g.setAttribute('color', floats(new Float32Array(colour), 3));
  return g;
}

/** The glyphs standing in relief along the middle tier's band: short strokes and bars cut round, two or three to a
 *  glyph, a gap between glyphs. */
function glyphs(rng: () => number): Geometry {
  const [r, from] = TIERS[1], inner = r - BAND.deep, parts: Geometry[] = [];
  const count = 30, mid = from + (BAND.from + BAND.to) / 2 - from;
  for (let n = 0; n < count; n++) {
    const a = (n / count) * TAU + (rng() - 0.5) * 0.03;
    const strokes = 2 + Math.floor(rng() * 2);
    for (let k = 0; k < strokes; k++) {
      const tall = rng() < 0.6, w = tall ? 0.025 : 0.07, h = tall ? 0.09 + rng() * 0.05 : 0.022;
      const g = shapes.box(w, h, BAND.deep * 0.8).toNonIndexed();
      g.translate((rng() - 0.5) * 0.06, mid + (rng() - 0.5) * 0.08, inner + BAND.deep * 0.4);
      g.rotateZ((rng() - 0.5) * 0.5 * (tall ? 1 : 0)).rotateY(a);
      parts.push(g);
    }
  }
  const g = mergeGeometries(parts);
  const p = g.attributes.position, colour = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) colour.set(stoneShade(p.getX(i), p.getY(i), p.getZ(i), 0, GREY * 0.95), i * 3);
  g.setAttribute('color', floats(colour, 3));
  g.deleteAttribute('normal');
  g.deleteAttribute('uv');
  return g;
}

/** Cracks running down its faces from its rims: thin dark zigzags laid a hair proud of the stone. */
function cracks(rng: () => number): Geometry {
  const pos: number[] = [], colour: number[] = [];
  for (let n = 0; n < 7; n++) {
    const [r, from, to] = TIERS[n % TIERS.length];
    let a = rng() * TAU, y = to - 0.01;
    const end = from + (to - from) * (0.1 + rng() * 0.4), wide = 0.008 + rng() * 0.006;
    while (y > end) {
      const step = 0.04 + rng() * 0.05, na = a + (rng() - 0.5) * 0.05, ny = y - step;
      const out = r * (n % 3 === 1 && y < BAND.to && y > BAND.from ? 1 : 1) + 0.004;
      const p = (aa: number, yy: number, side: number): [number, number, number] => {
        const s = Math.sin(aa), c = Math.cos(aa);
        return [s * out + c * side * wide, yy, c * out - s * side * wide];
      };
      const quad = [p(a, y, -1), p(na, ny, -1), p(a, y, 1), p(a, y, 1), p(na, ny, -1), p(na, ny, 1)];
      for (const q of quad) {
        pos.push(...q);
        colour.push(CRACK, CRACK, CRACK);
      }
      a = na;
      y = ny;
    }
  }
  const g = new Geometry();
  g.setAttribute('position', floats(new Float32Array(pos), 3));
  g.setAttribute('color', floats(new Float32Array(colour), 3));
  return g;
}

/** Rubble lying round its foot, broken from it, moss on it. */
function rubble(rng: () => number): Geometry {
  const parts: Geometry[] = [];
  for (let k = 0; k < 22; k++) {
    const a = rng() * TAU, r = ALTAR_ROUND + 0.05 + rng() * rng() * 0.7, size = 0.05 + rng() * rng() * 0.22;
    const g = boulderGeo(620 + k, 1, 1).toNonIndexed();
    g.scale(size * 1.3, size * 0.7, size).rotateY(rng() * TAU).translate(Math.sin(a) * r, size * 0.25 + 0.03, Math.cos(a) * r);
    g.deleteAttribute('uv');
    parts.push(g);
  }
  const g = mergeGeometries(parts);
  g.deleteAttribute('normal');
  const p = g.attributes.position, colour = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const [r, gr, b] = stoneShade(p.getX(i), 0.05, p.getZ(i), 1, GREY * 0.85);
    colour.set([r, gr, b], i * 3);
  }
  g.setAttribute('color', floats(colour, 3));
  return g;
}

/** The altar, one geometry: its tiers, the sunk circle, the glyphs, the cracks and the rubble round its foot. */
export function altar(): Geometry {
  const rng = mulberry(6127);
  const parts = TIERS.map(([r, from, to], i) => tier(r, from, to, i + 1 < TIERS.length ? TIERS[i + 1][0] - 0.05 : SUNK.round,
    i === 1, rng));
  parts.push(sunk(TIERS[2][2]), glyphs(rng), cracks(rng), rubble(rng));
  for (const p of parts) {
    for (const name of Object.keys(p.attributes)) if (name !== 'position' && name !== 'color') p.deleteAttribute(name);
  }
  const g = mergeGeometries(parts);
  g.setAttribute('uv', floats(new Float32Array(g.attributes.position.count * 2), 2));
  boxUVs(g);
  g.computeVertexNormals();
  return g;
}
