// Where the Stag of Ash's antlers run (m, its head's space): plain numbers, which its fight reads its tines' tips from
// (the server too, which draws none of it).
import type { Vec3Tuple } from '../../../../../engine/api/index.ts';

/** Where they stand on its brow, its left. */
export const PEDICLE: Vec3Tuple = [0.185, 0.4, 0.1];

/** A limb of an antler: the points it runs through, and its radius from its root to its end (m). */
export interface Limb { path: Vec3Tuple[]; from: number; to: number; segments: number; sides: number }

const [X, Y, Z] = PEDICLE;
/** Its left antler: the beam, and its tines. The two forks stand turned from each other and their tines at their own
 *  heights, so from no side do they line up as a candlestick's arms do. */
export const LIMBS: Limb[] = [
  { path: [[X, Y, Z], [0.3, 0.72, -0.06], [0.62, 1.18, -0.34], [1.12, 1.72, -0.52], [1.6, 2.4, -0.46], [1.8, 3.15, -0.16], [1.72, 3.9, 0.16]],
    from: 0.132, to: 0.03, segments: 28, sides: 14 },
  // the brow tine, forward and up over its face
  { path: [[0.215, 0.52, 0.06], [0.27, 0.62, 0.38], [0.36, 0.94, 0.68], [0.4, 1.36, 0.8]], from: 0.082, to: 0.024, segments: 12, sides: 11 },
  // the lower fork: a limb forward off the beam, and three tines from it
  { path: [[0.78, 1.36, -0.42], [0.86, 1.68, -0.16], [0.84, 2.08, 0.08], [0.7, 2.62, 0.14]], from: 0.088, to: 0.024, segments: 13, sides: 11 },
  { path: [[0.86, 1.74, -0.12], [1.02, 1.98, 0.2], [1.08, 2.36, 0.42]], from: 0.06, to: 0.022, segments: 9, sides: 6 },
  { path: [[0.855, 1.95, 0.0], [0.62, 2.1, 0.24], [0.5, 2.34, 0.46]], from: 0.052, to: 0.022, segments: 8, sides: 6 },
  // the crown: two more by the beam's own end
  { path: [[1.76, 2.92, -0.28], [2.02, 3.2, -0.42], [2.2, 3.66, -0.5]], from: 0.066, to: 0.023, segments: 9, sides: 6 },
  { path: [[1.8, 3.12, -0.18], [1.6, 3.36, 0.18], [1.36, 3.62, 0.5]], from: 0.062, to: 0.023, segments: 9, sides: 6 },
];

export const mirrored = (side: 1 | -1) => ([x, y, z]: Vec3Tuple): Vec3Tuple => [x * side, y, z];

/** Where its tines' tips are, both antlers' (its head's space): what a gore is judged by. */
export const TIPS: Vec3Tuple[] = [1, -1].flatMap((side) => (
  LIMBS.map(({ path }) => mirrored(side as 1 | -1)(path[path.length - 1]))
));
