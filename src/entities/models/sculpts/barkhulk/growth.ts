// What grows on the Barkhide Hulk (m): two boughs of antlers and a sapling on each shoulder in oak leaf, cushions of moss
// over its back and its shoulders, bracket fungi down its flank, ivy round its waist.
import { Attribute, Geometry, mergeGeometries, Vec3, type Vec3Tuple } from '../../../../engine/api/index.ts';
import * as shapes from '../../../../engine/api/shapes/index.ts';
import { mulberry } from '../../../../util';
import type { Tone } from '../../form/bodyForm';
import { shelf } from '../../form/fungi';
import { smooth } from '../../form/cloth';
import { sprigs } from '../../form/moss';
import { placed, stood, tinted } from '../../form/pieces';
import { platesOf } from '../../form/plates';
import { mixed } from '../../form/robes';
import { noise3, taperTube } from '../../shapes';
import { DARK, IVY, LEAVES, MOSS, MOSS_TIPS, PALE, WOOD } from './tones';

const flat = (geometry: Geometry): Geometry => (geometry.index ? geometry.toNonIndexed() : geometry);
export const joined = (parts: Geometry[]): Geometry => mergeGeometries(parts.map(flat))!;

/** the half widths down an oak leaf and an ivy leaf, shares of its length */
const OAK = [0.02, 0.07, 0.2, 0.22, 0.12, 0.28, 0.31, 0.17, 0.26, 0.23, 0.0];
export const POINTED = [0.02, 0.17, 0.26, 0.28, 0.22, 0.12, 0.0];
const IVY_LEAF = [0.1, 0.46, 0.4, 0.24, 0.34, 0.2, 0.0];

/** A lobed leaf `long` m along +y, folded along its midrib (`fold`: how far its edges lift) and curled back. */
function lobed(long: number, halves: number[], tone: Tone, curl: number, fold = 0.28): Geometry {
  const last = halves.length - 1;
  const positions: number[] = [];
  const colours: number[] = [];
  const index: number[] = [];
  halves.forEach((half, i) => {
    const t = i / last;
    for (const side of [-1, 0, 1]) {
      positions.push(side * half * long, t * long, Math.abs(side) * half * long * fold - curl * long * t * t);
      const light = side === 0 ? 1.25 : 0.82 + 0.3 * t;
      colours.push(...tone.map((share) => share * light));
    }
    if (i === last) return;
    for (const k of [0, 1]) {
      const a = i * 3 + k;
      index.push(a, a + 1, a + 3, a + 1, a + 4, a + 3);
    }
  });
  const leaf = new Geometry();
  leaf.setAttribute('position', new Attribute(new Float32Array(positions), 3));
  leaf.setAttribute('color', new Attribute(new Float32Array(colours), 3));
  leaf.setAttribute('uv', new Attribute(new Float32Array(halves.length * 6), 2));
  leaf.setIndex(index);
  return leaf;
}

/** A bough and what it carries: its wood, and its leaves. */
export interface Bough { wood: Geometry[]; leaves: Geometry[] }

export function boughs(lines: { points: Vec3Tuple[]; r: number; leaves: number }[], seed: number, halves = OAK, size = 0.105): Bough {
  const random = mulberry(seed);
  const grown: Bough = { wood: [], leaves: [] };
  for (const { points, r, leaves } of lines) {
    const line = points.map((point) => new Vec3(...point));
    const tube = taperTube(line, (t) => r * (1 - 0.68 * t) * (1 + 0.08 * Math.sin(t * 23 + seed)), points.length * 3, r > 0.03 ? 8 : 5);
    grown.wood.push(tinted(tube, r > 0.03 ? WOOD : PALE));
    const end = line[line.length - 1];
    const along = end.clone().sub(line[line.length - 2]).normalize();
    for (let i = 0; i < leaves; i++) {
      const at = end.clone().addScaledVector(along, -0.075 * (i / leaves) * (leaves > 3 ? 1.6 : 1));
      const way = along.clone().add(new Vec3((random() - 0.5) * 1.9, (random() - 0.25) * 0.9, (random() - 0.5) * 1.9));
      const long = size + random() * 0.04;
      const leaf = lobed(long, halves, LEAVES[Math.floor(random() * 4)], 0.1 + random() * 0.3);
      leaf.computeVertexNormals();
      grown.leaves.push(stood(leaf, at.toArray() as Vec3Tuple, way.toArray() as Vec3Tuple, random() * 6));
    }
  }
  return grown;
}

/** One antler (its left), on the head's joint. */
const ANTLER = (side: 1 | -1): Bough => {
  const on = ([x, y, z]: Vec3Tuple): Vec3Tuple => [x * side, y * (side > 0 ? 1.04 : 0.98), z];
  const main: Vec3Tuple[] = [[0.075, 0.14, -0.02], [0.17, 0.27, -0.045], [0.265, 0.4, -0.05], [0.35, 0.55, -0.08], [0.47, 0.67, -0.07]];
  return boughs([
    { points: main.map(on), r: 0.056, leaves: 6 },
    { points: [main[2], [0.36, 0.43, -0.02], [0.45, 0.5, 0.02]].map((p) => on(p as Vec3Tuple)), r: 0.021, leaves: 5 },
    { points: [main[3], [0.33, 0.65, -0.12], [0.35, 0.75, -0.16]].map((p) => on(p as Vec3Tuple)), r: 0.019, leaves: 5 },
    { points: [main[1], [0.2, 0.36, -0.12], [0.19, 0.43, -0.17]].map((p) => on(p as Vec3Tuple)), r: 0.018, leaves: 3 },
  ], side > 0 ? 3 : 8);
};
const ANTLERS = (): Bough[] => [ANTLER(1), ANTLER(-1)];
export const antlerWood = (): Geometry => joined(ANTLERS().flatMap(({ wood }) => wood));
export const antlerLeaves = (): Geometry => joined(ANTLERS().flatMap(({ leaves }) => leaves));

/** The sapling on a shoulder, on the shoulder's joint. */
const SAPLING = (halves = OAK, size = 0.105): Bough => boughs([
  { points: [[0.03, 0.12, -0.05], [0.05, 0.25, -0.07], [0.04, 0.36, -0.07]], r: 0.024, leaves: 5 },
  { points: [[0.045, 0.22, -0.065], [0.11, 0.29, -0.06], [0.15, 0.38, -0.07]], r: 0.014, leaves: 5 },
  { points: [[0.05, 0.25, -0.07], [-0.02, 0.32, -0.03], [-0.045, 0.39, -0.01]], r: 0.013, leaves: 4 },
], 15, halves, size);
export const saplingWood = (): Geometry => joined(SAPLING().wood);
export const saplingLeaves = (halves = OAK, size = 0.105): Geometry => joined(SAPLING(halves, size).leaves);

/** A cushion of moss: its middle and its half sizes. */
export type Cushion = [Vec3Tuple, Vec3Tuple];
const MANTLE: Cushion[] = [
  [[0.21, 0.33, -0.09], [0.17, 0.085, 0.17]], [[-0.21, 0.33, -0.09], [0.17, 0.085, 0.17]], [[0.02, 0.36, -0.2], [0.17, 0.09, 0.12]],
  [[0.15, 0.25, -0.235], [0.14, 0.13, 0.075]], [[-0.13, 0.24, -0.24], [0.15, 0.12, 0.075]],
];
const SHOULDER: Cushion[] = [[[0.015, 0.1, 0.02], [0.155, 0.085, 0.145]], [[0.09, 0.05, -0.07], [0.1, 0.1, 0.1]]];
const CROWN: Cushion[] = [[[0, 0.205, -0.02], [0.1, 0.034, 0.1]], [[0.01, 0.13, -0.115], [0.1, 0.08, 0.05]]];

const ragged = noise3(29);
/** `lobes`: how many lobes stand across a cushion, as moss heaps on a great body (none, a smooth one). */
const cushions = (list: Cushion[], lobes: number): Geometry => joined(list.map(([at, half], c) => {
  const lump = lobes ? shapes.sphere(1, 24, 15) : shapes.sphere(1, 13, 8);
  const { position } = lump.attributes;
  const cells = platesOf(2 / Math.max(1, lobes), 31 + c);
  const risen = (x: number, y: number, z: number): number => (lobes ? smooth(0, 0.62 / lobes, cells(x, y, z).off) : 1);
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    const swell = (0.82 + ragged(x * 2.4 + c * 9, y * 2.4, z * 2.4) * 0.4) * (0.84 + 0.16 * risen(x, y, z));
    position.setXYZ(i, x * half[0] * swell, y * half[1] * swell, z * half[2] * swell);
  }
  tinted(lump, MOSS);
  if (lobes) shadeLobes(lump, half, risen);
  lump.computeVertexNormals();
  return lump.translate(...at);
}));
/** Its lobes bright on their tops and dark between them. */
function shadeLobes(lump: Geometry, half: Vec3Tuple, risen: (x: number, y: number, z: number) => number): void {
  const { position, color } = lump.attributes;
  for (let i = 0; i < position.count; i++) {
    const place = [0, 1, 2].map((axis) => position.array[i * 3 + axis] / half[axis]);
    const long = Math.hypot(...place);
    const [x, y, z] = place.map((share) => share / long);
    color.setXYZ(i, ...mixed(mixed(MOSS, [0.02, 0.034, 0.004], 0.7), mixed(MOSS, MOSS_TIPS[0], 0.55 + 0.3 * y), risen(x, y, z)));
  }
}
/** Cushions and the sprigs standing on them, `long` m. */
export const mossy = (list: Cushion[], count: number, seed: number, long = 0.046, lobes = 0) => (): Geometry => {
  const ground = cushions(list, lobes);
  return joined([ground, sprigs(ground, { count, long, wide: long * 0.27, stand: 0.55, root: MOSS, tips: MOSS_TIPS, seed })]);
};
export const mantle = mossy(MANTLE, 1300, 5);
export const shoulderMoss = mossy(SHOULDER, 560, 9);
export const crownMoss = mossy(CROWN, 200, 13);

/** Brackets down its left flank (the chest's space). */
export const brackets = (): Geometry => joined(([
  [0.33, 0.0, 0.145, 0.085], [0.345, -0.09, 0.115, 0.074], [0.3, -0.165, 0.15, 0.062], [0.36, 0.05, 0.06, 0.052],
] as const).map(([x, y, z, r], i) => placed(shelf(r), [x, y, z], [z * 0.7, i * 2, -0.14])));

/** the roots across the hollow its sap glows in (the chest's space), the light behind them (bare, the sap was a flat disc): from, to, how thick (m) */
const CAGE: [Vec3Tuple, Vec3Tuple, number][] = [
  [[-0.104, 0.05, 0.226], [0.076, -0.175, 0.208], 0.0145], [[0.1, 0.055, 0.226], [-0.094, -0.13, 0.214], 0.0115],
  [[0.016, 0.09, 0.23], [0.04, -0.195, 0.204], 0.0085],
];

/** Those roots, each a tube of its own: thinner than its trunk's net is fine, they came out of it as black shards. */
export const cage = (): Geometry => joined(CAGE.map(([from, to, r], i) => {
  const at = (t: number): Vec3 => new Vec3(...[0, 1, 2].map((axis) => from[axis] + (to[axis] - from[axis]) * t) as Vec3Tuple);
  const sway = (t: number): Vec3 => at(t).add(new Vec3(0.012 * Math.sin(t * 5 + i * 2), 0, 0.02 * Math.sin(t * Math.PI)));
  return tinted(taperTube([0, 0.25, 0.5, 0.75, 1].map(sway), (t) => r * (1.25 - 0.4 * Math.sin(t * Math.PI)), 8, 6), WOOD);
}));

/** The ivy round its waist (the hips' space): a vine wound twice about it, leaves along it, a tail hanging over one hip. */
const RING = (turn: number, off: number, y: number): Vec3 => new Vec3(Math.sin(turn) * (0.262 + off), y, Math.cos(turn) * (0.212 + off));
export function vine(): Geometry {
  const round = (seed: number, y: number): Geometry => taperTube(Array.from({ length: 25 }, (_, i) => {
    const turn = (i / 24) * Math.PI * 2;
    return RING(turn, 0.018 + 0.008 * Math.sin(turn * 5 + seed), y + 0.02 * Math.sin(turn * 3 + seed));
  }), () => 0.0125, 34, 5);
  return joined([tinted(round(0, 0.135), DARK), tinted(round(2, 0.12), PALE)]);
}
/** An ivy leaf `long` m, hung at `at` with its face out the way `turn` (rad, from ahead towards its left) looks. */
export function ivyLeaf(at: Vec3, turn: number, long: number, random: () => number): Geometry {
  const out = new Vec3(Math.sin(turn), 0, Math.cos(turn));
  const leaf = lobed(long, IVY_LEAF, IVY[Math.floor(random() * 3)], 0.3, 0.6);
  // (hanging, its face out, each turned its own way: laid alike they took the light as one flat green shape)
  placed(leaf, [0, 0, 0], [Math.PI - 0.2 - random() * 0.75, (random() - 0.5) * 1.1, (random() - 0.5) * 1.7]).scale(-1, 1, 1);
  // Reflect before computing normals. Their direction follows the triangles after the mirror.
  leaf.computeVertexNormals();
  return leaf.rotateY(turn).translate(...at.addScaledVector(out, 0.012).toArray() as Vec3Tuple);
}

export function ivy(): Geometry {
  const random = mulberry(31);
  const leaves: Geometry[] = [];
  const grow = (at: Vec3, turn: number, long: number): void => { leaves.push(ivyLeaf(at, turn, long, random)); };
  for (let i = 0; i < 46; i++) {
    const turn = (i / 46) * Math.PI * 2 + random() * 0.15;
    grow(RING(turn, 0.04, 0.15 + (random() - 0.5) * 0.085), turn, 0.056 + random() * 0.034);
  }
  // (its tail over one hip: down the middle, it made a cross on its lap)
  for (let i = 0; i < 7; i++) grow(RING(1.2 + 0.07 * Math.sin(i * 2), 0.03 + 0.004 * i, 0.1 - i * 0.045), 1.2, 0.07 - i * 0.004);
  return joined(leaves);
}
