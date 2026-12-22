// The Rootmother's arms (m, the root's space at rest, hanging; her left's, the right its mirror image): each a cable of
// stout roots from her collar over her shoulder to her wrist, where they part into a hand as long as her head: five root
// fingers, knuckled, bent as they hang over her stump's rim.
import { Vec3, type Geometry, type Node, type Vec3Tuple } from '../../../../../engine/api/index.ts';
import type { Tone } from '../../../form/bodyForm';
import { smooth } from '../../../form/cloth';
import { cordsOf, skinnedBy, windings, type Cord, type Weigh } from '../../../form/cords';
import { mixed } from '../../../form/robes';
import { lathe, mirrorX } from '../../../shapes';
import { joined } from '../../barkhulk/growth';
import { toned } from '../../../form/fungi';
import { stood } from '../../../form/pieces';
import { FORE, UPPER, type RootmotherRig } from './rig';
import { sapIn, weathered } from './torso';
import { WOOD, WOOD_PALE, WOOD_WARM } from './tones';

/** her shoulder, her elbow and her wrist as she's laid (`rig.ts`) */
const [ACROSS, SHOULDER_Y] = [0.6, 4.6];
const ELBOW_Y = SHOULDER_Y - UPPER;
const WRIST_Y = ELBOW_Y - FORE;

/** the joints an arm's skin moves with, in the order `weighed` numbers them */
export const armJoints = ({ chest, shoulder, elbow, hand }: RootmotherRig, i: number): Node[] =>
  [chest, shoulder[i], elbow[i], hand[i]];
const weighed: Weigh = (x, y) => {
  const out = Math.max(smooth(0.3, 0.6, Math.abs(x)), smooth(4.4, 4.2, y));
  const [fore, hand] = [smooth(ELBOW_Y + 0.17, ELBOW_Y - 0.17, y), smooth(WRIST_Y + 0.1, WRIST_Y - 0.06, y)];
  const says = [1 - out, out * (1 - fore), fore * (1 - hand), hand];
  return says.flatMap((share, bone): [number, number][] => (share > 0.001 ? [[bone, share]] : []));
};

/** an arm's middle line and its thickness: the deltoid, the upper arm, the elbow, the forearm's belly, the wrist */
const LINE: [at: Vec3Tuple, r: number][] = [
  [[0.24, 4.7, -0.04], 0.13], [[0.45, 4.73, -0.02], 0.2], [[0.65, 4.59, 0.0], 0.25], [[0.69, 4.34, 0.01], 0.235],
  [[0.645, 4.05, 0.025], 0.19], [[0.605, 3.78, 0.0], 0.168], [[0.6, 3.62, -0.015], 0.172], [[0.615, 3.4, 0.01], 0.185],
  [[0.61, 3.12, 0.01], 0.152], [[0.6, 2.88, 0.0], 0.122], [[0.6, 2.7, 0.0], 0.118],
];
const LIMB: Cord[] = [
  ...windings(LINE.map(([at]) => at), LINE.map(([, r]) => r), {
    count: 6, turns: 0.85, from: 0.1, thick: 0.52, tones: [WOOD, WOOD_PALE, WOOD, WOOD_WARM], strands: 3, sides: 3, twist: 0.6,
  }),
  // over the cap of her shoulder, and along the back of her forearm
  { points: [[0.3, 4.7, 0.15], [0.52, 4.7, 0.17], [0.74, 4.52, 0.13], [0.8, 4.26, 0.05], [0.72, 3.98, 0.02]],
    radii: [0.02, 0.085, 0.112, 0.1, 0.03], tone: WOOD_PALE, strands: 4, twist: 0.3, rings: 3 },
  { points: [[0.34, 4.76, -0.12], [0.56, 4.72, -0.14], [0.76, 4.5, -0.1], [0.78, 4.2, -0.06], [0.7, 3.95, -0.05]],
    radii: [0.02, 0.085, 0.112, 0.1, 0.03], tone: WOOD, strands: 4, twist: -0.3, rings: 3 },
  { points: [[0.64, 3.86, -0.13], [0.63, 3.62, -0.15], [0.67, 3.36, -0.09], [0.64, 3.08, -0.02], [0.61, 2.82, 0.05]],
    radii: [0.035, 0.07, 0.075, 0.06, 0.04], tone: WOOD_PALE, strands: 3, twist: 0.4, rings: 3 },
];

/** Her fingers: where each knuckle is (across her palm and down from her wrist), its splay, its bones' lengths and their
 *  bends towards the palm (rad), and its thickness (m). */
const FINGERS: { knuckle: [number, number]; splay: number; bones: number[]; bends: number[]; r: number }[] = [
  { knuckle: [-0.165, -0.33], splay: -0.24, bones: [0.24, 0.19, 0.18], bends: [0.42, 0.66, 0.3], r: 0.06 },
  { knuckle: [-0.05, -0.345], splay: -0.08, bones: [0.27, 0.22, 0.2], bends: [0.44, 0.68, 0.32], r: 0.064 },
  { knuckle: [0.052, -0.335], splay: 0.12, bones: [0.26, 0.21, 0.19], bends: [0.48, 0.68, 0.34], r: 0.062 },
  { knuckle: [0.16, -0.31], splay: 0.28, bones: [0.21, 0.17, 0.16], bends: [0.52, 0.66, 0.34], r: 0.054 },
];

interface Finger { points: Vec3Tuple[]; radii: number[]; knuckles: { at: Vec3; out: Vec3; r: number }[] }
function fingerOf({ knuckle: [x, y], splay, bones, bends, r }: typeof FINGERS[number], i: number): Finger {
  const points: Vec3Tuple[] = [[x * 0.42, 0.07, 0.0], [x * 0.62, -0.08, 0.022], [x, y, 0.02]];
  const radii = [r * 0.72, r * 0.86, r * 1.18];
  const knuckles: Finger['knuckles'] = [];
  let bent = 0;
  let [px, py, pz] = points[2];
  const put = (long: number, thick: number): void => {
    const down = Math.cos(bent) * long;
    [px, py, pz] = [px + Math.sin(splay) * down, py - Math.cos(splay) * down, pz - Math.sin(bent) * long];
    points.push([px + 0.007 * Math.sin(i * 3 + points.length * 2), py, pz]);
    radii.push(thick);
  };
  bones.forEach((long, k) => {
    // (a knob at each joint, the bone slimmer between two)
    knuckles.push({ at: new Vec3(px, py, pz), r: radii[radii.length - 1],
      out: new Vec3(0, -Math.sin(bent + bends[k] / 2), Math.cos(bent + bends[k] / 2)) });
    bent += bends[k];
    put(long * 0.5, r * (0.8 - 0.1 * k));
    put(long * 0.5, k === 2 ? r * 0.3 : r * (1.2 - 0.14 * k));
  });
  return { points, radii, knuckles };
}
const THUMB: Finger = {
  points: [[-0.02, 0.06, 0.0], [-0.1, -0.05, 0.01], [-0.19, -0.15, 0.015], [-0.27, -0.25, 0.02], [-0.33, -0.36, 0.01],
    [-0.36, -0.46, -0.02], [-0.37, -0.55, -0.06]],
  radii: [0.055, 0.068, 0.072, 0.06, 0.07, 0.054, 0.02],
  knuckles: [{ at: new Vec3(-0.33, -0.36, 0.01), out: new Vec3(-0.2, -0.1, 0.95), r: 0.07 }],
};
const HAND: Finger[] = [...FINGERS.map(fingerOf), THUMB];
/** how much larger her hands are than they're laid out here: a root's, long over the rim */
const HAND_K = 1.32;
const inHand = ([x, y, z]: Vec3Tuple): Vec3Tuple => [x * HAND_K + ACROSS, y * HAND_K + WRIST_Y, z * HAND_K];

const DIGITS: Cord[] = [
  ...HAND.map(({ points, radii }, i): Cord => (
    { points: points.map(inHand), radii: radii.map((r) => r * HAND_K), tone: WOOD_PALE, strands: 3, depth: 0.16, twist: 0.25, rings: 3, sides: 3 })),
  // the root her palm is, under them
  { points: ([[0, 0.05, -0.02], [0, -0.1, -0.025], [0.0, -0.24, -0.02], [0, -0.32, 0]] as Vec3Tuple[]).map(inHand),
    radii: [0.09, 0.138, 0.132, 0.053], tone: WOOD_WARM, strands: 4, rings: 2 },
  // and the web of it either side, that her fingers part from
  ...[-0.105, 0.0, 0.1].map((x): Cord => ({
    points: ([[x * 0.5, 0.06, 0.0], [x * 0.8, -0.12, 0.012], [x, -0.28, 0.008], [x * 1.05, -0.38, -0.02]] as Vec3Tuple[]).map(inHand),
    radii: [0.06, 0.088, 0.09, 0.03], tone: WOOD, strands: 3, rings: 2, sides: 2 })),
];

/** A knuckle's knot, its face along +y: a dome in a ring, as a bough's scar is. */
function knot(r: number): Geometry {
  const rings: [number, number, Tone][] = [[1, -0.3, WOOD_PALE], [0.84, 0.08, WOOD_PALE], [0.5, 0.24, WOOD],
    [0.001, 0.3, WOOD_PALE]];
  const dome = lathe(rings.map(([out, up]) => [out * r, up * r]), 7);
  return toned(dome, ({ x, z }) => {
    const out = Math.hypot(x, z) / r;
    const next = rings.findIndex(([ring]) => ring <= out + 0.02);
    return rings[Math.max(0, next)][2];
  });
}
const knots = (): Geometry[] => HAND.flatMap(({ knuckles }) => knuckles.map(({ at, out, r }) => {
  const seat = at.clone().addScaledVector(out, r * 0.78).toArray() as Vec3Tuple;
  return stood(knot(r * 0.74 * HAND_K), inHand(seat), out.toArray() as Vec3Tuple);
}));

const sided = (geometry: Geometry, side: 1 | -1): Geometry => (side > 0 ? geometry : mirrorX(geometry));
export const arm = (side: 1 | -1): Geometry => sided(cordsOf(LIMB, { weigh: weighed, tile: 0.6, shade: 0.08, dark: 0.9, tint: weathered }), side);
export const hand = (side: 1 | -1): Geometry => sided(cordsOf(DIGITS, {
  weigh: weighed, tile: 0.42, shade: 0.035,
  tint: (at, tone, crease, up) => {
    weathered(at, tone, crease * 0.6, up);
    // (paler to its tips, worn by all it has held)
    tone.multiplyScalar(1 + 0.18 * smooth(WRIST_Y - 0.2, WRIST_Y - 0.6, at.y));
  },
}), side);
export const knuckles = (side: 1 | -1): Geometry => sided(skinnedBy(joined(knots()), weighed), side);

/** the sap in her arms' furrows */
const RUNS: Parameters<typeof sapIn>[1] = [[1, 1, 0.26, 0.54, 0.014], [3, 1, 0.6, 0.9, 0.014], [0, 2, 0.62, 0.88, 0.012]];
export const armSap = (side: 1 | -1): Geometry => sided(sapIn(LIMB, RUNS, weighed), side);

/** a thrown branch's own wood: dark at its heart, pale where its thorns are */
export const branchTone = (share: number): Tone => mixed(WOOD_WARM, WOOD_PALE, share);
