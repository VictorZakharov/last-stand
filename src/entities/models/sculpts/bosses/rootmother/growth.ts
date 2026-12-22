// What grows on the Rootmother (m): her crown of low wide boughs, a plump bud at every tip; moss and ferns on her
// shoulders; moss, ivy, ferns and shelf fungi over her stump; and the thorned branches she throws.
import { Attribute, mergeGeometries, Vec3, type Geometry, type Node, type Vec3Tuple } from '../../../../../engine/api/index.ts';
import * as shapes from '../../../../../engine/api/shapes/index.ts';
import { clamp, mulberry } from '../../../../../util';
import { BodyForm } from '../../../form/bodyForm';
import { smooth } from '../../../form/cloth';
import { cordsOf, type Cord } from '../../../form/cords';
import { litAt } from '../../../form/eyes';
import { shelf, toned } from '../../../form/fungi';
import { sprigs } from '../../../form/moss';
import { placed, stood, tinted } from '../../../form/pieces';
import { mixed } from '../../../form/robes';
import { strand } from '../../../form/strand';
import { ellipsoid } from '../../../sdf';
import { lathe, noise3, scaleUV, taperTube } from '../../../shapes';
import { joined, type Cushion } from '../../barkhulk/growth';
import { branchTone } from './arms';
import { arched, broadLeaf, fern, ivyLeaf } from './leaves';
import { onBrow } from './head';
import { HEART_Y, HINGE, round, trunkAt, type RootmotherRig } from './rig';
import { rimAt } from './stump';
import { weathered } from './torso';
import { BUD, MOSS, MOSS_TIPS, WOOD, WOOD_PALE, WOOD_WARM } from './tones';

const GROWS = noise3(77);

/** the moss on her shoulders: where each cushion lies (her left's, the root's space) and its half sizes (m) */
const MANTLE: [at: Vec3Tuple, half: Vec3Tuple][] = [
  [[0.62, 4.82, -0.01], [0.25, 0.1, 0.24]], [[0.42, 4.87, -0.07], [0.2, 0.08, 0.17]], [[0.82, 4.68, 0.0], [0.13, 0.16, 0.22]],
  [[0.7, 4.7, 0.17], [0.17, 0.12, 0.1]], [[0.88, 4.5, -0.01], [0.08, 0.17, 0.17]], [[0.3, 4.91, -0.13], [0.14, 0.07, 0.12]],
  [[0.52, 4.76, 0.17], [0.14, 0.08, 0.08]], [[0.92, 4.34, 0.03], [0.05, 0.13, 0.1]],
];
/** her shoulders' ferns, rooted in the moss there: where each springs from, which way it leans (rad, from ahead round to
 *  her left), how far it's tipped out, and its length */
const SHOULDER_FERNS: { at: Vec3Tuple; turn: number; tip: number; long: number }[] = [
  { at: [0.62, 4.84, 0.1], turn: 0.35, tip: 0.12, long: 0.5 }, { at: [0.7, 4.82, 0.06], turn: 1.1, tip: 0.2, long: 0.54 },
  { at: [0.58, 4.86, 0.06], turn: -0.6, tip: 0.1, long: 0.46 }, { at: [0.74, 4.78, 0.0], turn: 1.9, tip: 0.3, long: 0.44 },
  { at: [0.66, 4.84, 0.08], turn: 0.7, tip: -0.02, long: 0.52 },
];
/** The moss on her shoulders, in her root's space. */
function mantle(): Geometry {
  const cushions = [1, -1].flatMap((side) => MANTLE.map(([[x, y, z], half]): Cushion => [[side * x, y, z], half]));
  return joined(cushions.map(([at, half]) => shapes.sphere(1, 9, 6).scale(...half).translate(...at)));
}
export const shoulderMoss = (origin: number): Geometry => tinted(mantle(), MOSS).translate(0, -origin, 0);
/** Its tufts, and the ferns that root in it, on her chest's joint `origin` up from the root's. */
export function onShoulders(origin: number): Geometry {
  const tufts = sprigs(mantle(), { count: 2200, long: 0.05, wide: 0.02, stand: 0.6, root: MOSS, tips: [MOSS, ...MOSS_TIPS.slice(0, 2)], seed: 23 });
  const fronds = [1, -1].flatMap((side) => SHOULDER_FERNS.map(({ at: [x, y, z], turn, tip, long }, i) => placed(
    toSky(arched(fern(long * (side > 0 ? 1 : 0.92 + 0.04 * i), 6, 2), long, 0.5).rotateX(tip)), [side * x, y, z], [0, side * turn, 0])));
  return joined([tufts, ...fronds]).translate(0, -origin, 0);
}

/** A bough of her crown (her left's, the head's space): its points, its thickness at its foot, and how it's grown: a stout
 *  one of strands, or a twig. */
interface Bough { points: Vec3Tuple[]; r: number }
const STOUT: Bough[] = [
  { points: [[0.15, 0.62, 0.19], [0.26, 0.7, 0.19], [0.42, 0.745, 0.13], [0.64, 0.73, 0.05], [0.86, 0.77, 0.0], [1.02, 0.9, -0.02]], r: 0.098 },
  { points: [[0.07, 0.66, 0.14], [0.14, 0.78, 0.12], [0.27, 0.89, 0.03], [0.36, 1.0, 0.0], [0.37, 1.18, -0.02]], r: 0.088 },
  { points: [[0.1, 0.52, -0.12], [0.2, 0.7, -0.18], [0.37, 0.84, -0.22], [0.5, 0.98, -0.26]], r: 0.07 },
];
/** the roots of her boughs, down over her forehead: from by her brow's middle up and aside into the crown (mm on her
 *  face, her left's), and where each goes in (the head's space, m) */
const RISING: { face: [number, number][]; into: Vec3Tuple[]; r: number }[] = [
  { face: [[2, 152], [3.5, 166], [7, 181], [12, 194]], into: [[0.09, 0.63, 0.2], [0.13, 0.72, 0.13]], r: 0.03 },
  { face: [[30, 172], [36, 179], [43, 186]], into: [[0.23, 0.63, 0.19], [0.3, 0.7, 0.16]], r: 0.036 },
];
const TWIGS: Bough[] = [
  { points: [[0.6, 0.695, 0.06], [0.72, 0.8, 0.12], [0.78, 0.95, 0.14]], r: 0.04 },
  { points: [[0.82, 0.755, 0.01], [0.98, 0.75, -0.05], [1.13, 0.79, -0.09]], r: 0.036 },
  { points: [[0.36, 0.7, 0.15], [0.5, 0.68, 0.24], [0.64, 0.7, 0.3]], r: 0.036 },
  { points: [[0.96, 0.85, -0.02], [1.1, 0.96, 0.02], [1.18, 1.06, 0.03]], r: 0.03 },
  { points: [[0.27, 0.84, 0.03], [0.19, 0.97, 0.05], [0.16, 1.1, 0.06]], r: 0.036 },
  { points: [[0.35, 0.97, 0.0], [0.49, 1.05, 0.06], [0.58, 1.19, 0.08]], r: 0.036 },
  { points: [[0.37, 0.84, -0.22], [0.54, 0.86, -0.3], [0.7, 0.93, -0.34]], r: 0.034 },
  { points: [[0.5, 0.98, -0.26], [0.6, 1.08, -0.26], [0.63, 1.2, -0.27]], r: 0.03 },
  { points: [[0.2, 0.7, -0.18], [0.14, 0.88, -0.24], [0.17, 1.03, -0.28]], r: 0.034 },
  { points: [[0.7, 0.72, 0.03], [0.78, 0.65, 0.1], [0.9, 0.64, 0.13]], r: 0.024 },
  { points: [[0.37, 1.08, -0.01], [0.28, 1.18, -0.06], [0.27, 1.27, -0.08]], r: 0.026 },
];
/** how high and how wide her crown is spread from where its boughs leave her head, and how far its tips are swept back
 *  (the head's space, m) */
const CROWN = { from: 0.5, high: 1.16, wide: 1.02, back: 0.24 };
/** her right side's a little otherwise: a mirror's would be antlers off a wall */
const ofSide = (side: 1 | -1) => ({ points, r }: Bough, i: number): Bough => ({
  r, points: points.map(([x, y, z], k): Vec3Tuple => (
    [side * x * CROWN.wide * (side > 0 ? 1 : 0.97 + 0.03 * (i % 3)),
      Math.min(y, CROWN.from) + Math.max(0, y - CROWN.from) * CROWN.high + (side > 0 ? 0 : 0.03 * k * Math.sin(i * 2.7 + 1)),
      z - CROWN.back * smooth(0.35, 1.2, Math.hypot(x, y - CROWN.from)) + (side > 0 ? 0 : 0.02 * k * Math.cos(i * 1.9))])),
});
const SIDES = [1, -1] as const;
/** The point nearest `at` on a bough's line. */
function nearestOn({ points }: Bough, at: Vec3): Vec3 {
  const ends = points.map((point) => new Vec3(...point));
  const near = ends.slice(1).map((to, i) => {
    const along = to.clone().sub(ends[i]);
    const share = clamp(at.clone().sub(ends[i]).dot(along) / along.lengthSq(), 0, 1);
    return ends[i].clone().addScaledVector(along, share);
  });
  return near.reduce((best, point) => (point.distanceTo(at) < best.distanceTo(at) ? point : best));
}
/** One side's boughs and its twigs, each twig moved onto the bough or the twig it grows from: her right side's are bent
 *  otherwise than her left's, and laid by the same numbers its twigs hung in the air. */
function boughsOf(side: 1 | -1): { stout: Bough[]; twigs: Bough[] } {
  const stout = STOUT.map(ofSide(side));
  const grown = [...stout];
  const twigs = TWIGS.map(ofSide(side)).map(({ points, r }): Bough => {
    const root = new Vec3(...points[0]);
    const moved = grown.map((bough) => nearestOn(bough, root))
      .reduce((best, point) => (point.distanceTo(root) < best.distanceTo(root) ? point : best)).sub(root);
    const twig = { r, points: points.map(([x, y, z]): Vec3Tuple => [x + moved.x, y + moved.y, z + moved.z]) };
    grown.push(twig);
    return twig;
  });
  return { stout, twigs };
}
/** The wood of her crown, on the head's joint. */
export function crownWood(): Geometry {
  const stout = SIDES.flatMap((side) => boughsOf(side).stout.map(({ points, r }, i): Cord => (
    { points, radii: points.map((_, k) => r * (k ? 1.12 - 0.82 * (k / (points.length - 1)) ** 1.3 : 0.6)), tone: i % 2 ? WOOD_PALE : WOOD,
      strands: 4, twist: 0.7 * side, depth: 0.26, rings: 4, sides: 3 })));
  const twigs = SIDES.flatMap((side) => boughsOf(side).twigs.map(({ points, r }): Cord => (
    { points, radii: points.map((_, k) => r * (1.05 - 0.75 * (k / (points.length - 1)) ** 1.3)), tone: WOOD_WARM, strands: 2, twist: 1,
      rings: 3, sides: 3 })));
  const rising = SIDES.flatMap((side) => RISING.map(({ face, into, r }, i): Cord => {
    const line = [...face.map(([x, y], k) => onBrow(x * (side > 0 ? 1 : 0.94), y + (side > 0 ? 0 : 3), k * 1.6 - 2.4)), ...into];
    return { points: line.map(([x, y, z]): Vec3Tuple => [side * x, y, z]), radii: line.map((_, k) => r * Math.min(1, 0.3 + 0.3 * k)),
      tone: i % 2 ? WOOD : WOOD_PALE, strands: 3, twist: 0.8 * side, depth: 0.24, rings: 3, sides: 3 };
  }));
  return cordsOf([...stout, ...rising, ...twigs], { tile: 0.42, tint: weathered });
}

/** where a bud stands and which way it points: at the tip of every bough */
function budsAt(): { at: Vec3; way: Vec3; size: number }[] {
  const random = mulberry(71);
  return SIDES.flatMap((side) => Object.values(boughsOf(side)).flat().map(({ points, r }) => {
    const [from, to] = points.slice(-2).map((at) => new Vec3(...at));
    const way = to.clone().sub(from).normalize();
    way.y += 0.35;
    return { at: to.addScaledVector(way.normalize(), -0.02), way, size: 0.44 + 3.6 * r + 0.16 * random() };
  }));
}
const BUD_SHAPE: [number, number][] = [[0.012, -0.01], [0.032, 0.015], [0.052, 0.062], [0.05, 0.11], [0.03, 0.156], [0.001, 0.186]];
/** Her buds, swollen and alight: at every tip of her crown. */
export const buds = (): Geometry => joined(budsAt().map(({ at, way, size }) => {
  const bud = toned(lathe(BUD_SHAPE, 8), ({ x, y, z }) => {
    // (the seams of its scales, a darker green)
    const seam = Math.max(0, Math.cos(Math.atan2(x, z) * 3 + y * 9)) ** 6;
    return mixed(mixed([0.2, 0.3, 0.03], BUD, smooth(0, 0.07, y)), [0.26, 0.42, 0.03], 0.55 * seam);
  });
  const { uv, position } = bud.attributes;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5, litAt(0.03 + 0.2 * smooth(0.0, 0.09, position.getY(i))));
  return stood(bud.scale(size, size, size), at.toArray() as Vec3Tuple, way.toArray() as Vec3Tuple);
}));
/** The two small leaves each bud opened from. */
export const crownLeaves = (): Geometry => joined(budsAt().flatMap(({ at, way, size }, i) => [0, 1].map((k) => {
  const turn = i * 1.3 + k * Math.PI;
  const out = new Vec3(Math.sin(turn), 0, Math.cos(turn));
  const tip = at.clone().addScaledVector(way, 0.075 * size).addScaledVector(out, 0.085 * size);
  return broadLeaf(at.clone().addScaledVector(way, -0.01), tip, way.clone().addScaledVector(out, -0.6), 2, 0.85, 1);
})));

/** The moss over her stump's rim, wherever it has taken: laid along the wall's top and hanging in tongues over its
 *  outside. */
export function rimMoss({ root, tree }: RootmotherRig): BodyForm {
  const form = new BodyForm(root, [tree]);
  form.size = 2.9;
  form.darkest = 0.55;
  const random = mulberry(37);
  const count = 40;
  for (let i = 0; i < count; i++) {
    const turn = HINGE + 0.1 + ((i + 0.5 * random()) / count) * (Math.PI * 2 - HINGE * 2 - 0.2);
    const taken = GROWS(Math.sin(turn) * 2.3 + 11, 1, Math.cos(turn) * 2.3 + 11);
    if (taken < 0.42) continue;
    const top = Math.min(3.27, rimAt(turn));
    const size = 0.12 + 0.08 * random();
    // (each in its own place on the wall: z out from the trunk)
    const on = form.on(tree as Node, i % 3 ? MOSS : MOSS_TIPS[1])
      .placed(round(turn, trunkAt(top), top).toArray() as Vec3Tuple, [0, turn, 0]);
    on.hide(ellipsoid(0, 0, -0.12, size * 1.25, 0.085, 0.2), 0.06);
    const drop = (0.1 + 0.34 * random() ** 1.5) * smooth(0.4, 0.62, taken);
    on.hide(strand([[0, 0.02, 0.0], [0.02, -drop * 0.5, 0.055], [0, -drop, 0.03]],
      [Math.min(size * 0.6, drop * 0.4 + 0.02), Math.min(size * 0.5, drop * 0.3 + 0.02), 0.03]), 0.05);
  }
  const tufts = noise3(8);
  form.lumps = (px, py, pz) => 0.035 * (0.5 - tufts(px * 17, py * 15, pz * 17));
  form.mottle = (px, py, pz, out) => {
    const light = 0.35 + 0.95 * tufts(px * 22 + 5, py * 16, pz * 22);
    out.set(light, light, light);
  };
  return form;
}

/** The roots her waist spreads into over the hollow's floor, out to the wall: with none, she hung over a bowl. */
export function hollowRoots(): Geometry {
  const random = mulberry(57);
  const count = 15;
  return cordsOf(Array.from({ length: count }, (_, i): Cord => {
    const turn = ((i + 0.6 * random()) / count) * Math.PI * 2;
    const bend = (random() - 0.5) * 0.7;
    const far = 1.25 + 0.4 * random();
    const at = (share: number, out: number, y: number): Vec3Tuple => round(turn + bend * share, out, y).toArray() as Vec3Tuple;
    const thick = 0.1 + 0.055 * random();
    return {
      points: [at(0, 0.42, 3.3), at(0.05, 0.53, 3.06), at(0.2, 0.7, 2.88), at(0.45, 0.72 + (far - 0.72) * 0.35, 2.84),
        at(0.75, 0.72 + (far - 0.72) * 0.7, 2.8), at(1, far, 2.84)],
      radii: [0.6, 0.9, 1, 0.85, 0.62, 0.25].map((share) => share * thick),
      tone: [WOOD, WOOD_WARM, WOOD_PALE][i % 3], strands: 3, twist: 0.5 * (i % 2 ? 1 : -1), rings: 2, sides: 3,
    };
  }), { tile: 0.5, shade: 0.09, dark: 0.85, tint: weathered });
}

/** `geometry` of the tree's space, carried into a door's. */
function onHinge(geometry: Geometry, side: 1 | -1): Geometry {
  const around = trunkAt(HEART_Y);
  return geometry
    .translate(-Math.sin(side * HINGE) * around, -HEART_Y, -Math.cos(side * HINGE) * around - 0.02)
    .rotateY(-side * HINGE);
}
/** The ivy down a door, on its hinge: at its outer edge, clear of the split her heart shows in. */
export const doorIvy = (side: 1 | -1): Geometry =>
  onHinge(ivyDown(0.305 * side, 3.1, side > 0 ? 2.5 : 1.7, 43 + side, 0.08), side);

/** Ivy hanging down the trunk at `turn` from `high` for `long` m: a column of broad leaves on one stem. */
function ivyDown(turn: number, high: number, long: number, seed: number, off = 0.06): Geometry {
  const random = mulberry(seed);
  const count = Math.round(long / 0.115);
  const at = (i: number): [Vec3, number] => {
    const y = high - (i / count) * long;
    const aside = turn + 0.028 * Math.sin(i * 0.55 + seed) + 0.018 * Math.sin(i * 1.3 + seed * 2);
    return [round(aside, trunkAt(y) + off, y), aside];
  };
  const stem = taperTube(Array.from({ length: count + 1 }, (_, i) => at(i)[0]), (t) => 0.014 * (1 - 0.5 * t), count + 2, 4);
  const leaves = Array.from({ length: Math.round(count * 1.15) }, (_, i) => {
    // (in clusters, bare stem between them)
    const down = clamp((i + random() + 1.4 * Math.sin(i * 1.05 + seed)) / (count * 1.15), 0, 1);
    const [where, aside] = at(down * count);
    const spread = (i % 2 ? 1 : -1) * (0.03 + 0.13 * random());
    const [across, out] = [new Vec3(Math.cos(aside), 0, -Math.sin(aside)), new Vec3(Math.sin(aside), 0, Math.cos(aside))];
    const leaf = where.addScaledVector(across, spread).addScaledVector(out, 0.02);
    const long = 0.09 + 0.2 * random() ** 1.6;
    const way = across.multiplyScalar((i % 2 ? 1 : -1) * (0.35 + 0.7 * random())).add(new Vec3(0, -0.8, 0)).addScaledVector(out, 0.28).normalize();
    const face = out.clone().multiplyScalar(1).add(new Vec3(random() - 0.5, 0.55, random() - 0.5).multiplyScalar(0.6));
    return ivyLeaf(leaf, way, face, long, down > 0.7 ? 2 : i % 2);
  });
  return joined([tinted(stem, MOSS), ...leaves]);
}
/** The ivy down her stump's sides and back. */
export const ivy = (): Geometry => joined(([
  [0.92, 2.95, 1.5], [1.6, 3.0, 2.0], [2.36, 2.9, 1.0], [3.1, 3.0, 2.2], [3.9, 2.95, 1.2], [4.66, 2.95, 1.9], [5.36, 2.95, 1.6],
] as const).map(([turn, high, long], i) => ivyDown(turn, high, long, 51 + i)));

/** `geometry` with its colours `by` as light. */
function dimmed(geometry: Geometry, by: number): Geometry {
  const colours = geometry.attributes.color.array as Float32Array;
  colours.forEach((share, i) => { colours[i] = share * by; });
  return geometry;
}
/** The shelf fungi on her stump, in threes. */
export const shelves = (): Geometry => joined(([[0.98, 1.15], [1.72, 0.95], [3.3, 1.25], [4.6, 1.2]] as const)
  .flatMap(([turn, y], k) => [0, 1, 2].map((i) => {
    const r = 0.17 - 0.03 * ((i + k) % 3);
    const [at, aside] = [y + i * 0.17, turn + (i % 2 ? 0.06 : -0.04)];
    const where = round(aside, trunkAt(at) - r * 0.15, at).toArray() as Vec3Tuple;
    return dimmed(shelf(r * 1.3), 0.85).scale(1, 0.62, 1).rotateY(i * 2).rotateX(0.12).rotateY(aside).translate(...where);
  })));

/** `leaves` shaded as what faces the sky and whoever looks: a frond's own faces turn half of it black. */
function toSky(leaves: Geometry): Geometry {
  const { normal, position } = leaves.attributes;
  const out = new Vec3();
  for (let i = 0; i < normal.count; i++) {
    out.set(normal.getX(i), Math.abs(normal.getY(i)) + 0.9, Math.abs(normal.getZ(i)) + 0.5).normalize();
    normal.setXYZ(i, out.x, out.y, out.z);
  }
  // (a face wound the other way from its light is drawn as its own back, and dark)
  const at = (i: number): Vec3 => new Vec3().fromBufferAttribute(position as Attribute, i);
  for (let i = 0; i < position.count; i += 3) {
    const faces = at(i + 1).sub(at(i)).cross(at(i + 2).sub(at(i)));
    if (faces.dot(out.fromBufferAttribute(normal as Attribute, i)) >= 0) continue;
    for (const { array, itemSize } of Object.values(leaves.attributes)) {
      for (let k = 0; k < itemSize; k++) {
        const [second, third] = [(i + 1) * itemSize + k, (i + 2) * itemSize + k];
        [array[second], array[third]] = [array[third], array[second]];
      }
    }
  }
  return leaves;
}
/** The ferns at her stump's foot, between her roots. */
export const ferns = (): Geometry => joined([0.33, 0.95, 1.6, 2.36, 3.12, 3.9, 4.65, 5.34, -0.33].flatMap((turn, k) => {
  const random = mulberry(80 + k);
  const front = Math.abs(turn) < 0.5;
  const from = round(turn, trunkAt(0.12) + (front ? 0.04 : 0), 0.06).toArray() as Vec3Tuple;
  const count = 4;
  return Array.from({ length: count }, (_, i) => {
    const fan = ((i + 0.5) / count - 0.5) * 2.9 + 0.3 * (random() - 0.5);
    const long = (front ? 0.55 : 0.66) + random() * 0.26;
    return placed(toSky(arched(fern(long, 7, 2), long, 0.4).rotateX(-0.05 + random() * 0.35).rotateZ(-fan)), from, [0, turn, 0]);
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
    parts.push(taperTube([from, from.clone().add(at(side * 0.18, 0.2, 0.04)), from.clone().add(at(side * 0.3, 0.45, 0.02))],
      (t) => 0.03 * (1 - t * 0.85), 4, 4));
  }
  for (let k = 0; k < 10; k++) {
    const turn = k * 2.4;
    const thorn = shapes.cone(0.022, 0.13, 3).translate(0, 0.065, 0);
    parts.push(placed(thorn, [Math.sin(turn) * 0.05, long * (0.12 + k * 0.08), Math.cos(turn) * 0.05],
      [Math.cos(turn) * 1.1, 0, -Math.sin(turn) * 1.1]));
  }
  const whole = scaleUV(mergeGeometries(parts.map((part) => (part.index ? part.toNonIndexed() : part)))!, 1, 4);
  return toned(whole, ({ x, y, z }) =>
    branchTone(smooth(0.05, 0.12, Math.hypot(x, z)) * 0.8 + 0.2 * Math.sin(y * 17) ** 2));
}

