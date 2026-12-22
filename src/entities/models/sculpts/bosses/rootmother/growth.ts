// What grows on the Rootmother (m): her crown of wide boughs in bud, the pods and vines in her hanging moss, ferns and
// shelf fungi on her trunk, and moss, ivy, ferns and shelf fungi over her stump; and the thorned branches she throws.
import { mergeGeometries, Vec3, type Geometry, type Vec3Tuple } from '../../../../../engine/api/index.ts';
import * as shapes from '../../../../../engine/api/shapes/index.ts';
import { mulberry } from '../../../../../util';
import { smooth } from '../../../form/cloth';
import { litAt } from '../../../form/eyes';
import { shelf, toned } from '../../../form/fungi';
import { met } from '../../../form/laid';
import { sprigs } from '../../../form/moss';
import { placed, stood, tinted } from '../../../form/pieces';
import { mixed } from '../../../form/robes';
import { BodyForm } from '../../../form/bodyForm';
import { strand } from '../../../form/strand';
import { ellipsoid } from '../../../sdf';
import type { Field } from '../../../surfaceNets';
import { lathe, noise3, taperTube } from '../../../shapes';
import { boughs, ivyLeaf, joined, POINTED, type Cushion } from '../../barkhulk/growth';
import { MANTLE, type Rope } from './body';
import { grid } from './grid';
import { HEART_Y, HINGE, round, trunkAt, type RootmotherRig } from './rig';
import { rimAt } from './stump';
import { BUD, FERN, FERN_RIB, HIDE, HIDE_PALE, LEAF, LEAF_RIB, MOSS, MOSS_TIPS, POD, ROOT, ROOT_WORN } from './tones';

const GROWS = noise3(77);
/** the half widths down one of her vines' leaves, shares of its length */
const BROAD = [0.05, 0.3, 0.41, 0.42, 0.34, 0.2, 0.0];

/** A broad leaf from `base` to `tip`, its face out along `out`: folded along its midrib, its veins pale. */
function broadLeaf(base: Vec3, tip: Vec3, out: Vec3, tone: number, wide = 1, sides = 3): Geometry {
  const along = tip.clone().sub(base);
  const long = along.length();
  const across = along.clone().cross(out).normalize().multiplyScalar(-1);
  const face = across.clone().cross(along).normalize();
  if (face.dot(out) < 0) face.negate();
  const rows = BROAD.length - 1;
  return grid(sides * 2, rows, (col, row) => {
    const aside = (col - sides) / sides;
    const t = row / rows;
    const half = BROAD[row] * long * wide;
    // (its middle a groove, its sides swelling, its edges turned back)
    const off = Math.abs(aside);
    const swell = 0.045 * long * (Math.sin(Math.min(1, off * 1.3) * Math.PI * 0.62) - 1.5 * Math.max(0, off - 0.66))
      + 0.05 * long * Math.sin(t * Math.PI);
    const at = base.clone().addScaledVector(along, t).addScaledVector(across, aside * half)
      .addScaledVector(face, swell);
    const vein = Math.max(col === sides ? 1 : 0,
      0.42 * Math.max(0, Math.cos((t * 5 - Math.abs(aside) * 1.6) * Math.PI * 2)) ** 3);
    const shade = 0.42 + 0.95 * t - 0.25 * Math.abs(aside) ** 2;
    return { at, tone: mixed(LEAF[tone].map((share) => share * shade) as Vec3Tuple, LEAF_RIB, vein * 0.9) };
  });
}

/** A fern's frond `long` m along +y, its face to +z: leaflets in `pairs` either side of a pale rib, each toothed by its
 *  `teeth`, longest a third of the way up. */
function fern(long: number, pairs: number, teeth: number): Geometry {
  const shade = (t: number, by: number): Vec3Tuple => FERN.map((share) => share * by * (0.75 + 0.5 * t)) as Vec3Tuple;
  const rib = grid(1, 3, (col, row) => (
    { at: new Vec3((col - 0.5) * 0.026 * long * (1.2 - row / 3), (row / 3) * long * 0.98, 0.006 * long),
      tone: FERN_RIB }
  ));
  const leaflets = Array.from({ length: pairs * 2 }, (_, i) => {
    const side = i % 2 ? 1 : -1;
    const t = (Math.floor(i / 2) + 0.6 + 0.12 * side) / (pairs + 0.4);
    const size = long * 0.4 * Math.sin(Math.PI * (0.16 + 0.84 * t) ** 0.72) ** 0.8 + 0.03 * long;
    const lean = 0.95 - 0.35 * t;
    const [along, across] = [new Vec3(side * Math.sin(lean), Math.cos(lean), 0),
      new Vec3(Math.cos(lean), -side * Math.sin(lean), 0)];
    return grid(2, teeth, (col, row) => {
      const u = row / teeth;
      const notch = row % 2 ? 1 : 0.62;
      const half = (row === teeth ? 0 : 0.17 * size * (1 - 0.62 * u) * notch) * (col - 1);
      const at = new Vec3(0, t * long, 0).addScaledVector(along, u * size).addScaledVector(across, half);
      at.z = 0.12 * size * Math.sin(u * 2.4) - 0.16 * size * u * u - Math.abs(half) * 0.35;
      return { at, tone: col === 1 ? mixed(shade(t, 1.1), FERN_RIB, 0.55 * (1 - u)) : shade(t, 0.78 + 0.3 * u) };
    });
  });
  return joined([rib, ...leaflets]);
}
/** `geometry` along +y bent over to +z by `by` of its length. */
function arched(geometry: Geometry, long: number, by: number): Geometry {
  const { position } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const t = position.getY(i) / long;
    position.setXYZ(i, position.getX(i), position.getY(i) * (1 - by * 0.35 * t * t),
      position.getZ(i) + by * long * t * t);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** her shoulders' ferns, rooted in the moss there: where each springs from (her left's, the root's space), which way it
 *  leans (rad, from ahead round to her left), how far it's tipped out, and its length */
const SHOULDER_FERNS: { at: Vec3Tuple; turn: number; tip: number; long: number }[] = [
  { at: [0.46, 4.8, 0.02], turn: 0.5, tip: 0.75, long: 0.4 }, { at: [0.6, 4.8, -0.02], turn: 1.5, tip: 0.7, long: 0.46 },
  { at: [0.52, 4.8, -0.1], turn: 2.5, tip: 0.6, long: 0.42 }, { at: [0.36, 4.83, -0.1], turn: 3.4, tip: 0.8, long: 0.36 },
];
/** her shelf fungi: where each grows on her trunk (turn round her, height), and its reach (m) */
const TRUNK_SHELVES: [turn: number, y: number, r: number][] = [
  [1.25, 3.95, 0.12], [1.36, 4.07, 0.09], [1.18, 4.17, 0.07], [-1.5, 3.42, 0.11], [-1.38, 3.53, 0.08], [-2.3, 4.2, 0.11],
  [-2.42, 4.31, 0.08],
];
/** What grows on her trunk and her shoulders, on her chest's joint `origin` up from the root's: tufts over the moss,
 *  ferns in it, and shelf fungi up her sides. */
export function onTrunk(field: Field, origin: number): Geometry {
  const cushions = [1, -1].flatMap((side) => MANTLE.map(({ at: [x, y, z], half }): Cushion => [[side * x, y, z], half]));
  const fronds = [1, -1].flatMap((side) => SHOULDER_FERNS.map(({ at: [x, y, z], turn, tip, long }, i) => (
    placed(arched(fern(long * (side > 0 ? 1 : 0.92 + 0.05 * i), 6, 2), long, 0.55).rotateX(tip), [side * x, y, z],
      [0, side * turn, 0]))));
  const shelves = TRUNK_SHELVES.flatMap(([turn, y, r]) => {
    const middle = new Vec3(0, y, 0);
    const at = met(field, new Vec3(Math.sin(turn) * 0.95, y, Math.cos(turn) * 0.95), middle);
    if (!at) return [];
    at.addScaledVector(new Vec3(Math.sin(turn), 0, Math.cos(turn)), r * -0.3);
    // (half of it in the wood it grows from: stood off it, it was a parasol)
    return [shelf(r * 1.25).scale(1, 0.62, 1).rotateX(0.12).rotateY(turn).translate(...at.toArray() as Vec3Tuple)];
  });
  const lying = joined(cushions.map(([at, half]) => shapes.sphere(1, 10, 6).scale(...half).translate(...at)));
  const tufts = sprigs(lying, { count: 760, long: 0.075, wide: 0.02, stand: 0.7, root: MOSS, tips: MOSS_TIPS, seed: 23 });
  return joined([tufts, ...fronds, ...shelves]).translate(0, -origin, 0);
}

/** one bough of her crown (her left's, the head's space): its stem, forking low, and its branches */
const BOUGH: { points: Vec3Tuple[]; r: number; leaves: number }[] = [
  { points: [[0.06, 0.4, -0.03], [0.15, 0.58, -0.05], [0.33, 0.74, -0.04], [0.56, 0.83, 0.0], [0.79, 0.95, 0.0],
    [0.98, 1.13, -0.04]], r: 0.074, leaves: 4 },
  { points: [[0.04, 0.42, -0.07], [0.1, 0.68, -0.1], [0.19, 0.9, -0.12], [0.22, 1.1, -0.1], [0.33, 1.3, -0.12]],
    r: 0.062, leaves: 4 },
  { points: [[0.33, 0.74, -0.04], [0.44, 0.71, 0.1], [0.6, 0.75, 0.19], [0.7, 0.86, 0.21]], r: 0.034, leaves: 4 },
  { points: [[0.56, 0.83, 0.0], [0.75, 0.82, -0.08], [0.94, 0.85, -0.14], [1.07, 0.95, -0.16]], r: 0.034, leaves: 4 },
  { points: [[0.79, 0.95, 0.0], [0.82, 1.09, 0.05], [0.77, 1.23, 0.08]], r: 0.028, leaves: 3 },
  { points: [[0.19, 0.9, -0.12], [0.35, 0.99, -0.2], [0.48, 1.12, -0.24], [0.52, 1.27, -0.24]], r: 0.032, leaves: 4 },
  { points: [[0.1, 0.68, -0.1], [0.06, 0.87, -0.18], [0.1, 1.05, -0.24]], r: 0.028, leaves: 3 },
  { points: [[0.22, 1.1, -0.1], [0.12, 1.23, -0.06], [0.1, 1.33, -0.04]], r: 0.025, leaves: 3 },
  { points: [[0.15, 0.58, -0.05], [0.21, 0.64, 0.09], [0.31, 0.76, 0.15]], r: 0.026, leaves: 3 },
];
/** how much wider, taller and stouter her crown stands than its lines are drawn: from afar it says tree */
const CROWN = { wide: 1.32, tall: 1.2, stout: 1.15 };
const crownLines = (side: 1 | -1): typeof BOUGH => BOUGH.map(({ points, r, leaves }) => ({
  r: r * CROWN.stout, leaves: leaves + 2, points: points.map(([x, y, z]): Vec3Tuple => (
    [x * side * CROWN.wide, 0.4 + (y - 0.4) * CROWN.tall * (side > 0 ? 1.03 : 0.97), z * CROWN.wide])),
}));
const grown = [1, -1] as const;
export const crownWood = (): Geometry =>
  joined(grown.flatMap((side) => boughs(crownLines(side), side + 4, POINTED, 0.13).wood)
  .map((wood) => toned(wood, ({ x, y, z }) => mixed(HIDE, HIDE_PALE, 0.8 * Math.sin(y * 31 + x * 17 + z * 9) ** 2))));
export const crownLeaves = (): Geometry =>
  joined(grown.flatMap((side) => boughs(crownLines(side), side + 4, POINTED, 0.2).leaves));
/** The buds at her crown's tips, alight. */
export const buds = (): Geometry => joined(grown.flatMap((side) => crownLines(side).map(({ points }) => {
  const [from, to] = points.slice(-2).map((at) => new Vec3(...at));
  const way = to.clone().sub(from).normalize();
  const bud = lathe([[0.012, -0.012], [0.032, 0.012], [0.043, 0.04], [0.036, 0.07], [0.018, 0.094], [0.001, 0.104]], 6);
  const { uv, position } = toned(bud, ({ y }) => mixed([0.3, 0.36, 0.05], BUD, smooth(-0.01, 0.03, y))).attributes;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5, litAt(0.12 + 0.42 * smooth(-0.01, 0.05, position.getY(i))));
  return stood(bud.scale(0.68, 0.72, 0.68), to.toArray() as Vec3Tuple, way.toArray() as Vec3Tuple);
})));

/** A seed pod hanging on its stalk, its top at the origin. */
function pod(long: number): Geometry {
  const husk = toned(lathe([[0.001, -1], [0.1, -0.88], [0.2, -0.62], [0.2, -0.42], [0.1, -0.2],
    [0.03, -0.12]].map(([r, y]): [number, number] => [r * long, y * long]), 8),
    ({ x, z }) => mixed([0.16, 0.17, 0.03], POD, 0.5 + 0.5 * Math.cos(Math.atan2(x, z) * 8)));
  return joined([husk, tinted(taperTube([new Vec3(0, -0.14 * long, 0), new Vec3(0.012, 0.03, 0.005),
    new Vec3(0, 0.09, -0.03)], () => 0.007, 4, 4), MOSS_TIPS[0])]);
}

/** What grows in her moss, on its joint `origin` from the root's: tufts along every rope, pods, vines in leaf. */
export function inHair(ropes: Rope[], origin: Vec3): Geometry {
  const random = mulberry(29);
  const tufted = joined(ropes.map(({ points, r }) =>
    taperTube(points.map((at) => new Vec3(...at)), (t) => r * 1.04 * (1 - 0.6 * t * t), 12, 6)));
  const tufts = sprigs(tufted, { count: 1700, long: 0.062, wide: 0.017, stand: 0.7, root: MOSS, tips: MOSS_TIPS,
    seed: 31 });
  /** a place on rope `rope` (her left's first, from her brow round to her back, then her right's), `t` along it, on
   *  its outside */
  const on = (rope: number, t: number, off: number): { at: Vec3; out: Vec3 } => {
    // (numbered as for thirteen ropes a side)
    const { points, r } = ropes[Math.floor(rope * ropes.length / 26)];
    const at = new Vec3(...points[Math.round(t * (points.length - 1))]);
    const out = new Vec3(at.x, 0.05, at.z + 0.12).normalize();
    return { at: at.addScaledVector(out, r + off), out };
  };
  const grownIn: Geometry[] = [];
  for (const [rope, t] of [[1, 0.42], [5, 0.7], [9, 0.5], [13, 0.42], [17, 0.68], [21, 0.58]]) {
    const { at } = on(rope, t, 0.05);
    grownIn.push(placed(pod(0.13), at.toArray() as Vec3Tuple));
  }
  // vines down two of her ropes a side, leaves along them
  for (const rope of [3, 7, 11, 15, 19, 23]) {
    const line = Array.from({ length: 9 }, (_, i) => {
      const { at, out } = on(rope, 0.3 + i * 0.075, 0.015);
      return { at: at.add(new Vec3(0.045 * Math.sin(i * 1.9 + rope), 0, 0)), out };
    });
    grownIn.push(tinted(taperTube(line.map(({ at }) => at), () => 0.0065, 16, 4), MOSS_TIPS[0]));
    line.forEach(({ at, out }, i) => {
      if (i % 2 === 0) return;
      const tip = at.clone().add(new Vec3((random() - 0.5) * 0.16, -0.1 + random() * 0.06, 0))
        .addScaledVector(out, 0.07);
      grownIn.push(broadLeaf(at, tip, out, 2, 0.8, 1));
    });
  }
  return joined([tufts, ...grownIn]).translate(-origin.x, -origin.y, -origin.z);
}

/** The moss over her stump's rim, wherever it has taken: laid along the wall's top and hanging in tongues over its
 *  outside, one coat of it in her hair's own moss. */
export function rimMoss({ root, tree }: RootmotherRig): BodyForm {
  const form = new BodyForm(root, [tree]);
  form.size = 2.9;
  form.darkest = 0.6;
  const random = mulberry(37);
  const count = 44;
  for (let i = 0; i < count; i++) {
    const turn = HINGE + 0.08 + ((i + 0.5 * random()) / count) * (Math.PI * 2 - HINGE * 2 - 0.14);
    const taken = GROWS(Math.sin(turn) * 2.3 + 11, 1, Math.cos(turn) * 2.3 + 11);
    if (taken < 0.34) continue;
    const top = Math.min(3.27, rimAt(turn));
    const size = 0.13 + 0.09 * random();
    // (each in its own place on the wall: z out from the trunk)
    const on = form.on(tree, i % 3 ? MOSS : MOSS_TIPS[1]).placed(round(turn, trunkAt(top), top).toArray() as Vec3Tuple,
      [0, turn, 0]);
    on.hide(ellipsoid(0, 0, -0.12, size * 1.25, 0.085, 0.2), 0.06);
    const drop = (0.1 + 0.42 * random() ** 1.5) * smooth(0.34, 0.6, taken);
    on.hide(strand([[0, 0.02, 0.0], [0.02, -drop * 0.5, 0.055], [0, -drop, 0.03]], [Math.min(size * 0.6, drop * 0.4 + 0.02), Math.min(size * 0.5, drop * 0.3 + 0.02), 0.03]), 0.05);
  }
  const tufts = noise3(8);
  form.lumps = (px, py, pz) => 0.035 * (0.5 - tufts(px * 17, py * 15, pz * 17));
  form.mottle = (px, py, pz, out) => {
    const light = 0.3 + 1.3 * tufts(px * 22 + 5, py * 16, pz * 22);
    out.set(light, light, light);
  };
  return form;
}
/** The ivy down a door, on its hinge. */
export const doorIvy = (side: 1 | -1): Geometry =>
  onHinge(joined([ivyDown(0.25 * side, 3.1, 1.25, 43 + side, 0.07), ivyDown(0.13 * side, 3.12, 0.4, 47 + side, 0.07)]),
    side);
/** `geometry` of the tree's space, carried into a door's. */
function onHinge(geometry: Geometry, side: 1 | -1): Geometry {
  const around = trunkAt(HEART_Y);
  return geometry
    .translate(-Math.sin(side * HINGE) * around, -HEART_Y, -Math.cos(side * HINGE) * around - 0.02)
    .rotateY(-side * HINGE);
}

/** `leaf` in a green of its own: older and darker by the stem's foot, young and yellower at its end, no two alike
 *  (in one green, its leaves were cut-outs of paper). */
function shaded(leaf: Geometry, young: number, random: () => number): Geometry {
  const colours = leaf.attributes.color.array as Float32Array;
  const light = (0.5 + 1.1 * random()) * (0.8 + 0.8 * young);
  const warm = 0.9 + 1.5 * young * random();
  // (paler down each leaf's middle, darker out at its edges)
  for (let i = 0; i < colours.length; i += 3) {
    colours[i] *= light * warm * 1.5;
    colours[i + 1] *= light * 1.15;
    colours[i + 2] *= light * 0.8;
  }
  return leaf;
}

/** Ivy hanging down the trunk at `turn` from `high` for `long` m: a mat of it at its top, a stem or two at its end. */
function ivyDown(turn: number, high: number, long: number, seed: number, off = 0.05): Geometry {
  const random = mulberry(seed);
  const count = Math.round(long / 0.115);
  const at = (i: number): [Vec3, number] => {
    const y = high - (i / count) * long;
    const aside = turn + 0.05 * Math.sin(i * 0.55 + seed) + 0.03 * Math.sin(i * 1.3 + seed * 2);
    return [round(aside, trunkAt(y) + off, y), aside];
  };
  const stem = taperTube(Array.from({ length: count + 1 }, (_, i) => at(i)[0]), (t) => 0.013 * (1 - 0.5 * t),
    count + 2, 4);
  const leaves = Array.from({ length: Math.round(count * 1.9) }, (_, i) => {
    // (most of them near its top, spread wide there)
    const down = random() ** 1.5;
    const [where, aside] = at(down * count);
    const spread = 0.05 + 0.24 * (1 - down) ** 2;
    const leaf = ivyLeaf(where.addScaledVector(new Vec3(Math.cos(aside), 0, -Math.sin(aside)),
      (i % 2 ? 1 : -1) * spread * random()), aside, (0.1 + random() * 0.12) * (1.1 - 0.35 * down), random);
    return shaded(leaf, down, random);
  });
  return joined([tinted(stem, MOSS), ...leaves]);
}
/** The ivy down her stump's sides and back. */
export const ivy = (): Geometry => joined(([
  [0.86, 2.95, 1.15], [1.04, 2.9, 0.55], [1.66, 3.0, 2.1], [2.3, 2.9, 0.8], [3.06, 3.0, 2.3], [3.24, 2.95, 1.0],
  [4.6, 3.0, 0.9], [4.76, 2.95, 1.9], [5.42, 2.95, 1.0],
] as const).map(([turn, high, long], i) => ivyDown(turn, high, long, 51 + i)));

/** `geometry` with its colours `by` as light. */
function dimmed(geometry: Geometry, by: number): Geometry {
  const colours = geometry.attributes.color.array as Float32Array;
  colours.forEach((share, i) => { colours[i] = share * by; });
  return geometry;
}
/** The shelf fungi on her stump, in threes. */
export const shelves = (): Geometry =>
  joined(([[0.94, 1.15], [1.62, 0.95], [3.1, 1.25], [4.66, 1.2]] as const).flatMap(([turn, y], k) => (
  [0, 1, 2].map((i) => {
    const r = 0.17 - 0.03 * ((i + k) % 3);
    const [at, aside] = [y + i * 0.17, turn + (i % 2 ? 0.06 : -0.04)];
    const where = round(aside, trunkAt(at) - r * 0.25, at).toArray() as Vec3Tuple;
    return dimmed(shelf(r * 1.3), 0.62).scale(1, 0.62, 1).rotateY(i * 2).rotateX(0.12).rotateY(aside).translate(...where);
  })
)));

/** The ferns at her stump's foot, between her roots. */
export const ferns = (): Geometry => joined([0.42, 0.93, 1.6, 2.36, 3.12, 3.9, 4.65, 5.38, -0.42].flatMap((turn, k) => {
  const random = mulberry(80 + k);
  const from = round(turn, trunkAt(0.12) - 0.02, 0.06).toArray() as Vec3Tuple;
  const count = Math.abs(turn) < 0.5 ? 3 : 5;
  return Array.from({ length: count }, (_, i) => {
    const aside = turn + ((i + 0.5) / count - 0.5) * 1.9;
    return placed(arched(fern(0.6 + random() * 0.3, 6, 1), 0.75, 0.5).rotateX(0.3 + random() * 0.35), from,
      [0, aside, 0]);
  });
}));

/**
 * A thorned branch, its butt at the joint, its tip `long` m up its +y: a shaft bending a little, two forks, thorns
 * along it pointing out and forward. Kept lean (some 200 triangles): she holds seven.
 */
export function branch(long: number): Geometry {
  const at = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);
  const parts = [taperTube([at(0, 0, 0), at(0.04, long * 0.35, 0.02), at(-0.03, long * 0.7, 0), at(0.01, long, 0.01)],
    (t) => 0.075 * (1 - t * 0.8), 8, 5)];
  for (const [share, side] of [[0.42, 1], [0.66, -1]] as const) {
    const from = at(0, long * share, 0);
    parts.push(taperTube([from, from.clone().add(at(side * 0.18, 0.2, 0.04)),
      from.clone().add(at(side * 0.3, 0.45, 0.02))], (t) => 0.03 * (1 - t * 0.85), 4, 4));
  }
  for (let k = 0; k < 10; k++) {
    const turn = k * 2.4;
    const thorn = shapes.cone(0.022, 0.13, 3).translate(0, 0.065, 0);
    parts.push(placed(thorn, [Math.sin(turn) * 0.05, long * (0.12 + k * 0.08), Math.cos(turn) * 0.05],
      [Math.cos(turn) * 1.1, 0, -Math.sin(turn) * 1.1]));
  }
  const whole = mergeGeometries(parts.map((part) => (part.index ? part.toNonIndexed() : part)))!;
  return toned(whole, ({ x, y, z }) =>
    mixed(ROOT, ROOT_WORN, smooth(0.05, 0.12, Math.hypot(x, z)) * 0.8 + 0.2 * Math.sin(y * 17) ** 2));
}
