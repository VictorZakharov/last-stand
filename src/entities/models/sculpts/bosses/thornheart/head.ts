// The Elder Thornheart's head (m, its head joint's space, +z ahead): the face of a very old man in wood, a roll of bark
// over each green eye, a great warty nose, deep creases down past a mouth set hard, all of it over a beard of roots and
// moss down to its heart.
import type { Geometry, Vec3Tuple } from '../../../../../engine/api/index.ts';
import type { BodyForm, Brush } from '../../../form/bodyForm';
import { braid } from '../../../form/braid';
import { eyeball, eyeParts } from '../../../form/eyes';
import { lid, type EyeSeat } from '../../../form/sockets';
import { smoothed, strand } from '../../../form/strand';
import type { Joints } from '../../../rig';
import { ellipsoid } from '../../../sdf';
import { INSIDE, PALE, WOOD, WORN } from '../../barkhulk/tones';
import { collars } from './crown';

const EYE: EyeSeat = { at: [0.071, 0.092, 0.141], r: 0.029, turn: [0, 0.16, 0] };

const LID = { thick: 0.011, rows: 2, reach: 1.1 };

export const eye = (): Geometry => eyeball({
  r: EYE.r, iris: 0.66, pupil: 0.27, parts: eyeParts([0.42, 0.68, 0.02], 0.8, [0.05, 0.05, 0.02]), glint: 0.16,
}).rotateY(0.06).translate(...EYE.at);

export function headOf(form: BodyForm, j: Joints): void {
  const b = form.on(j.head, WOOD).hide(ellipsoid(0, 0.112, -0.005, 0.166, 0.138, 0.142), 0.03)
    .hide(ellipsoid(0, -0.02, 0.055, 0.128, 0.085, 0.085), 0.04);
  collars(b);
  // the nose: its bridge out from between the brows, and its great round bulb with warts on it
  b.in(PALE).hide(strand([[0, 0.118, 0.146], [0, 0.084, 0.184], [0, 0.058, 0.204]], [0.024, 0.03, 0.036]), 0.014);
  b.in(WORN[1]).hide(ellipsoid(0, 0.045, 0.219, 0.044, 0.039, 0.041), 0.014);
  b.in(WORN[0]);
  for (const [x, y, z, r] of [[0.021, 0.07, 0.246, 0.007], [-0.014, 0.079, 0.239, 0.006], [-0.03, 0.056, 0.246, 0.0065]]) {
    b.hide(ellipsoid(x, y, z, r, r, r), 0.005);
  }
  form.pair(j.head, j.head, (side) => faceSide(side), WOOD);
}

/** Its left side of the face. */
function faceSide(b: Brush): void {
  // the nose's wing and nostril
  b.in(WORN[1]).hide(ellipsoid(0.044, 0.036, 0.194, 0.0275, 0.025, 0.029), 0.009);
  b.cut(ellipsoid(0.024, 0.007, 0.213, 0.0105, 0.008, 0.014), 0.005);
  b.stain(ellipsoid(0.024, 0.007, 0.211, 0.012, 0.009, 0.014), INSIDE, 0.005);
  // the cheekbone, and three folds of bark from beside the nose out over the cheek
  b.in(PALE).hide(ellipsoid(0.104, 0.03, 0.094, 0.056, 0.042, 0.05), 0.018);
  b.hide(ellipsoid(0.142, 0.08, 0.0, 0.034, 0.07, 0.06), 0.045);
  const folds: [Vec3Tuple[], number, typeof WOOD][] = [
    [[[0.052, 0.052, 0.174], [0.092, 0.05, 0.156], [0.134, 0.066, 0.107], [0.158, 0.088, 0.05]], 0.018, WORN[1]],
    [[[0.058, 0.03, 0.172], [0.1, 0.014, 0.146], [0.14, 0.024, 0.094], [0.162, 0.05, 0.04]], 0.019, PALE],
    [[[0.05, 0.022, 0.174], [0.08, -0.012, 0.15], [0.112, -0.03, 0.112], [0.138, -0.024, 0.064]], 0.019, WORN[1]],
  ];
  for (const [line, r, tone] of folds) {
    b.in(tone).hide(strand(smoothed(line, 3), [r * 0.7, r * 1.05, r, r * 0.7]), 0.016);
  }
  // the eye: flesh of bark round it, opened as an almond, a lid lying on the ball above and below
  b.in(PALE).hide(ellipsoid(EYE.at[0] + 0.004, EYE.at[1], EYE.at[2] - 0.017, 0.056, 0.046, 0.038), 0.016);
  // (and a fold from over its inner corner down round its outer one to the cheekbone: under the brow's outer end the
  // socket stood open)
  const fold: Vec3Tuple[] = [[0.034, 0.12, 0.164], [0.07, 0.137, 0.172], [0.112, 0.125, 0.141], [0.14, 0.088, 0.09]];
  b.in(WORN[1]).hide(strand(smoothed(fold, 3), [0.013, 0.019, 0.022, 0.018]), 0.01);
  const seat = b.placed(EYE.at, EYE.turn);
  seat.cut(ellipsoid(0, 0, EYE.r, EYE.r * 1.06, EYE.r * 0.64, EYE.r * 0.8), EYE.r * 0.14);
  seat.stain(ellipsoid(0, 0, EYE.r * 0.7, EYE.r * 1.02, EYE.r * 0.5, EYE.r * 0.55), INSIDE, EYE.r * 0.08);
  lid(b, EYE, { edge: (round) => 0.56 + 0.09 * round - 0.44 * round * round, over: 1, ...LID, tone: PALE });
  lid(b, EYE, { edge: (round) => -0.46 + 0.08 * round + 0.36 * round * round, over: -1, ...LID, tone: WORN[1] });
  // the brow: a roll of bark, its inner end low against the other's, its grain wound along it
  const brow: Vec3Tuple[] = [
    [0.014, 0.14, 0.182], [0.052, 0.161, 0.196], [0.1, 0.169, 0.172], [0.142, 0.151, 0.116], [0.164, 0.113, 0.062],
  ];
  b.in(WOOD).hide(strand(smoothed(brow, 2), [0.018, 0.026, 0.031, 0.032, 0.031, 0.028, 0.024, 0.018, 0.012]), 0.008);
  braid({ along: brow, radii: [0.029, 0.043, 0.044, 0.036, 0.02], count: 6, turns: 0.3, thick: 0.34, steps: 11 })
    .forEach((shape, i) => b.in(WORN[i % 3]).hide(shape, 0.003));
  // furrows over it
  for (const [y, z] of [[0.198, 0.116], [0.223, 0.085]]) {
    const furrow: Vec3Tuple[] = [[0, y - 0.004, z + 0.012], [0.06, y + 0.004, z], [0.118, y - 0.022, z - 0.04]];
    b.in(y > 0.21 ? PALE : WOOD).hide(strand(smoothed(furrow, 3), [0.0135, 0.0085]), 0.015);
  }
  // the lips, down at their corners
  b.in(PALE).hide(strand(smoothed([[0, -0.012, 0.158], [0.04, -0.016, 0.15], [0.076, -0.04, 0.122]], 3), [0.014, 0.011]), 0.006);
  b.in(WORN[1]).hide(strand(smoothed([[0, -0.043, 0.158], [0.036, -0.046, 0.15], [0.07, -0.064, 0.124]], 3), [0.0165, 0.0125]), 0.006);
  b.cut(strand(smoothed([[0, -0.027, 0.174], [0.04, -0.031, 0.165], [0.08, -0.056, 0.136]], 3), [0.0042, 0.0038]), 0.003);
  b.stain(strand(smoothed([[0, -0.027, 0.166], [0.04, -0.031, 0.157], [0.08, -0.056, 0.13]], 3), [0.008, 0.007]), INSIDE, 0.004);
}

