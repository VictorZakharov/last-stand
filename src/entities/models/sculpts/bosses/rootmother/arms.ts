// The Rootmother's arms (m, the root's space at rest, hanging; her left's, the right its mirror image): each a cable of
// stout roots from her collar over her shoulder to her wrist, that run on into her hand (`hands.ts`).
import type { Geometry, Node, Vec3Tuple } from '../../../../../engine/api/index.ts';
import type { Tone } from '../../../form/bodyForm';
import { smooth } from '../../../form/cloth';
import { cordsOf, windings, type Cord, type Weigh } from '../../../form/cords';
import { mixed } from '../../../form/robes';
import { mirrorX } from '../../../shapes';
import { FORE, UPPER, type RootmotherRig } from './rig';
import { sapIn, weathered } from './torso';
import { WOOD, WOOD_PALE, WOOD_WARM } from './tones';

/** her shoulder, her elbow and her wrist as she's laid (`rig.ts`) */
export const ACROSS = 0.6;
const SHOULDER_Y = 4.6;
const ELBOW_Y = SHOULDER_Y - UPPER;
export const WRIST_Y = ELBOW_Y - FORE;

/** the joints an arm's skin moves with, in the order `weighed` numbers them */
export const armJoints = ({ chest, shoulder, elbow, hand }: RootmotherRig, i: number): Node[] =>
  [chest, shoulder[i], elbow[i], hand[i]];
export const weighed: Weigh = (x, y) => {
  const out = Math.max(smooth(0.3, 0.6, Math.abs(x)), smooth(4.4, 4.2, y));
  const [fore, hand] = [smooth(ELBOW_Y + 0.17, ELBOW_Y - 0.17, y), smooth(WRIST_Y + 0.24, WRIST_Y - 0.16, y)];
  const says = [1 - out, out * (1 - fore), fore * (1 - hand), hand];
  return says.flatMap((share, bone): [number, number][] => (share > 0.001 ? [[bone, share]] : []));
};

/** an arm's middle line and its thickness: the deltoid, the upper arm, the elbow, the forearm's belly, the wrist */
const LINE: [at: Vec3Tuple, r: number][] = [
  [[0.24, 4.7, -0.04], 0.13], [[0.45, 4.73, -0.02], 0.2], [[0.65, 4.59, 0.0], 0.25], [[0.69, 4.34, 0.01], 0.235],
  [[0.645, 4.05, 0.025], 0.19], [[0.605, 3.78, 0.0], 0.168], [[0.6, 3.62, -0.015], 0.172], [[0.615, 3.4, 0.01], 0.185],
  [[0.61, 3.12, 0.01], 0.166], [[0.6, 2.9, 0.0], 0.146],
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

const sided = (geometry: Geometry, side: 1 | -1): Geometry => (side > 0 ? geometry : mirrorX(geometry));
export const arm = (side: 1 | -1): Geometry => sided(cordsOf(LIMB, { weigh: weighed, tile: 0.6, shade: 0.08, dark: 0.9, tint: weathered }), side);
/** the sap in her arms' furrows */
const RUNS: Parameters<typeof sapIn>[1] = [[1, 1, 0.26, 0.54, 0.014], [3, 1, 0.6, 0.9, 0.014], [0, 2, 0.62, 0.88, 0.012]];
export const armSap = (side: 1 | -1): Geometry => sided(sapIn(LIMB, RUNS, weighed), side);

/** a thrown branch's own wood: dark at its heart, pale where its thorns are */
export const branchTone = (share: number): Tone => mixed(WOOD_WARM, WOOD_PALE, share);
