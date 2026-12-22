// What the Hollow Husk wears: a torn shawl round its shoulders, a loincloth, the rope round its hips, and the crystals
// that grew out of it.
import { floats, Geometry, Vec3, type Node, type Vec3Tuple } from '../../../../engine/api/index.ts';
import { clamp, mulberry } from '../../../../util';
import { fringed, smooth, tornHem } from '../../form/cloth';
import { BodyForm, type Tone } from '../../form/bodyForm';
import { smoothed, strand } from '../../form/strand';
import type { Joints } from '../../rig';
import { SHAWL, YARN } from './tones';
import { noise3 } from '../../shapes';

/** A cloth's colour worn paler here and there. */
const faded = (tone: Tone, u: number, v: number): Tone => (
  tone.map((share) => share * (0.85 + 0.3 * v + 0.14 * Math.sin(u * 31) * Math.sin(v * 17 + u * 5))) as Tone
);

/** the shawl's line from the neck out over the shoulder and down: how far out, how high (m, the chest's joint) */
const SHAWL_LINE: [number, number][] = [
  [0.15, 0.288], [0.178, 0.272], [0.2, 0.26], [0.236, 0.247], [0.278, 0.205], [0.291, 0.12], [0.298, 0.01], [0.306, -0.13], [0.316, -0.36],
];

/** The shawl round its shoulders on the chest's joint, open before its ribs, longest down its back, its right side torn
 *  short by the crystals: skinned to [chest, the three strips behind from its right to its left, left shoulder, right]. */
export function shawl(): Geometry {
  const folds = noise3(61);
  const wear = noise3(77);
  const tears = tornHem(19, 9, 0.24);
  const at = (u: number, v: number, out: Vec3): void => {
    // (from its left front round behind to its right front, its edges drawn apart as they fall)
    const gap = 0.42 + 0.62 * v;
    const turn = gap + u * (Math.PI * 2 - gap * 2);
    const along = v * (SHAWL_LINE.length - 1);
    const k = Math.min(SHAWL_LINE.length - 2, Math.floor(along));
    const [r, y] = [0, 1].map((axis) => SHAWL_LINE[k][axis] + (SHAWL_LINE[k + 1][axis] - SHAWL_LINE[k][axis]) * (along - k));
    const ahead = Math.cos(turn);
    // (gathered in rolls round the neck, falling in folds from the shoulders)
    const roll = Math.sin(v * 34 + turn * 1.4 + folds(turn * 1.3, 0, 4) * 3) * 0.0105 * smooth(0, 0.06, v) * (1 - smooth(0.34, 0.52, v));
    const phase = folds(turn * 1.7 + 9, v * 1.4, 1) * 6;
    const fold = Math.sin(turn * 11 + phase) * 0.017 * smooth(0.36, 0.85, v);
    const out0 = r + fold + roll;
    out.set(Math.sin(turn) * out0, y + roll * 0.9 - 0.01 * Math.max(0, ahead), ahead * out0 * (ahead > 0 ? 0.5 : 0.6) - 0.012);
  };
  return fringed({
    cols: 46, rows: 16, at, size: [0.9, 0.7], tone: (u, v) => faded(SHAWL, u, v),
    hem: (u) => {
      const behind = smooth(0.24, 0.4, u) * (1 - smooth(0.62, 0.78, u));
      const side = 0.6 + 0.1 * smooth(0.5, 0.1, u);
      return Math.min(1, (side + (1 - side) * behind) * (1.06 * tears(u)));
    },
    hole: (u, v) => v > 0.55 && wear(u * 12, v * 7, 2) > 0.9 - 0.08 * v,
    hung: (u, v) => {
      const aside = smooth(0.14, 0.24, Math.abs(u - 0.5)) * smooth(0.5, 0.38, Math.abs(u - 0.5));
      const arm = aside * smooth(0.28, 0.6, v) * 0.42;
      const sway = (1 - aside) * smooth(0.55, 0.95, v) * smooth(0.3, 0.2, Math.abs(u - 0.5));
      const across = clamp((0.7 - u) / 0.4, 0, 1) * 2;
      const i = clamp(Math.floor(across), 0, 1);
      return [[0, 1 - arm - sway], [1 + i, sway * (1 - across + i)], [2 + i, sway * (across - i)], [u < 0.5 ? 4 : 5, arm]];
    },
  }, { count: 84, long: 0.085, wide: 0.011, seed: 8, tone: YARN });
}

/** the shawl's thick folds, from its left edge before the collarbone over the shoulder to the middle of the back (m,
 *  the chest's joint), and how thick each is: the innermost stands up behind the neck */
const FOLDS: { line: Vec3Tuple[]; r: number[] }[] = [
  { line: [[0.118, 0.105, 0.1], [0.116, 0.2, 0.082], [0.104, 0.262, 0.02], [0.082, 0.302, -0.055], [0, 0.322, -0.108]], r: [0.02, 0.027, 0.031, 0.034, 0.034] },
  { line: [[0.162, 0.09, 0.088], [0.166, 0.21, 0.07], [0.158, 0.262, 0.006], [0.134, 0.278, -0.08], [0, 0.285, -0.142]], r: [0.02, 0.028, 0.032, 0.035, 0.037] },
  { line: [[0.21, 0.1, 0.062], [0.216, 0.21, 0.045], [0.21, 0.248, -0.012], [0.176, 0.246, -0.1], [0, 0.236, -0.16]], r: [0.02, 0.027, 0.032, 0.036, 0.038] },
  { line: [[0.25, 0.12, 0.02], [0.256, 0.205, 0.005], [0.246, 0.222, -0.05], [0.198, 0.2, -0.118], [0, 0.18, -0.164]], r: [0.018, 0.024, 0.029, 0.035, 0.036] },
];

/** The shawl's shoulders, one thick cloth lying in deep folds round the neck, open before the breastbone. */
export function mantle(j: Joints, on: Node[]): BodyForm {
  const form = new BodyForm(j.root, on);
  form.size = 0.5;
  form.pair(j.chest, j.chest, (b, side) => {
    FOLDS.forEach(({ line, r }, i) => {
      const uneven = line.map(([x, y, z], k): Vec3Tuple => [x, y + 0.008 * Math.sin(k * 2.1 + i * 1.7 + side), z + 0.006 * Math.sin(k * 1.3 + i * 2.3 - side)]);
      b.in(SHAWL.map((share) => share * (1.22 - 0.1 * i)) as Tone).hide(strand(smoothed(uneven, 4), r), 0.021);
    });
  }, SHAWL);
  const wool = noise3(83);
  form.lumps = (x, y, z) => (wool(x * 30, y * 30, z * 30) - 0.5) * 0.006;
  return form;
}

/** A loincloth's panel hung from the rope, before (`way` 1) or behind (-1): gathered at the rope, falling in folds,
 *  its hem in rags (m, the body at rest; `waist` its rope's height, `out` how far ahead or behind the rope lies). */
export function loincloth(way: 1 | -1, waist: number, out: number, wide: number, long: number, joint: number, seed: number):
  Geometry {
  const hem = tornHem(seed, 4, 0.38);
  const wear = noise3(seed + 9);
  return fringed({
    cols: 18, rows: 9, size: [wide * 1.5, long], hem, tone: (u, v) => faded(SHAWL, u, v),
    at: (u, v, point) => {
      // (the one behind from its other side, so its face is out)
      const x = way * (u - 0.5) * wide * (1 + 0.16 * v);
      const fold = Math.sin(u * 19 + seed + 1.3 * Math.sin(u * 6)) * (0.005 + 0.011 * v);
      // (bent round the hips at its sides, and off the thighs as it falls)
      const bend = (x / 0.17) ** 2 * 0.075;
      point.set(x, waist - v * long, way * (out - bend + 0.012 * Math.sin(v * 2.4) + fold));
    },
    hole: (u, v) => v > 0.35 && wear(u * 7, v * 8, 1) > 0.8,
    hung: () => [[joint, 1]],
  }, { count: 26, long: 0.08, wide: 0.01, seed, tone: YARN });
}

/** The rope round the hips: two strands laid round each other along an oval `wide` by `deep` at height `y`, its ends
 *  hanging from a knot at its left front, `lean` higher on its left (m). */
export function rope(y: number, wide: number, ahead: number, behind: number, lean = 0): Vec3Tuple[][] {
  const strands: Vec3Tuple[][] = [];
  for (const strand of [0, Math.PI]) {
    const points: Vec3Tuple[] = [];
    for (let i = 0; i <= 40; i++) {
      const turn = (i / 40) * Math.PI * 2;
      const twist = turn * 11 + strand;
      const off = Math.cos(twist) * 0.0088;
      const deep = Math.cos(turn) > 0 ? ahead : behind;
      points.push([Math.sin(turn) * (wide + off), y + Math.sin(twist) * 0.0088 - 0.012 * Math.cos(turn) + lean * Math.sin(turn), Math.cos(turn) * (deep + off)]);
    }
    strands.push(points);
  }
  return strands;
}

/** the share of a crystal's side its bright worn edge takes, either side of each corner */
const BEVEL = 0.075;

/** A crystal `long` m along +y from its root at the origin, `wide` m across: a prism of five or six flat sides, a little
 *  wider towards its shoulders, drawn to a point a little off its middle, each side its own shade of deep teal, paler up it,
 *  and each corner a thin bright facet. */
export function shard(long: number, wide: number, seed: number): Geometry {
  const rng = mulberry(seed);
  const sides = 5 + Math.floor(rng() * 2);
  const turns = Array.from({ length: sides }, (_, i) => ((i + (rng() - 0.5) * 0.45) / sides) * Math.PI * 2);
  const shoulders = turns.map(() => long * (0.62 + rng() * 0.16));
  /** a corner's place `out` m from the middle at height `y`, `aside` of a side round from it */
  const at = (i: number, aside: number, out: number, y: number): Vec3 => {
    const next = turns[(i + (aside > 0 ? 1 : sides - 1)) % sides];
    const [from, to] = [turns[i], next].map((turn) => new Vec3(Math.cos(turn) * out, y, Math.sin(turn) * out));
    return from.lerp(to, Math.abs(aside));
  };
  const point = new Vec3((rng() - 0.5) * wide * 0.3, long, (rng() - 0.5) * wide * 0.3);
  const positions: number[] = [];
  const colours: number[] = [];
  const uvs: number[] = [];
  const face = (shade: number, bright: number, corners: Vec3[]): void => {
    for (const p of corners) {
      const up = clamp(p.y / long, 0, 1);
      const pale = up ** 1.5 * 0.75;
      positions.push(p.x, p.y, p.z);
      colours.push((0.05 + 0.95 * pale) * bright, (0.3 + 0.8 * pale) * bright, (0.34 + 0.8 * pale) * bright);
      // (its glow: each face its own column of the glow's picture, its height the row)
      uvs.push(shade, 0.03 + 0.94 * up);
    }
  };
  for (let i = 0; i < sides; i++) {
    const n = (i + 1) % sides;
    const [foot, shoulder] = [wide * 0.36, wide * 0.5];
    const [a, b] = [at(i, BEVEL, foot, -long * 0.12), at(n, -BEVEL, foot, -long * 0.12)];
    const [c, d] = [at(i, BEVEL, shoulder, shoulders[i]), at(n, -BEVEL, shoulder, shoulders[n])];
    const [low, high] = [at(i, -BEVEL, foot, -long * 0.12), at(i, -BEVEL, shoulder, shoulders[i])];
    const [shade, bright] = [0.05 + rng() * 0.7, 0.55 + rng() * 0.75];
    face(shade, bright, [a, c, b, b, c, d]);
    face(Math.min(0.95, shade + 0.15), bright * 1.35, [c, point, d]);
    face(0.95, 2.1, [low, high, a, a, high, c]);
    face(0.95, 2.4, [high, point, c]);
  }
  const geometry = new Geometry();
  geometry.setAttribute('position', floats(positions, 3));
  geometry.setAttribute('color', floats(colours, 3));
  geometry.setAttribute('uv', floats(uvs, 2));
  geometry.computeVertexNormals();
  return geometry;
}
