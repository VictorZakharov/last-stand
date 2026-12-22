// The Voidling's body: a slight round chest over a soft belly, smooth lithe limbs, three fingers and a thumb, stout
// three-toed feet, a tail thinning to its spade. Each part on its own joint (m), a limb hanging down -y.
import type { Node, Vec3Tuple } from '../../../../engine/api/index.ts';
import type { BodyForm, Brush } from '../../form/bodyForm';
import { strand } from '../../form/strand';
import { digit, toe, type Claw, type DigitTones } from '../../form/digits';
import type { Joints } from '../../rig';
import { ellipsoid } from '../../sdf';
import { CLAW, HARD, PALE, SKIN } from './tones';

export function trunk(form: BodyForm, j: Joints): void {
  const chest = form.on(j.chest, SKIN);
  chest.hide(ellipsoid(0, 0.05, -0.004, 0.102, 0.13, 0.084), 0.035);
  form.pair(j.chest, j.chest, (s) => {
    s.hide(strand([[0.03, 0.13, -0.012], [0.09, 0.128, -0.008], [0.15, 0.12, 0]], [0.042, 0.038, 0.036]), 0.035);
    s.hide(ellipsoid(0.055, 0.09, -0.068, 0.042, 0.055, 0.022), 0.025);
  }, SKIN);
  chest.stain(ellipsoid(0, 0.04, 0.105, 0.09, 0.2, 0.1), PALE, 0.024);
  form.on(j.neck).stain(ellipsoid(0, 0.02, 0.06, 0.04, 0.13, 0.05), PALE, 0.024);
  form.pair(j.chest, j.chest, (s) => s.hide(strand([[0.02, 0.2, -0.02], [0.07, 0.165, -0.02], [0.14, 0.128, -0.004]], [0.042, 0.038, 0.036]), 0.045), SKIN);
  const spine = form.on(j.spine, SKIN);
  // (one round pot of a belly, no waist)
  spine.hide(ellipsoid(0, 0.05, 0.012, 0.099, 0.13, 0.088), 0.04);
  spine.hide(ellipsoid(0, 0.02, 0.036, 0.082, 0.082, 0.068), 0.035);
  spine.stain(ellipsoid(0, 0.045, 0.12, 0.092, 0.13, 0.105), PALE, 0.028);
  // (its navel)
  spine.cut(ellipsoid(0, 0.018, 0.105, 0.0045, 0.0065, 0.011), 0.005);
  const hips = form.on(j.hips, SKIN);
  hips.hide(ellipsoid(0, 0.022, 0, 0.094, 0.056, 0.07), 0.04);
  // (one low swell its tail grows out of)
  hips.hide(ellipsoid(0, -0.004, -0.034, 0.088, 0.05, 0.04), 0.045);
}

export function arm(form: BodyForm, shoulder: Node, elbow: Node, hand: Node, side: 1 | -1): void {
  form.sided(shoulder, side, SKIN, (b) => {
    b.hide(ellipsoid(0.004, -0.004, 0, 0.047, 0.05, 0.047), 0.02);
    b.hide(strand([[0, -0.02, 0], [0.002, -0.09, 0.002], [0, -0.2, 0]], [0.0432, 0.0408, 0.0318]), 0.02);
  });
  form.sided(elbow, side, SKIN, (b) => {
    b.hide(strand([[0, 0, 0], [0.002, -0.06, 0.001], [0, -0.2, 0]], [0.0342, 0.0378, 0.025]), 0.016);
    b.in(HARD).hide(ellipsoid(0, 0.004, -0.02, 0.014, 0.018, 0.012), 0.012);
  });
  form.sided(hand, side, SKIN, (b) => handOf(b.placed([0, 0, 0], [0, 0.6, 0])));
}

const HOOK: Claw = { long: 0.026, r: 0.0072, drop: 0.009 };
const TONES: DigitTones = { skin: SKIN, joint: SKIN, nail: CLAW };
/** its three fingers: where each knuckle is (across, down), its splay, its bones, radius and bends */
const FINGERS: [number, number, number, number[], number, number[]][] = [
  [-0.0245, 0.055, -0.17, [0.032, 0.025, 0.018], 0.0112, [0.14, 0.34, 0.28]],
  [0.0005, 0.06, 0.0, [0.036, 0.028, 0.019], 0.0116, [0.2, 0.38, 0.28]],
  [0.0245, 0.054, 0.18, [0.031, 0.024, 0.018], 0.0108, [0.26, 0.42, 0.28]],
];

/** A hand, its palm to -z, its thumb to -x (its left hand's). */
function handOf(b: Brush): void {
  b.hide(ellipsoid(0, -0.032, 0, 0.031, 0.034, 0.0165), 0.012);
  b.hide(ellipsoid(0, -0.002, 0, 0.0205, 0.022, 0.0175), 0.014);
  for (const [x, down, splay, bones, r, bend] of FINGERS) {
    digit(b, { from: [x, -down, 0], way: [Math.sin(splay), -Math.cos(splay), 0], bones, r, bend, claw: HOOK, waist: 0.94, knuckle: 1.05, taper: 0.93 }, TONES);
  }
  b.in(SKIN).hide(ellipsoid(-0.021, -0.022, -0.007, 0.0145, 0.02, 0.0125), 0.01);
  digit(b, { from: [-0.025, -0.022, -0.006], way: [-0.66, -0.62, -0.3], bones: [0.028, 0.024, 0.017], r: 0.0114, bend: [0, 0.2, 0.26], claw: HOOK, waist: 0.94, knuckle: 1.05, taper: 0.93 }, TONES);
}

export function leg(form: BodyForm, thigh: Node, knee: Node, ankle: Node, side: 1 | -1): void {
  form.sided(thigh, side, SKIN, (b) => {
    b.hide(strand([[-0.014, 0.0, 0], [-0.002, -0.1, 0.006], [0, -0.26, 0]], [0.065, 0.061, 0.041]), 0.045);
    b.hide(ellipsoid(-0.05, -0.03, 0, 0.045, 0.05, 0.05), 0.04);
    b.hide(ellipsoid(0.012, -0.11, 0.02, 0.04, 0.09, 0.035), 0.02);
  });
  form.sided(knee, side, SKIN, (b) => {
    b.hide(ellipsoid(0, 0, 0.012, 0.041, 0.04, 0.037), 0.016);
    b.hide(strand([[0, 0, 0], [0.002, -0.08, -0.004], [0, -0.235, 0]], [0.0432, 0.0414, 0.0294]), 0.016);
    b.hide(ellipsoid(0.002, -0.08, -0.022, 0.034, 0.064, 0.031), 0.016);
  });
  form.sided(ankle, side, SKIN, footOf);
}

const NAIL: Claw = { long: 0.019, r: 0.0085, drop: 0.005 };

/** A foot, its sole 5 cm under its joint. */
function footOf(b: Brush): void {
  b.hide(ellipsoid(0, -0.02, -0.012, 0.0285, 0.033, 0.034), 0.016);
  b.hide(strand([[0, -0.012, 0.004], [0, -0.024, 0.036], [0, -0.032, 0.062]], [0.0285, 0.0275, 0.0235]), 0.016);
  for (const [x, ahead, long] of [[-0.0265, 0.062, 0.025], [0, 0.071, 0.028], [0.0265, 0.06, 0.024]]) {
    toe(b.in(SKIN), { from: [x * 0.6, -0.022, 0.034], ball: [x, -0.034, ahead], long, r: 0.0158, claw: NAIL }, TONES);
  }
  b.cut(ellipsoid(0, -2.0495, 0, 4, 2, 4), 0.003);
}

/** The tail along its joints. */
export function tail(form: BodyForm, hips: Node, joints: Node[]): void {
  form.on(hips, SKIN).hide(strand([[0, 0.012, -0.02], [0, 0.004, -0.08]], [0.044, 0.028]), 0.034);
  const thick = (i: number): number => 0.027 * (1 - i * 0.098);
  joints.forEach((node, i) => {
    const along: Vec3Tuple[] = [[0, 0, 0.004], [0, 0, -0.1]];
    form.on(node, SKIN).hide(strand(along, [thick(i), thick(i + 1)]), 0.008);
  });
}
