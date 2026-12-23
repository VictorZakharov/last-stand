// What came down of the ruins behind the hall (Kenneth on #1696: "texture better, but still looks new", "walls need to
// be damaged, not just weathered"): the breaks themselves, where `centuries.ts` is only what the rain left on them.
// A stone knocked across a plane, its break rough (`knocked`); the stretches of the sunken stair's side walls that have
// fallen in (`BREACHES`), the earth that stood behind them slid out onto the steps (`earthBank`), roots hanging out of
// it (`roots`) and the wall's stones lying where they came down (`heapSpots`). The breaches are laid out in the stair's
// frame: `u` down it from its top step's edge, `y` up from the ground.
import { type Geometry, Vec3 } from '../../engine/api/index.ts';
import { valueNoise3 } from '../../core/patterns';
import { STAIR } from '../../data/sunkenTrials';
import { mulberry } from '../../util';
import { aged, soup } from './orderStone';

/** A break across a stone: a point of its plane and the way out of the stone. */
export interface Break { at: Vec3; out: Vec3 }

/** how rough a break is (m), and how much darker than the face it is */
const ROUGH = 0.035, BREAK_SHADE = 0.8;
const _a = new Vec3(), _b = new Vec3(), _c = new Vec3();

/** `g` (unindexed, normals and colours made) with what stands past each of `breaks` gone: its points there laid back
 *  onto the break, roughened, and the faces it moved lit afresh. */
export function knocked(g: Geometry, breaks: readonly Break[], seed: number): Geometry {
  const p = g.attributes.position, normal = g.attributes.normal, color = g.attributes.color, moved = new Uint8Array(p.count);
  for (let i = 0; i < p.count; i++) {
    _a.fromBufferAttribute(p, i);
    const [x, y, z] = [_a.x, _a.y, _a.z];
    for (const { at, out } of breaks) {
      const rough = ROUGH * (valueNoise3(x * 7 + seed, y * 7, z * 7, 961) * 2 - 1.4);
      const past = _b.subVectors(_a, at).dot(out) - rough;
      if (past <= 0) continue;
      _a.addScaledVector(out, -past);
      moved[i] = 1;
    }
    if (moved[i]) p.setXYZ(i, _a.x, _a.y, _a.z);
  }
  for (let i = 0; i + 2 < p.count; i += 3) {
    if (!moved[i] && !moved[i + 1] && !moved[i + 2]) continue;
    _a.fromBufferAttribute(p, i);
    _b.fromBufferAttribute(p, i + 1).sub(_a);
    _c.fromBufferAttribute(p, i + 2).sub(_a);
    _b.cross(_c);
    if (_b.lengthSq() < 1e-14) continue;
    _b.normalize();
    for (let k = i; k < i + 3; k++) {
      normal.setXYZ(k, _b.x, _b.y, _b.z);
      if (color && moved[k]) color.setXYZ(k, color.getX(k) * BREAK_SHADE, color.getY(k) * BREAK_SHADE, color.getZ(k) * BREAK_SHADE);
    }
  }
  return g;
}

/** `count` corners broken off a block `w` by `h` by `d` about (0, `mid`, 0), each `least` to `most` m in from its corner
 *  along the break's way out. */
export function corners(rng: () => number, w: number, h: number, d: number, count: number, least: number, most: number, mid = 0): Break[] {
  return Array.from({ length: count }, () => {
    const side = [rng() < 0.5 ? -1 : 1, rng() < 0.72 ? 1 : -1, rng() < 0.5 ? -1 : 1];
    const out = new Vec3(side[0] * (0.5 + rng()), side[1] * (0.5 + rng()), side[2] * (0.5 + rng())).normalize();
    return { at: new Vec3((side[0] * w) / 2, mid + (side[1] * h) / 2, (side[2] * d) / 2).addScaledVector(out, -(least + (most - least) * rng())), out };
  });
}

/** A stretch of a side wall fallen in: which side (-1 west, 1 east), its middle down the stair, how far it reaches
 *  either way at its top and how deep it goes (m). */
interface Breach { side: -1 | 1; u: number; wide: number; deep: number }
/** the west wall's is the great one, the east's a bite off its top */
export const BREACHES: readonly Breach[] = [
  { side: -1, u: 2.62, wide: 1.42, deep: 1.95 },
  { side: 1, u: 1.75, wide: 0.86, deep: 0.8 },
  { side: 1, u: 4.75, wide: 0.5, deep: 0.45 },
];

/** The height the wall on `side` still stands to at `u` (m, 0 whole). */
export function standsTo(side: number, u: number): number {
  let y = 0;
  for (const b of BREACHES) {
    if (b.side !== side) continue;
    const t = Math.abs(u - b.u) / b.wide;
    if (t < 1) y = Math.min(y, -b.deep * (1 - t ** 1.7));
  }
  return y;
}

/** the earth's colours (shares of the stone's: its own, and where it's wet), and a root's */
const EARTH = [0.215, 0.17, 0.125] as const, ROOT = [0.3, 0.245, 0.18] as const;
/** how far the bank reaches past a breach either way and under where its wall still stands (m): a whole stone gone at
 *  its edge leaves a hole wider than the breach's line, and the sky under the village's ground showed through it */
const BANK = { past: 0.5, under: 0.6 } as const;
/** the line down the stair's treads (m at `u`), a little under their edges */
const treads = (u: number): number => Math.max(-STAIR.steps, -(u / STAIR.tread + 1)) * STAIR.rise + 0.06;

/** The earth behind a breach: a bank from the grass's edge down the gap the wall left, and what slid out of it lying
 *  on the steps, in the stair's frame. */
export function earthBank(b: Breach): Geometry {
  const pos: number[] = [], colour: number[] = [], along = 16, wall = STAIR.half + STAIR.wall;
  type Spot = [number, number, number];
  /** the bank: from under the grass, over a lip, down behind where the wall still stands (`t` along it, `q` down it) */
  const bank = (t: number, q: number): Spot => {
    const u = b.u + t * (b.wide + BANK.past), lump = (valueNoise3(u * 2.7, q * 2.4, b.u, 962) - 0.5) * 0.2;
    const x = wall + 0.16 - q ** 1.6 * (STAIR.wall + 0.06);
    return [b.side * (x + lump * (q > 0 && q < 1 ? 0.7 : 0)), q === 0 ? -0.03 : 0.035 * (1 - q) + (standsTo(b.side, u) - BANK.under) * q ** 0.8 + lump * 0.25 * q, -u];
  };
  /** the slide: what came down with the stones, heaped against the wall's face on the steps, its toe under them */
  const slide = (t: number, q: number): Spot => {
    const u = b.u + 0.15 + t * b.wide * 1.05, lump = (valueNoise3(u * 2.7, q * 3, b.u + 9, 962) - 0.5) * 0.16, round = Math.max(0, 1 - t * t);
    return [b.side * (STAIR.half + 0.06 - 1.05 * Math.sqrt(round) * q), treads(u) + 0.8 * round * (1 - q) ** 1.3 - 0.22 + lump * (1 - q), -u];
  };
  const put = (v: Spot): void => {
    const wet = 0.7 + 0.7 * valueNoise3(v[0] * 3.1, v[1] * 3.1, v[2] * 3.1, 963);
    pos.push(...v);
    colour.push(EARTH[0] * wet, EARTH[1] * wet, EARTH[2] * wet);
  };
  for (const [face, down] of [[bank, 7], ...(b.deep > 1 ? [[slide, 6] as const] : [])] as const) {
    const at = (i: number, k: number): Spot => face((i / along) * 2 - 1, k / down);
    for (let i = 0; i < along; i++) {
      for (let k = 0; k < down; k++) {
        const [p, q, r, s] = [at(i, k), at(i + 1, k), at(i, k + 1), at(i + 1, k + 1)];
        for (const v of b.side < 0 ? [p, r, q, q, r, s] : [p, q, r, q, s, r]) put(v);
      }
    }
  }
  return aged(soup(pos, colour), { seed: 71, moss: 0.35, foot: 0.01 });
}

/** Roots hanging out of a breach's bank over its broken edge, in the stair's frame. */
export function roots(b: Breach, count: number, seed: number): Geometry {
  const rng = mulberry(seed * 57 + 1), pos: number[] = [], colour: number[] = [];
  for (let n = 0; n < count; n++) {
    let x = STAIR.half + STAIR.wall - 0.04 - rng() * 0.1, y = -0.04 - rng() * 0.12, u = b.u + (rng() * 2 - 1) * b.wide * 0.75, way = (rng() - 0.5) * 1.2;
    const long = 0.35 + rng() * Math.min(1, b.deep) * 0.8, steps = 8, thick = 0.012 + rng() * 0.016;
    let last: number[][] | null = null;
    for (let k = 0; k <= steps; k++) {
      const r = thick * (1 - (k / steps) * 0.85), ring = [0, 1, 2, 3].map((c) => {
        const a = (c / 4) * Math.PI * 2;
        return [b.side * (x + Math.cos(a) * r), y, -(u + Math.sin(a) * r)];
      });
      if (last) {
        for (let c = 0; c < 4; c++) {
          const d = (c + 1) % 4, quad = [last[c], last[d], ring[c], last[d], ring[d], ring[c]];
          for (const v of b.side < 0 ? quad : [quad[0], quad[2], quad[1], quad[3], quad[5], quad[4]]) {
            const shade = 0.6 + 0.8 * rng();
            pos.push(v[0], v[1], v[2]);
            colour.push(ROOT[0] * shade, ROOT[1] * shade, ROOT[2] * shade);
          }
        }
      }
      last = ring;
      // (out over the bank's lip, then down)
      const step = long / steps;
      x -= step * (k < 3 ? 0.75 : 0.18);
      y -= step * (k < 2 ? 0.35 : 0.95);
      way += (rng() - 0.5) * 0.9;
      u += Math.sin(way) * step * 0.7;
    }
  }
  return soup(pos, colour);
}

/** Where a breach's stones lie on the steps under it: each its place in the stair's frame (a guess over the steps, to
 *  be settled), its size and its turn. */
export function heapSpots(b: Breach, count: number, seed: number): { at: Vec3; size: [number, number, number]; turn: Vec3 }[] {
  const rng = mulberry(seed * 91 + 5);
  return Array.from({ length: count }, (_, k) => {
    // (the nearest to the wall lie highest, the rest rolled out and down the steps)
    const out = Math.min(0.95, 0.12 + (k / count) * 0.62 + rng() * 0.18), u = b.u + 0.25 + (rng() * 2 - 1) * b.wide * 0.8 + out * 0.35;
    const big = 1 - 0.4 * (k / count) * rng();
    return {
      at: new Vec3(b.side * (STAIR.half - 0.26 - out * 0.9), treads(u) + 0.9 - out * 0.3, -u),
      size: [(0.36 + rng() * 0.34) * big, (0.3 + rng() * 0.1) * big, (0.34 + rng() * 0.12) * big],
      turn: new Vec3((rng() - 0.5) * 0.9, rng() * Math.PI * 2, (rng() - 0.5) * 0.9),
    };
  });
}

