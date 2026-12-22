// The Elder Thornheart's crown of branches (m, its head joint's space): the lines they grow along, and the collars they
// grow out of its skull by, flared and part of the head's own surface: stood on it alone, a branch ended in a stump.
import type { Vec3Tuple } from '../../../../../engine/api/index.ts';
import type { Brush } from '../../../form/bodyForm';
import { strand } from '../../../form/strand';
import { PALE, WOOD } from '../../barkhulk/tones';

type Line = { points: Vec3Tuple[]; r: number; leaves: number };
const line = (r: number, leaves: number, ...points: Vec3Tuple[]): Line => ({ points, r, leaves });

/** Its branches: five great ones fanned from its crown, two thinner behind, each forking. */
export const CROWN: Line[] = [
  line(0.05, 3, [0, 0.19, -0.03], [0.008, 0.33, -0.05], [-0.01, 0.46, -0.055], [0.002, 0.57, -0.07]),
  line(0.016, 3, [0.006, 0.36, -0.05], [0.05, 0.45, -0.03], [0.075, 0.52, -0.02]),
  // its left
  line(0.05, 4, [0.07, 0.19, -0.035], [0.155, 0.3, -0.05], [0.235, 0.41, -0.055], [0.335, 0.5, -0.075],
    [0.45, 0.575, -0.08]),
  line(0.02, 4, [0.235, 0.41, -0.055], [0.24, 0.5, -0.09], [0.27, 0.6, -0.11]),
  line(0.018, 4, [0.335, 0.5, -0.075], [0.4, 0.5, -0.03], [0.47, 0.47, 0.01]),
  line(0.046, 4, [0.1, 0.14, -0.04], [0.22, 0.215, -0.05], [0.35, 0.265, -0.045], [0.48, 0.335, -0.06],
    [0.585, 0.35, -0.07]),
  line(0.02, 4, [0.35, 0.265, -0.045], [0.43, 0.265, 0.02], [0.5, 0.29, 0.05]),
  line(0.018, 4, [0.48, 0.335, -0.06], [0.52, 0.43, -0.09], [0.545, 0.5, -0.1]),
  line(0.026, 4, [0.045, 0.2, -0.08], [0.1, 0.32, -0.14], [0.13, 0.43, -0.2], [0.19, 0.53, -0.25]),
  // its right
  line(0.052, 4, [-0.07, 0.19, -0.03], [-0.15, 0.31, -0.035], [-0.255, 0.41, -0.05], [-0.33, 0.52, -0.06],
    [-0.37, 0.61, -0.09]),
  line(0.021, 4, [-0.255, 0.41, -0.05], [-0.35, 0.43, -0.02], [-0.44, 0.49, 0.0]),
  line(0.018, 4, [-0.33, 0.52, -0.06], [-0.28, 0.6, -0.1], [-0.27, 0.67, -0.13]),
  line(0.045, 4, [-0.1, 0.14, -0.04], [-0.225, 0.205, -0.045], [-0.35, 0.275, -0.03], [-0.47, 0.31, -0.05],
    [-0.57, 0.375, -0.06]),
  line(0.02, 4, [-0.35, 0.275, -0.03], [-0.42, 0.36, -0.07], [-0.46, 0.44, -0.1]),
  line(0.018, 4, [-0.47, 0.31, -0.05], [-0.54, 0.285, 0.0], [-0.6, 0.3, 0.03]),
  line(0.027, 4, [-0.045, 0.2, -0.08], [-0.095, 0.31, -0.15], [-0.15, 0.4, -0.22], [-0.17, 0.52, -0.27]),
];

/** a branch lower than this at its foot grows from the head; the rest fork from one that does */
const FROM_HEAD = 0.21;

/** The head swelling up round each branch that grows from it, thinner than the branch where it leaves off. */
export function collars(b: Brush): void {
  CROWN.filter(({ points }) => points[0][1] < FROM_HEAD).forEach(({ points: [foot, next], r }, i) => {
    const along = (t: number): Vec3Tuple => [0, 1, 2].map((k) => foot[k] + (next[k] - foot[k]) * t) as Vec3Tuple;
    const collar = strand([along(-0.1), along(0.3), along(0.62)], [r * 1.75, r * 1.32, r * 0.84]);
    b.in(i % 2 ? PALE : WOOD).hide(collar, 0.03);
  });
}
