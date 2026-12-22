// The Mossback's body under its moss: a barrel of a belly in rolls, gorilla arms, short thick legs (its head is
// head.ts's). Each part on its own joint (m), a limb hanging down -y.
import type { Node } from '../../../../engine/api/index.ts';
import { BodyForm, type Brush } from '../../form/bodyForm';
import { smoothed, strand } from '../../form/strand';
import { digit, toe, type Claw, type DigitTones } from '../../form/digits';
import type { Joints } from '../../rig';
import { ellipsoid } from '../../sdf';
import { DARK, HIDE, NAIL, PALE } from './tones';

const TONES: DigitTones = { skin: HIDE, joint: PALE, nail: NAIL };

/** A roll of hide across the front, `wide` to either side, bulging `ahead` at its middle. */
const roll = (y: number, wide: number, ahead: number, r: number, sag = 0.05): ReturnType<typeof strand> => strand(
  smoothed([[-wide, y + sag, 0], [-wide * 0.72, y + sag * 0.35, ahead * 0.72], [0, y, ahead], [wide * 0.72, y + sag * 0.35, ahead * 0.72], [wide, y + sag, 0]], 3),
  [r * 0.7, r * 0.7],
);

export function trunk(form: BodyForm, j: Joints): void {
  const hips = form.on(j.hips, HIDE);
  hips.hide(ellipsoid(0, 0.0, -0.01, 0.235, 0.15, 0.18), 0.05);
  form.pair(j.hips, j.hips, (s) => s.hide(ellipsoid(0.1, -0.05, -0.075, 0.125, 0.14, 0.11), 0.06), HIDE);
  const spine = form.on(j.spine, HIDE);
  spine.hide(ellipsoid(0, 0.13, 0.03, 0.27, 0.21, 0.225), 0.06);
  spine.in(PALE);
  spine.hide(roll(0.0, 0.225, 0.205, 0.062), 0.022).hide(roll(0.1, 0.25, 0.225, 0.066), 0.022).hide(roll(0.205, 0.26, 0.215, 0.066), 0.022);
  const chest = form.on(j.chest, HIDE);
  chest.hide(ellipsoid(0, 0.12, -0.02, 0.33, 0.24, 0.24), 0.06);
  chest.hide(ellipsoid(0, 0.27, -0.13, 0.36, 0.23, 0.28), 0.08);
  // the throat's folds, hung under the jaw
  chest.hide(roll(0.045, 0.22, 0.215, 0.06), 0.022).hide(roll(0.14, 0.2, 0.225, 0.062), 0.022).hide(roll(0.235, 0.17, 0.21, 0.066), 0.025);
}

export function arm(form: BodyForm, shoulder: Node, elbow: Node, hand: Node, side: 1 | -1): void {
  form.sided(shoulder, side, HIDE, (b) => {
    b.hide(ellipsoid(0.0, 0.0, 0.0, 0.155, 0.15, 0.15), 0.05);
    b.hide(strand([[0.0, -0.03, 0], [0.012, -0.22, 0.004], [0, -0.4, 0]], [0.132, 0.124, 0.1]), 0.05);
    b.hide(ellipsoid(-0.01, -0.21, 0.055, 0.082, 0.13, 0.07), 0.03);
    b.in(PALE).hide(strand([[-0.07, -0.335, 0.06], [0, -0.345, 0.1], [0.075, -0.335, 0.05]], [0.026, 0.03, 0.026]), 0.02);
  });
  form.sided(elbow, side, HIDE, (b) => {
    b.hide(strand([[0, 0.0, 0], [0.012, -0.14, 0.004], [0.004, -0.29, 0], [0, -0.42, 0]], [0.104, 0.132, 0.112, 0.086]), 0.04);
    b.hide(ellipsoid(0.05, -0.12, 0.03, 0.082, 0.14, 0.09), 0.03);
    b.in(DARK).hide(ellipsoid(0, 0.005, -0.075, 0.055, 0.06, 0.045), 0.03);
    b.in(PALE);
    for (const [y, r] of [[-0.35, 0.105], [-0.395, 0.099]]) {
      b.hide(strand([[-r * 0.8, y, 0.03], [0, y - 0.01, r * 0.8], [r * 0.8, y, 0.03]], [0.02, 0.024, 0.02]), 0.016);
    }
  });
  form.sided(hand, side, HIDE, (b) => handOf(b.placed([0, 0, 0], [0, 0.55, 0])));
}

const HOOK: Claw = { long: 0.07, r: 0.0235, drop: 0.022 };
/** its four fingers: where each knuckle is (across, down), its splay, its bones, radius and bends */
const FINGERS: [number, number, number, number[], number, number[]][] = [
  [-0.088, 0.122, -0.2, [0.078, 0.06, 0.044], 0.032, [0.1, 0.36, 0.36]],
  [-0.03, 0.14, -0.05, [0.086, 0.066, 0.046], 0.034, [0.14, 0.4, 0.36]],
  [0.03, 0.136, 0.09, [0.082, 0.062, 0.044], 0.033, [0.18, 0.44, 0.36]],
  [0.086, 0.116, 0.25, [0.066, 0.05, 0.04], 0.029, [0.22, 0.46, 0.36]],
];

/** A hand like a shovel, its palm to -z, its thumb to -x (its left hand's). */
function handOf(b: Brush): void {
  b.hide(ellipsoid(0, -0.075, 0, 0.108, 0.095, 0.056), 0.04);
  b.hide(ellipsoid(0, -0.005, 0, 0.082, 0.07, 0.07), 0.04);
  for (const [x, down, splay, bones, r, bend] of FINGERS) {
    b.in(HIDE).hide(strand([[x * 0.5, -0.03, 0.026], [x, -down, 0.012]], [0.03, 0.034]), 0.02);
    digit(b, { from: [x, -down, 0], way: [Math.sin(splay), -Math.cos(splay), 0], bones, r, bend, claw: HOOK, waist: 0.93, taper: 0.93, knuckle: 1.1 }, TONES);
  }
  b.in(HIDE).hide(ellipsoid(-0.075, -0.055, -0.028, 0.05, 0.06, 0.044), 0.03);
  digit(b, { from: [-0.095, -0.06, -0.026], way: [-0.62, -0.68, -0.3], bones: [0.066, 0.058, 0.04], r: 0.037, bend: [0, 0.3, 0.32], claw: HOOK, waist: 0.93, taper: 0.93 }, TONES);
}

export function leg(form: BodyForm, thigh: Node, knee: Node, ankle: Node, side: 1 | -1): void {
  form.sided(thigh, side, HIDE, (b) => {
    b.hide(strand([[0.018, -0.02, 0], [0.012, -0.18, 0.008], [0.004, -0.36, 0]], [0.128, 0.126, 0.104]), 0.035);
    b.in(PALE).hide(strand([[-0.07, -0.32, 0.055], [0, -0.33, 0.098], [0.08, -0.32, 0.055]], [0.026, 0.032, 0.026]), 0.02);
  });
  form.sided(knee, side, HIDE, (b) => {
    b.hide(strand([[0.002, 0.0, 0], [0.008, -0.13, -0.006], [0, -0.33, 0]], [0.102, 0.112, 0.092]), 0.03);
    b.hide(ellipsoid(0.002, -0.0, 0.06, 0.07, 0.062, 0.052), 0.03);
    b.in(PALE).hide(strand([[-0.07, -0.3, 0.04], [0, -0.312, 0.09], [0.07, -0.3, 0.04]], [0.022, 0.026, 0.022]), 0.018);
  });
  form.sided(ankle, side, HIDE, footOf);
}

const NAILS: Claw = { long: 0.07, r: 0.03, drop: 0.014 };

/** A broad bare foot, its sole 6 cm under its joint. */
function footOf(b: Brush): void {
  b.hide(ellipsoid(0, 0.0, -0.01, 0.092, 0.066, 0.092), 0.04);
  b.hide(ellipsoid(0, -0.018, 0.07, 0.096, 0.052, 0.1), 0.04);
  for (const [x, ahead, r] of [[-0.066, 0.122, 0.036], [0, 0.138, 0.038], [0.066, 0.118, 0.034]]) {
    toe(b.in(HIDE), { from: [x * 0.7, -0.01, 0.06], ball: [x, -0.026, ahead], long: 0.045, r, claw: NAILS }, TONES);
  }
  b.cut(ellipsoid(0, -2.06, 0, 4, 2, 4), 0.008);
}
