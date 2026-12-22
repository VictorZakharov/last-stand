// The Rootmother's body from the stump up (m): a tree that has grown into a mother's shape. A second, slimmer trunk rises
// out of the hollow, roots wound round one another in furrowed bark, narrowing to a waist and spreading to shoulders;
// two long boughs for arms, a burl at each elbow, each ending in a hand of five root fingers; and from the back of her
// head a curtain of hanging moss. Bark all over: a first build in smooth wood read as a woman in a leaf dress (from the
// owner: "rootmother was a tree before, you made her almost human").
import { Vec3, type Geometry, type Node, type Vec3Tuple } from '../../../../../engine/api/index.ts';
import { smooth } from '../../../form/cloth';
import { BodyForm, type Brush, type Tone } from '../../../form/bodyForm';
import { braid } from '../../../form/braid';
import { mixed } from '../../../form/robes';
import { smoothed, strand } from '../../../form/strand';
import { ellipsoid, type Shape } from '../../../sdf';
import { noise3 } from '../../../shapes';
import { mulberry } from '../../../../../util';
import { grid } from './grid';
import { headOf } from './head';
import { FORE, UPPER, type RootmotherRig } from './rig';
import {
  BARK, BARK_DARK, BARK_WORN, FACE, FACE_WORN, HIDE, HIDE_PALE, HIDE_WORN, MOSS, MOSS_DEEP, MOSS_TIPS,
} from './tones';

/** how large she is against a woman */
export const GROWN = 2.9;

/** her trunk's half sizes at a height (the root's space): across, ahead */
const TRUNK: [y: number, across: number, ahead: number][] = [
  [2.5, 0.8, 0.74], [2.85, 0.6, 0.55], [3.25, 0.43, 0.39], [3.6, 0.4, 0.36], [4.0, 0.49, 0.41], [4.4, 0.56, 0.4],
  [4.7, 0.42, 0.31], [4.95, 0.25, 0.235], [5.2, 0.23, 0.22],
];
function trunkAt(y: number): [across: number, ahead: number] {
  const next = Math.max(1, TRUNK.findIndex(([high]) => high >= y));
  const [from, to] = [TRUNK[next - 1], TRUNK[next]];
  const t = smooth(from[0], to[0], y);
  return [from[1] + (to[1] - from[1]) * t, from[2] + (to[2] - from[2]) * t];
}

/** A root up her trunk: where it starts round her (rad), how far it winds on its way up, how thick it is (m), where it
 *  ends, and whether it goes out over a shoulder. */
interface Cord { turn: number; winds: number; r: number; to: number; aside?: 1 | -1 }
const CORDS: Cord[] = [
  // (round the sides of her neck: up its front to her chin, they were a beard)
  { turn: 0.16, winds: 1.05, r: 0.115, to: 5.2 }, { turn: -0.38, winds: -0.85, r: 0.1, to: 5.16 },
  { turn: 0.72, winds: 0.62, r: 0.12, to: 4.5, aside: 1 }, { turn: -0.86, winds: -0.52, r: 0.125, to: 4.5, aside: -1 },
  { turn: 1.24, winds: 0.24, r: 0.105, to: 4.56, aside: 1 }, { turn: -1.36, winds: -0.18, r: 0.105, to: 4.56, aside: -1 },
  { turn: 1.8, winds: -0.3, r: 0.12, to: 4.5, aside: 1 }, { turn: -1.88, winds: 0.34, r: 0.115, to: 4.5, aside: -1 },
  { turn: 2.35, winds: 0.4, r: 0.11, to: 5.18 }, { turn: -2.45, winds: -0.42, r: 0.115, to: 5.18 },
  { turn: 2.95, winds: -0.3, r: 0.12, to: 5.2 }, { turn: 0.42, winds: -0.5, r: 0.07, to: 4.2 },
  { turn: -0.12, winds: 0.7, r: 0.066, to: 4.05 }, { turn: 1.5, winds: 0.7, r: 0.07, to: 4.2 },
  { turn: -1.6, winds: -0.66, r: 0.066, to: 4.1 }, { turn: -2.9, winds: 0.7, r: 0.075, to: 4.3 },
  // (up her front, between the two that part there)
  { turn: 0.02, winds: 0.3, r: 0.078, to: 4.58 }, { turn: -0.24, winds: -0.4, r: 0.066, to: 4.56 },
  { turn: 0.34, winds: 0.5, r: 0.06, to: 4.52 },
];
const TONES: Tone[] = [HIDE, HIDE_PALE, BARK, HIDE, BARK_WORN];
/** her arms' and hands', paler: in her trunk's they were lost over her stump from above */
const ARM_TONES: Tone[] = [HIDE_PALE, HIDE_WORN, HIDE_PALE, FACE, HIDE_PALE];

/** A brush in the root's space on `node`. */
function fromRoot(form: BodyForm, node: Node, tone: Tone): Brush {
  node.updateWorldMatrix(true, false);
  const [x, y, z] = node.matrixWorld.elements.slice(12, 15);
  return form.on(node, tone).placed([-x, -y, -z]);
}

function trunkOf(form: BodyForm, { waist, chest, neck }: RootmotherRig): void {
  const spans: [Node, number, number][] = [[waist, 2.4, 3.9], [chest, 3.7, 4.9], [neck, 4.75, 5.4]];
  const brushes = spans.map(([node, from, to]) => ({ brush: fromRoot(form, node, BARK), from, to }));
  // what the roots lie on, a little within them
  const [low, middle, high] = brushes.map(({ brush }) => brush.in(BARK_DARK));
  low.hide(ellipsoid(0, 2.62, 0, 0.62, 0.6, 0.56), 0.1).hide(ellipsoid(0, 3.45, 0, 0.35, 0.75, 0.31), 0.16);
  middle.hide(ellipsoid(0, 4.24, -0.01, 0.47, 0.58, 0.33), 0.14)
    .hide(strand([[-0.52, 4.56, -0.03], [0, 4.68, -0.02], [0.52, 4.56, -0.03]], [0.15, 0.19, 0.15]), 0.12);
  // (her throat in her own bark: as dark as what's behind the roots, from above her head hung over a black gap)
  high.in(HIDE).hide(strand([[0, 4.7, -0.02], [0, 5.0, 0.0], [0, 5.35, 0.02]], [0.25, 0.185, 0.19]), 0.1);
  CORDS.forEach(({ turn, winds, r, to, aside }, i) => {
    const points: Vec3Tuple[] = Array.from({ length: 11 }, (_, k) => {
      const y = 2.45 + (to - 2.45) * (k / 10);
      const [across, ahead] = trunkAt(y);
      const round = turn + winds * (k / 10) + 0.07 * Math.sin(k * 1.7 + i * 2.1);
      return [Math.sin(round) * across, y, Math.cos(round) * ahead];
    });
    // (out over her shoulder, on into her arm)
    if (aside) {
      const [, , ahead] = points[10];
      points.push([aside * 0.6, 4.68 + 0.02 * (i % 3), ahead * 0.4], [aside * 0.71, 4.52, ahead * 0.16]);
    }
    const last = points.length - 1;
    // (a short one thins away into the wood: cut off, each ended as a peg)
    const thins = to < 4.4 ? 0.95 : 0.5;
    const radii = points.map((_, k) => r * (1.12 - thins * (k / last) ** (to < 4.4 ? 2 : 1)) * (1 + 0.1 * Math.sin(k * 2.3 + i)));
    for (const { brush, from, to: top } of brushes) {
      // (a point past each end, so two joints' lengths of one root meet)
      const [first, end] = [points.findIndex(([, y]) => y >= from) - 1, points.findLastIndex(([, y]) => y <= top) + 2];
      if (first < -1 || end - first < 2) continue;
      const low_ = Math.max(0, first);
      brush.in(TONES[i % TONES.length]).hide(strand(points.slice(low_, end), radii.slice(low_, end)), 0.016);
    }
  });
  // a burl low on her side and two stubs where boughs broke off
  low.in(HIDE_PALE).hide(ellipsoid(0.36, 3.42, 0.17, 0.1, 0.12, 0.09), 0.05);
  middle.in(HIDE).hide(strand([[-0.42, 4.3, -0.22], [-0.6, 4.44, -0.36], [-0.62, 4.7, -0.46]], [0.075, 0.045, 0.01]), 0.03);
  middle.hide(strand([[0.3, 4.5, -0.27], [0.4, 4.7, -0.42]], [0.07, 0.048]), 0.03);
}

/** Her fingers, roots: where each leaves her palm (across), its splay (rad), its bones' lengths and its bends towards the
 *  palm (rad, one on the last), and its thickness (m). */
const FINGERS: { x: number; y: number; splay: number; bones: number[]; bends: number[]; r: number }[] = [
  { x: -0.12, y: -0.2, splay: -0.52, bones: [0.19, 0.17, 0.22], bends: [0.2, 0.5, 0.36], r: 0.046 },
  { x: -0.045, y: -0.24, splay: -0.17, bones: [0.22, 0.19, 0.25], bends: [0.22, 0.54, 0.38], r: 0.048 },
  { x: 0.045, y: -0.235, splay: 0.2, bones: [0.21, 0.18, 0.24], bends: [0.26, 0.55, 0.4], r: 0.046 },
  { x: 0.12, y: -0.19, splay: 0.58, bones: [0.17, 0.15, 0.2], bends: [0.3, 0.52, 0.38], r: 0.04 },
];
function handOf(b: Brush): void {
  b.in(BARK_DARK).hide(ellipsoid(0, -0.12, 0, 0.12, 0.14, 0.05), 0.03);
  FINGERS.forEach(({ x, y, splay, bones, bends, r }, i) => {
    // (each a root from her wrist over the back of her hand and out)
    const points: Vec3Tuple[] = [[x * 0.4, 0.03, 0.02], [x * 0.8, -0.1, 0.034], [x, y, 0.014]];
    let bent = 0;
    let [px, py, pz] = points[2];
    bones.forEach((long, k) => {
      bent += bends[k];
      const down = Math.cos(bent) * long;
      [px, py, pz] = [px + Math.sin(splay) * down, py - Math.cos(splay) * down, pz - Math.sin(bent) * long];
      points.push([px + 0.008 * Math.sin(i * 3 + k * 2), py, pz]);
    });
    const line = smoothed(points, 3);
    const radii = line.map((_, k) => {
      const t = k / (line.length - 1);
      // (a knot at each joint)
      const knot = Math.max(0, Math.cos((t * 5 - 2) * Math.PI * 2)) ** 4 * (t > 0.3 && t < 0.9 ? 0.2 : 0);
      return r * (1.04 - 0.76 * smooth(0.5, 1, t)) * (1 + knot);
    });
    b.in(i % 2 ? FACE_WORN : FACE).hide(strand(line, radii), 0.004);
  });
  const thumb = smoothed([[-0.03, 0.02, 0.0], [-0.1, -0.08, -0.02], [-0.2, -0.17, -0.05], [-0.27, -0.28, -0.1],
    [-0.29, -0.4, -0.18]], 3);
  b.in(FACE_WORN).hide(strand(thumb, thumb.map((_, k) => 0.05 * (1 - 0.72 * smooth(0.4, 1, k / (thumb.length - 1))))), 0.014);
}

function armOf(form: BodyForm, { shoulder, elbow, hand }: RootmotherRig): void {
  const wind = (b: Brush, along: Vec3Tuple[], radii: number[], turns: number, from: number, thick = 0.42): void => {
    b.in(BARK_DARK).hide(strand(along, radii.map((r) => r * 0.72)), 0.03);
    braid({ along, radii, count: 6, turns, from, thick, steps: 12 }).forEach((shape, i) => (
      b.in(ARM_TONES[(i + (from > 0.3 ? 2 : 0)) % ARM_TONES.length]).hide(shape, 0.012)));
  };
  form.pair(shoulder[0], shoulder[1], (b) => {
    b.in(HIDE).hide(ellipsoid(0.02, -0.04, -0.01, 0.17, 0.19, 0.17), 0.06);
    // (begun in her trunk, over her shoulder and down: begun at her shoulder, each was a post beside her, its top sawn off)
    wind(b, [[-0.34, 0.1, 0.0], [-0.14, 0.09, 0.0], [0.03, -0.06, 0.0], [0.05, -0.42, 0.015], [-0.015, -0.85, -0.02],
      [0, -UPPER, -0.01]], [0.13, 0.17, 0.18, 0.142, 0.12, 0.125], 0.7, 0.05);
  }, HIDE);
  form.pair(elbow[0], elbow[1], (b) => {
    // the burl at her elbow
    b.in(HIDE_PALE).hide(ellipsoid(0.0, 0.0, -0.035, 0.125, 0.125, 0.125), 0.045);
    b.hide(ellipsoid(0.07, -0.04, 0.04, 0.05, 0.055, 0.05), 0.03);
    wind(b, [[0, 0.05, -0.01], [0.03, -0.4, 0.02], [-0.01, -0.85, 0.0], [0, -FORE, 0]], [0.12, 0.125, 0.1, 0.075], -0.6, 0.4);
  }, HIDE);
  form.pair(hand[0], hand[1], handOf, HIDE);
}

const GRAIN = noise3(41);
const FIGURE = noise3(43);

/** where her sap's light lies between her roots: how far in from their middles, and how many times round and up its
 *  veins run */
const HEARTWOOD = { in: 0.9, around: 30, step: 0.12 };
/** The old wood between the roots of her trunk, dark, from `from` to `to` up it (the root's space, `down` to its joint).
 *  Her sap's light shone there first, and before it in threads over her bark: a green plastic lining, and wires. */
export function heartwood(from: number, to: number, down: number): Geometry {
  const rows = Math.round((to - from) / HEARTWOOD.step);
  return grid(HEARTWOOD.around, rows, (col, row) => {
    const turn = (col / HEARTWOOD.around) * Math.PI * 2;
    const y = from + (row / rows) * (to - from);
    const [across, ahead] = trunkAt(y);
    // (drawn in at its top, its edge within the wood)
    const out = HEARTWOOD.in - 0.3 * smooth(4.38, 4.62, y);
    const at = new Vec3(Math.sin(turn) * across * out, y, Math.cos(turn) * ahead * out);
    at.y -= down;
    return { at, tone: mixed(BARK_DARK, BARK, 0.3 * GRAIN(at.x * 9, y * 2, at.z * 9) + 0.7 * smooth(4.0, 4.5, y)) };
  });
}

/** Her body whole but for her moss. */
export function bodyForm(rig: RootmotherRig, bones: Node[]): BodyForm {
  const form = new BodyForm(rig.root, bones);
  form.size = GROWN;
  form.trueSize = true;
  form.darkest = 0.42;
  form.bendSoftly(rig.waist, rig.chest, rig.neck, rig.head);
  trunkOf(form, rig);
  armOf(form, rig);
  form.pair(rig.head, rig.head, headOf, HIDE_PALE);
  /** her bark's furrows at a point, 0 to 1: long plates up her trunk and along her arms */
  const furrow = (x: number, y: number, z: number): number => {
    const wander = 0.05 * Math.sin(y * 3.1 + x * 4);
    return smooth(0.55, 0.3, GRAIN((x + wander) * 13, y * 2.1, (z - wander) * 13));
  };
  /** how much of the grain shows: finer over her face */
  const rough = (y: number, z: number): number => 1 - 0.62 * smooth(5.05, 5.2, y) * smooth(0.0, 0.14, z);
  form.mottle = (x, y, z, out) => {
    const worn = FIGURE(x * 6, y * 4, z * 6);
    const light = (0.66 + 0.72 * worn) * (1 - 0.72 * furrow(x, y, z) * rough(y, z));
    out.set(light, light * (0.97 + 0.05 * worn), light * (0.95 + 0.06 * worn));
  };
  form.lumps = (x, y, z) => rough(y, z) * (0.02 * furrow(x, y, z) + 0.012 * (0.5 - FIGURE(x * 9, y * 7, z * 9)));
  return form;
}

/** A rope of her moss: its points from her head to its end (the root's space) and how thick it is (m). */
export interface Rope { points: Vec3Tuple[]; r: number }

/** the middle of the top of her trunk (the root's space) and its half sizes with the moss on it (m) */
const SKULL = { at: [0, 5.5, -0.01], half: [0.27, 0.32, 0.27] } as const;
/** her moss's ropes a side */
const ROPES = 11;
/** where a rope hangs once it's off her head, the first of a side (behind her cheek) and the last (down her back) */
const FALLS: [front: Vec3Tuple, back: Vec3Tuple][] = [
  [[0.31, 5.16, -0.08], [0.04, 5.12, -0.33]], [[0.42, 4.84, -0.24], [0.05, 4.8, -0.43]],
  [[0.56, 4.35, -0.38], [0.05, 4.3, -0.52]], [[0.58, 3.75, -0.42], [0.05, 3.65, -0.54]],
];

/** Her moss's ropes: from the back of her crown over the back of her head and down behind her shoulders. Her brow and her
 *  temples are bare bark: laid from a parting, it was a woman's hair. */
export function ropesOf(): Rope[] {
  const random = mulberry(19);
  const ropes: Rope[] = [];
  const [start, end, way] = [new Vec3(), new Vec3(), new Vec3()];
  for (const side of [1, -1]) {
    for (let i = 0; i < ROPES; i++) {
      const share = i / (ROPES - 1);
      start.set(side * (0.55 - 0.45 * share), 0.8, -0.1 - 0.55 * share).normalize();
      const turn = 1.75 + share * 1.36;
      end.set(side * Math.sin(turn), -0.35, Math.cos(turn)).normalize();
      // (every other one lies over its neighbours)
      const layer = (i % 2) * 0.07;
      const over = (t: number): Vec3Tuple => {
        way.copy(start).lerp(end, t).normalize().multiplyScalar(1 + layer * 1.6 * t);
        return [0, 1, 2].map((axis) => SKULL.at[axis] + way.getComponent(axis) * SKULL.half[axis]) as Vec3Tuple;
      };
      const wander = (random() - 0.5) * 0.12;
      const hang = FALLS.map(([front, back], k): Vec3Tuple => {
        const [x, y, z] = front.map((from, axis) => from + (back[axis] - from) * share);
        return [side * (x + layer * 0.5 + wander * (k / 3)), y, z - layer - (k > 1 ? (random() - 0.5) * 0.07 : 0)];
      });
      const [endX, , endZ] = hang[3];
      // (each to a length of its own: cut level, they were hair)
      ropes.push({
        r: 0.034 + random() * 0.024,
        points: smoothed([over(0), over(0.34), over(0.68), over(1), ...hang,
          [endX * 0.98, 3.0 + random() * 0.75, endZ + 0.02]], 4),
      });
    }
  }
  return ropes;
}

/** A rope as a shape: narrowing to its end, twisted into knots of moss as it hangs. */
const roped = ({ points, r }: Rope, i: number, from: number, to: number): Shape => {
  const radii = points.map((_, k) => {
    const t = k / (points.length - 1);
    const knots = 1 + 0.22 * Math.sin(k * 1.35 + i * 2);
    return r * (0.72 + 0.4 * smooth(0, 0.3, t)) * (1 - 0.78 * smooth(0.6, 1, t)) * knots;
  });
  return strand(points.slice(from, to), radii.slice(from, to));
};
/** how many of a rope's points lie on her head: the rest swings */
const ON_HEAD = 12;

/** the moss on her shoulders and in her trunk's hollows: where each cushion lies (her left's, the root's space), its half
 *  sizes, and how far a tongue of it hangs (m) */
export const MANTLE: { at: Vec3Tuple; half: Vec3Tuple; hangs: number }[] = [
  { at: [0.6, 4.78, -0.02], half: [0.2, 0.06, 0.17], hangs: 0.34 }, { at: [0.4, 4.79, -0.06], half: [0.17, 0.07, 0.16], hangs: 0.2 },
  { at: [0.5, 4.74, 0.13], half: [0.14, 0.05, 0.08], hangs: 0.42 }, { at: [0.72, 4.68, -0.05], half: [0.1, 0.08, 0.13], hangs: 0.3 },
  { at: [0.24, 4.85, -0.13], half: [0.14, 0.07, 0.1], hangs: 0 }, { at: [0.32, 4.72, 0.2], half: [0.1, 0.05, 0.06], hangs: 0.3 },
];

/** Her moss whole: its ropes lying on one another, what lies on her head on her head, what hangs from it on the joint that
 *  swings; and a mantle of it on her shoulders. */
export function mossForm({ root, head, hair, chest }: RootmotherRig, bones: Node[]): BodyForm {
  const form = new BodyForm(root, bones);
  form.size = GROWN;
  form.darkest = 0.5;
  form.bendSoftly(head, hair);
  // (laid in the root's space: at rest her joints stand apart from it by their places alone)
  const [onHead, hanging, mantle] = [head, hair, chest].map((node) => fromRoot(form, node, MOSS));
  ropesOf().forEach((rope, i) => {
    const tone = i % 3 === 1 ? MOSS_TIPS[1] : MOSS;
    onHead.in(tone).hide(roped(rope, i, 0, ON_HEAD + 1), 0.008);
    hanging.in(tone).hide(roped(rope, i, ON_HEAD, rope.points.length), 0.008);
  });
  onHead.in(MOSS_DEEP).hide(ellipsoid(0, 5.55, -0.13, 0.235, 0.27, 0.19), 0.02);
  hanging.in(MOSS_DEEP).hide(ellipsoid(0, 4.95, -0.34, 0.22, 0.5, 0.06), 0.02);
  for (const side of [1, -1]) {
    MANTLE.forEach(({ at: [x, y, z], half, hangs }, i) => {
      const own = side > 0 ? 1 : 0.9 + 0.05 * i;
      mantle.in(i % 2 ? MOSS_TIPS[1] : MOSS).hide(ellipsoid(side * x, y, z, half[0] * own, half[1], half[2] * own), 0.05);
      if (!hangs) return;
      const ahead = z > 0.05 ? 0.1 : z < -0.04 ? -0.14 : 0.05;
      mantle.hide(strand([[side * (x + 0.04), y, z + ahead * 0.6], [side * (x + 0.07), y - hangs * 0.5 * own, z + ahead * 1.25],
        [side * (x + 0.05), y - hangs * own, z + ahead * 1.2]], [half[0] * 0.4, half[0] * 0.28, 0.018]), 0.04);
    });
  }
  const tufts = noise3(7);
  form.lumps = (px, py, pz) => 0.024 * (0.5 - tufts(px * 28, py * 21, pz * 28));
  form.mottle = (px, py, pz, out) => {
    const light = 0.2 + 1.35 * tufts(px * 30 + 5, py * 20, pz * 30);
    out.set(light, light, light);
  };
  return form;
}
