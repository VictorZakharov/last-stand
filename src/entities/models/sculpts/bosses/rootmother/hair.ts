// The Rootmother's hair (m, the root's space): moss hanging from her head in long ropes, each clad in needles as a fir's
// bough is, down either side of her face, over her shoulders and down her back into the hollow; a cap of it on her
// head, sprigs of leaves in it and pale seed pods.
import { Attribute, Geometry, Vec3, type Vec3Tuple } from '../../../../../engine/api/index.ts';
import * as shapes from '../../../../../engine/api/shapes/index.ts';
import { mulberry } from '../../../../../util';
import type { Tone } from '../../../form/bodyForm';
import { smooth } from '../../../form/cloth';
import { toned } from '../../../form/fungi';
import { sprigs } from '../../../form/moss';
import { stood, tinted } from '../../../form/pieces';
import { mixed } from '../../../form/robes';
import { smoothed } from '../../../form/strand';
import { lathe, taperTube } from '../../../shapes';
import { joined } from '../../barkhulk/growth';
import { CHIN, MM, WIDE } from './head';
import { broadLeaf } from './leaves';
import { HAIR, HAIR_TIPS, MOSS, MOSS_TIPS, POD, ROPE, ROPE_ENDS } from './tones';

/** her head's joint as she's laid */
export const HEAD_AT: Vec3Tuple = [0, 5.34, 0.06];
/** the middle of her skull and its half sizes, with the moss lying on it */
const SKULL = {
  at: [0, HEAD_AT[1] + CHIN[1] + 146 * MM, HEAD_AT[2] + CHIN[2] - 8 * MM] as Vec3Tuple,
  half: [80 * MM * WIDE, 92 * MM, 98 * MM] as Vec3Tuple,
};
/** A point on her skull towards (x, y, z), `off` of its half sizes out. */
function onSkull(x: number, y: number, z: number, off = 1): Vec3Tuple {
  const long = Math.hypot(x, y, z);
  return [x, y, z].map((part, axis) => SKULL.at[axis] + (part / long) * SKULL.half[axis] * off) as Vec3Tuple;
}

/** A rope of her hair: its points from her head to its end and how thick it is (m). */
export interface Rope { points: Vec3Tuple[]; r: number }
/** the ropes a side, and in how many layers they lie */
const ROPES = 26;
/** where a rope hangs once it's off her head: the first of a side (before her ear) and the last (down her back) */
const FALLS: [front: Vec3Tuple, back: Vec3Tuple][] = [
  [[0.47, 5.2, 0.2], [0.02, 5.3, -0.56]], [[0.6, 4.92, 0.19], [0.03, 4.84, -0.74]],
  [[0.54, 4.42, -0.42], [0.04, 4.36, -0.82]], [[0.46, 3.88, -0.54], [0.05, 3.76, -0.84]], [[0.36, 3.3, -0.58], [0.05, 3.2, -0.82]],
];
/** Her hair's ropes, her left's first, each side from her temple round to the back. */
export function ropesOf(): Rope[] {
  return [1, -1].flatMap((side) => {
    const random = mulberry(19);
    return Array.from({ length: ROPES }, (_, i): Rope => {
    const share = i / (ROPES - 1);
    // (two in three lie over their neighbours, further out and shorter)
    const layer = (i * 2) % 3 / 2;
    const turn = 1.02 + share * 2.12;
    const from = [side * (0.56 - 0.5 * share), 0.82, 0.46 - 0.98 * share];
    // (off the back of her head before it turns in under it: followed to her nape, her hair had a waist)
    const to = [side * Math.sin(turn), -0.45 + 0.5 * smooth(0.2, 0.7, share), Math.cos(turn) + 0.06];
    const lying = [0, 0.33, 0.68, 1].map((t): Vec3Tuple => {
      const [x, y, z] = [0, 1, 2].map((axis) => from[axis] + (to[axis] - from[axis]) * t);
      return onSkull(x, y, z, 1.01 + 0.13 * layer * Math.min(1, t * 1.6));
    });
    // (those before her ears end on her shoulders; the rest fall to her hips, each to a length of its own)
    const long = Math.min(1.2 + share * 9 + random() * 1.6, layer ? 1.6 + random() * 3.2 : 9);
    const hang = FALLS.slice(0, Math.min(5, Math.max(2, Math.ceil(long)))).map(([front, back], k): Vec3Tuple => {
      const [x, y, z] = front.map((at, axis) => at + (back[axis] - at) * share);
      const loose = (random() - 0.5) * 0.2 * Math.min(1, 0.4 + k * 0.4);
      return [side * (x + layer * 0.07 + loose), y + (k > 3 ? random() * 0.3 : 0), z - layer * 0.1 + (random() - 0.5) * 0.16];
    });
    const r = 0.04 + random() * 0.018 + 0.008 * layer;
    const [endX, endY, endZ] = hang[hang.length - 1];
    hang.push([endX * 1.06, endY - 0.14 - random() * 0.16, endZ - 0.06]);
    return { points: smoothed([...lying, ...hang], 3), r };
    });
  });
}

/** where on a rope its hanging part begins: what lies on her head stays with it, the rest swings */
export const LYING = 10;
/** the needles' map on a rope: the metres of it a tile covers, and its tiles round it */
const CLAD = { along: 0.2, around: 4 };
/** A rope grows as tufts one out of another, as a fir's bough does: how long one is (m), and how thick, how lit and how
 *  far aside its three rings are, from where it stands out over the last down to its end, in the next one's shade. (An
 *  even rope, however rough its map, was a snake.) */
const TUFT = { long: 0.34, thick: [1.42, 1.06, 0.56], lit: [1.15, 0.85, 0.2], aside: [0.5, 0.3, 0] };
/** A rope's own length between two of its points as a tube of tufts, its map's needles down it. */
function tube({ points, r }: Rope, from: number, to: number, own: number, sides = 5): Geometry {
  const part = points.slice(from, to + 1);
  const last = points.length - 1;
  const line = part.map((at) => new Vec3(...at));
  const long = line.reduce((sum, at, i) => (i ? sum + at.distanceTo(line[i - 1]) : 0), 0);
  const rings = 3 * Math.max(1, Math.round(long / (TUFT.long * (0.85 + 0.3 * ((own * 0.37) % 1)))));
  const ringAt = (t: number): number => (Math.round(t * rings) + own) % 3;
  const radius = (t: number): number => {
    const whole = (from + t * (part.length - 1)) / last;
    return r * (0.8 + 0.34 * smooth(0, 0.3, whole)) * (1 - 0.72 * smooth(0.72, 1, whole)) * TUFT.thick[ringAt(t)];
  };
  const rope = taperTube(line, radius, rings, sides);
  const { uv, position, normal } = rope.attributes;
  // (dark on the side it turns to its neighbours and to her: lit all round, the ropes ran together)
  const colours = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    const share = (from + uv.getY(i) * (part.length - 1)) / last;
    const away = new Vec3(position.getX(i), 0, position.getZ(i) - 0.02).normalize();
    const out = new Vec3().fromBufferAttribute(normal as Attribute, i);
    const ring = ringAt(uv.getY(i));
    const shown = (0.05 + 0.95 * smooth(0.1, 0.95, out.dot(away) + 0.3 * Math.max(0, out.y))) * TUFT.lit[ring];
    // (each hung a little to a side of its own)
    const aside = Math.sin(Math.round(uv.getY(i) * rings) * 2.4 + own * 1.9) * TUFT.aside[ring] * r * smooth(0, 0.12, uv.getY(i)) * smooth(1, 0.88, uv.getY(i));
    position.setXYZ(i, position.getX(i) + away.z * aside, position.getY(i), position.getZ(i) - away.x * aside);
    const tone = mixed(ROPE, ROPE_ENDS, 0.75 * share + 0.25 * Math.sin(own * 2.3));
    for (let axis = 0; axis < 3; axis++) colours[i * 3 + axis] = tone[axis] * shown;
    uv.setXY(i, own * 0.37 + uv.getX(i) * CLAD.around, own * 0.21 + (uv.getY(i) * long) / CLAD.along);
  }
  rope.setAttribute('color', new Attribute(colours, 3));
  return rope;
}
/** The needles that stand off a rope between two of its points, past those its map draws on it: a ring of them every
 *  few centimetres, each lying down the rope and off it at its tip, each ring turned half a needle on the last. */
function needled({ points, r }: Rope, from: number, to: number, seed: number): Geometry {
  const random = mulberry(seed);
  const positions: number[] = [];
  const normals: number[] = [];
  const colours: number[] = [];
  const index: number[] = [];
  const last = points.length - 1;
  let [walked, ring] = [0, 0];
  for (let i = from; i < to; i++) {
    const [a, b] = [new Vec3(...points[i]), new Vec3(...points[i + 1])];
    const way = b.clone().sub(a);
    const long = way.length();
    way.normalize();
    const across = new Vec3(way.z, 0, -way.x).addScaledVector(way, 0);
    if (across.lengthSq() < 1e-4) across.set(1, 0, 0);
    across.addScaledVector(way, -across.dot(way)).normalize();
    const up = new Vec3().crossVectors(way, across);
    for (; walked < long; walked += NEEDLES.every, ring++) {
      const whole = (i + walked / long) / last;
      const thick = r * (0.72 + 0.4 * smooth(0, 0.3, whole)) * (1 - 0.6 * smooth(0.75, 1, whole));
      for (let k = 0; k < NEEDLES.around; k++) {
        const turn = ((k + 0.5 * (ring % 2) + 0.3 * (random() - 0.5)) / NEEDLES.around) * Math.PI * 2;
        const out = across.clone().multiplyScalar(Math.cos(turn)).addScaledVector(up, Math.sin(turn));
        const side = new Vec3().crossVectors(way, out);
        const size = NEEDLES.long * (0.8 + 0.4 * random()) * (0.75 + 0.25 * thick / r);
        const root = a.clone().addScaledVector(way, walked).addScaledVector(out, thick * 0.62);
        const middle = root.clone().addScaledVector(way, size * 0.45).addScaledVector(out, thick * 0.42 + size * 0.1);
        const tip = root.clone().addScaledVector(way, size).addScaledVector(out, thick * 0.4 + size * (0.16 + 0.24 * random()));
        // (dark on the side it turns to its neighbours and to her: lit all round, the ropes ran together)
        const away = new Vec3(root.x, 0, root.z).normalize();
        const shown = 0.12 + 0.88 * smooth(-0.1, 0.85, out.dot(away));
        const pale = HAIR_TIPS[Math.floor(random() * HAIR_TIPS.length)].map((share) => share * shown) as Tone;
        const half = NEEDLES.wide / 2 * (0.8 + 0.4 * random());
        const n = positions.length / 3;
        const put = (at: Vec3, aside: number, tone: readonly number[]): void => {
          at = at.clone().addScaledVector(side, aside * half).addScaledVector(out, -Math.abs(aside) * half * 0.55);
          positions.push(at.x, at.y, at.z);
          const lit = out.clone().addScaledVector(side, aside * 0.55).addScaledVector(way, -0.15).normalize();
          normals.push(lit.x, lit.y, lit.z);
          colours.push(tone[0], tone[1], tone[2]);
        };
        put(root, 0, HAIR);
        put(middle, -1, mixed(HAIR, pale, 0.45));
        put(middle, 1, mixed(HAIR, pale, 0.45));
        put(tip, 0, pale);
        index.push(n, n + 2, n + 1, n + 1, n + 2, n + 3);
      }
    }
    walked -= long;
  }
  const geometry = new Geometry();
  geometry.setAttribute('position', new Attribute(new Float32Array(positions), 3));
  geometry.setAttribute('normal', new Attribute(new Float32Array(normals), 3));
  geometry.setAttribute('color', new Attribute(new Float32Array(colours), 3));
  geometry.setAttribute('uv', new Attribute(new Float32Array((positions.length / 3) * 2), 2));
  geometry.setIndex(index);
  return geometry;
}
/** a rope's needles: the metres from one ring of them to the next, how many in a ring, each one's length and width (m) */
const NEEDLES = { every: 0.3, around: 3, long: 0.16, wide: 0.034 };
/** The moss on her crown and her brow: cushions, over her hair's roots and round her boughs'. */
const CAP: [way: Vec3Tuple, size: number][] = [
  // (along her hairline, over her brow)
  [[0.13, 0.54, 0.86], 0.046], [[-0.14, 0.54, 0.86], 0.05], [[0.3, 0.5, 0.8], 0.062], [[-0.31, 0.5, 0.8], 0.06],
  [[0.47, 0.43, 0.75], 0.066], [[-0.48, 0.43, 0.75], 0.066], [[0.62, 0.33, 0.68], 0.066], [[-0.62, 0.33, 0.68], 0.066],
  [[0.74, 0.2, 0.6], 0.062], [[-0.74, 0.2, 0.6], 0.062], [[0.82, 0.04, 0.54], 0.058], [[-0.82, 0.04, 0.54], 0.058],
  [[0.86, -0.14, 0.5], 0.046], [[-0.86, -0.14, 0.5], 0.046], [[0.86, -0.34, 0.46], 0.042], [[-0.86, -0.34, 0.46], 0.042],
  // (up from her brow's middle her own wood shows, a peak between two sides of it)
  [[0.5, 0.56, 0.66], 0.05], [[-0.52, 0.56, 0.66], 0.052], [[0.36, 0.72, 0.62], 0.06], [[-0.36, 0.72, 0.62], 0.062],
  [[0.6, 0.42, 0.6], 0.045], [[-0.6, 0.42, 0.6], 0.045], [[0.2, 0.88, 0.56], 0.06], [[-0.2, 0.88, 0.56], 0.06],
  // (its edge down her temples, before her hair)
  [[0.74, 0.42, 0.56], 0.044], [[-0.74, 0.42, 0.56], 0.044], [[0.86, 0.22, 0.46], 0.05], [[-0.86, 0.22, 0.46], 0.05],
  [[0.9, 0.0, 0.4], 0.045], [[-0.9, 0.0, 0.4], 0.045], [[0.42, 0.6, 0.72], 0.035], [[-0.42, 0.6, 0.72], 0.035],
  [[0, 1, 0.38], 0.08], [[0.3, 1, 0.3], 0.09], [[-0.3, 1, 0.3], 0.09],
  [[0, 1, 0.12], 0.12], [[0.3, 1, 0.2], 0.12], [[-0.3, 1, 0.22], 0.12], [[0, 1, -0.2], 0.14], [[0.4, 0.95, -0.2], 0.12],
  [[-0.4, 0.95, -0.2], 0.12], [[0.68, 0.62, 0.42], 0.075], [[-0.68, 0.62, 0.42], 0.075], [[0.84, 0.36, 0.34], 0.066],
  [[-0.84, 0.36, 0.34], 0.066], [[0, 0.8, -0.7], 0.15], [[0.92, 0.1, 0.22], 0.066], [[-0.92, 0.1, 0.22], 0.066],
];
function cushion([way, size]: typeof CAP[number]): Geometry {
  return shapes.sphere(1, 7, 4).scale(size * 1.15, size * 0.62, size * 1.05).translate(...onSkull(...way, 0.97));
}

/** `geometry` of the root's space, in her head's joint's. */
const inHead = (geometry: Geometry): Geometry => geometry.translate(-HEAD_AT[0], -HEAD_AT[1], -HEAD_AT[2]);
/** What of her hair lies on her head, in its joint's space. */
export const onHead = (): Geometry => inHead(joined(ropesOf().map((rope, i) => tube(rope, 0, LYING, i, 4))));
/** The moss on her crown, and its tufts. */
export const cap = (): Geometry => inHead(tinted(joined(CAP.map(cushion)), MOSS));
export const capTufts = (): Geometry => inHead(sprigs(joined(CAP.map(cushion)),
  { count: 1250, long: 0.038, wide: 0.016, stand: 0.6, root: MOSS, tips: [MOSS, ...MOSS_TIPS.slice(0, 2)], seed: 33 }));

/** A seed pod, its stalk at the origin, along +y: plump, ribbed, pale. */
export const pod = (long: number): Geometry => toned(
  lathe(([[0.03, 0], [0.15, 0.17], [0.2, 0.45], [0.13, 0.8], [0.001, 1]] as const)
    .map(([r, y]): [number, number] => [r * long, y * long]), 5),
  ({ x, y, z }) => mixed(mixed([0.34, 0.33, 0.09], POD, smooth(0, 0.5 * long, y)), [0.75, 0.58, 0.34],
    0.5 * Math.max(0, Math.cos(Math.atan2(x, z) * 5)) ** 2),
);

/** Sprigs in her hair: which rope (a side's, from her temple back), how far along it, and how large. */
const SPRAYS: [rope: number, along: number, size: number, pods: number][] = [
  [0, 0.36, 0.62, 5], [1, 0.62, 0.62, 0], [2, 0.75, 0.62, 3], [7, 0.48, 0.65, 3], [10, 0.68, 0.72, 0], [12, 0.52, 0.62, 3], [14, 0.8, 0.62, 3],
  [17, 0.6, 0.7, 0], [20, 0.45, 0.55, 3], [22, 0.72, 0.6, 3],
  [3, 0.5, 0.5, 0], [4, 0.9, 0.55, 0], [6, 0.66, 0.6, 3], [8, 0.9, 0.6, 0], [9, 0.38, 0.5, 0], [11, 0.86, 0.6, 3], [13, 0.4, 0.55, 0],
  [15, 0.7, 0.6, 3], [16, 0.9, 0.6, 0], [18, 0.36, 0.5, 0], [21, 0.86, 0.6, 3], [24, 0.6, 0.6, 0],
];
/** A spray of leaves and pods, springing from the origin out along +z. */
function spray(size: number, pods: number, random: () => number): Geometry {
  const parts: Geometry[] = [];
  const leaves = pods ? 4 : 5;
  for (let i = 0; i < leaves; i++) {
    const turn = pods ? 2.3 + i * 0.62 + random() * 0.3 : (i / leaves) * Math.PI * 2 + random() * 0.5;
    const long = (0.17 + 0.08 * random()) * size;
    const way = new Vec3(Math.sin(turn), Math.cos(turn) - 0.25, 0.45).normalize();
    parts.push(broadLeaf(way.clone().multiplyScalar(0.02), way.multiplyScalar(long), new Vec3(0, 0.2, 1), i % 2, 0.8, 1));
  }
  for (let i = 0; i < pods; i++) {
    const turn = -1.5 + (i / Math.max(1, pods - 1)) * 2.9 + random() * 0.3;
    parts.push(stood(pod((0.13 + 0.03 * random()) * size), [0, 0, 0.02], [Math.sin(turn), Math.cos(turn), 0.55]));
  }
  return joined(parts);
}

/** The rest of her hair, that swings, on its joint `origin` from the root's. */
export function hanging(origin: Vec3): Geometry {
  return joined(ropesOf().map((rope, i) => tube(rope, LYING - 1, rope.points.length - 1, i))).translate(-origin.x, -origin.y, -origin.z);
}
/** What stands off it, on the same joint. */
export function needles(origin: Vec3): Geometry {
  return joined(ropesOf().map((rope, i) => needled(rope, LYING, rope.points.length - 1, 200 + i)))
    .translate(-origin.x, -origin.y, -origin.z);
}
/** The sprays in it, on the same joint. */
export function sprays(origin: Vec3): Geometry {
  const random = mulberry(29);
  const ropes = ropesOf();
  return joined([0, ROPES].flatMap((first) => SPRAYS.map(([rope, along, size, pods]) => {
    const { points, r } = ropes[first + rope];
    const at = new Vec3(...points[Math.round(along * (points.length - 1))]);
    const out = new Vec3(at.x, 0.06, at.z * 1.1 - 0.05).normalize();
    at.addScaledVector(out, r * 1.5);
    const turned = spray(size, pods, random).rotateY(Math.atan2(out.x, out.z));
    return turned.translate(at.x - origin.x, at.y - origin.y, at.z - origin.z);
  })));
}
