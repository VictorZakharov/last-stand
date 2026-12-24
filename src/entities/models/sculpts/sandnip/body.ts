// The Sandnip's body: a round belly ringed like a grub's, a shield over its shoulders, six thin jointed limbs (the middle
// two folded on its belly), two hooked fingers and a thumb, two-toed feet. Each part on its own joint (m).
import type { Node } from '../../../../engine/api/index.ts';
import type { BodyForm, Brush } from '../../form/bodyForm';
import { digit, toe, type Claw, type DigitTones } from '../../form/digits';
import { strand } from '../../form/strand';
import type { Joints } from '../../rig';
import { ellipsoid } from '../../sdf';
import { BELLY, BRONZE, CLAW, GOLD, KNOB, SHELL } from './tones';

export function trunk(form: BodyForm, j: Joints): void {
  const chest = form.on(j.chest, BELLY);
  chest.hide(ellipsoid(0, 0.04, -0.01, 0.125, 0.13, 0.1), 0.03);
  chest.hide(ellipsoid(0, 0.02, 0.035, 0.1, 0.13, 0.085), 0.02);
  // the shield over its shoulders, its rim gold
  chest.in(SHELL).hide(ellipsoid(0, 0.148, -0.018, 0.178, 0.062, 0.135), 0.008);
  chest.stain(ellipsoid(0, 0.108, -0.018, 0.4, 0.022, 0.4), GOLD, 0.006);
  form.pair(j.chest, j.chest, (s) => {
    s.in(BRONZE).hide(strand([[0.09, -0.02, 0.05], [0.165, -0.055, 0.1]], [0.021, 0.017]), 0.008);
    s.in(KNOB).hide(ellipsoid(0.165, -0.055, 0.1, 0.02, 0.02, 0.02), 0.004);
    s.in(BRONZE).hide(strand([[0.165, -0.055, 0.1], [0.12, -0.105, 0.15], [0.05, -0.1, 0.158]], [0.0165, 0.014, 0.008]), 0.004);
  });
  const spine = form.on(j.spine, BELLY);
  spine.hide(ellipsoid(0, 0.045, 0.02, 0.135, 0.15, 0.122), 0.03);
  const hips = form.on(j.hips, BELLY);
  hips.hide(ellipsoid(0, 0.0, -0.005, 0.115, 0.085, 0.1), 0.035);
  form.on(j.neck, BRONZE).hide(strand([[0, -0.04, 0], [0, 0.05, 0.004], [0, 0.13, 0.012]], [0.072, 0.066, 0.066]), 0.02);
}

const HOOK: Claw = { long: 0.034, r: 0.0105, drop: 0.014 };
const TONES: DigitTones = { skin: BRONZE, joint: KNOB, nail: CLAW };

export function arm(form: BodyForm, shoulder: Node, elbow: Node, hand: Node, side: 1 | -1): void {
  form.sided(shoulder, side, BRONZE, (b) => {
    b.in(KNOB).hide(ellipsoid(0.004, -0.004, 0, 0.04, 0.04, 0.04), 0.008);
    b.in(BRONZE).hide(strand([[0, -0.02, 0], [0.006, -0.1, 0], [0, -0.19, 0]], [0.026, 0.036, 0.022]), 0.008);
  });
  form.sided(elbow, side, BRONZE, (b) => {
    b.in(KNOB).hide(ellipsoid(0, 0, 0, 0.028, 0.026, 0.028), 0.005);
    // (a digger's forearm: broad, toothed along its edge: `teeth` in pieces.ts)
    b.in(BRONZE).hide(strand([[0, -0.015, 0], [0.008, -0.12, 0], [0, -0.2, 0]], [0.023, 0.046, 0.026]), 0.006);
  });
  form.sided(hand, side, BRONZE, (b) => {
    b.hide(ellipsoid(0, -0.02, 0, 0.034, 0.036, 0.024), 0.01);
    for (const [x, splay] of [[-0.017, -0.16], [0.019, 0.18]]) {
      digit(b, { from: [x, -0.045, 0], way: [Math.sin(splay), -Math.cos(splay), 0], bones: [0.04, 0.03], r: 0.0165, bend: [0.16, 0.4], claw: HOOK, waist: 0.9, taper: 0.88 }, TONES);
    }
    digit(b, { from: [-0.026, -0.018, -0.006], way: [-0.7, -0.6, -0.3], bones: [0.032, 0.024], r: 0.0145, bend: [0, 0.3], claw: HOOK, waist: 0.9 }, TONES);
  });
}

export function leg(form: BodyForm, thigh: Node, knee: Node, ankle: Node, side: 1 | -1): void {
  form.sided(thigh, side, BRONZE, (b) => {
    b.hide(strand([[-0.01, 0.0, 0], [0.004, -0.1, 0.008], [0, -0.24, 0]], [0.054, 0.05, 0.028]), 0.02);
  });
  form.sided(knee, side, BRONZE, (b) => {
    b.in(KNOB).hide(ellipsoid(0, 0, 0.006, 0.036, 0.034, 0.036), 0.006);
    b.in(BRONZE).hide(strand([[0, -0.01, 0], [0.002, -0.09, -0.004], [0, -0.225, 0]], [0.028, 0.035, 0.021]), 0.006);
  });
  form.sided(ankle, side, BRONZE, footOf);
}

const NAIL: Claw = { long: 0.028, r: 0.012, drop: 0.007 };

/** A foot, its sole 4 cm under its joint. */
function footOf(b: Brush): void {
  b.in(KNOB).hide(ellipsoid(0, -0.008, -0.004, 0.026, 0.026, 0.028), 0.006);
  b.in(BRONZE).hide(strand([[0, -0.015, 0], [0, -0.024, 0.05]], [0.026, 0.026]), 0.01);
  for (const x of [-0.024, 0.024]) toe(b.in(BRONZE), { from: [x * 0.5, -0.02, 0.035], ball: [x, -0.028, 0.075], long: 0.034, r: 0.0175, claw: NAIL }, TONES);
  toe(b.in(BRONZE), { from: [0, -0.02, -0.015], ball: [0, -0.028, -0.045], long: 0.02, r: 0.014, claw: NAIL }, TONES);
  b.cut(ellipsoid(0, -2.042, 0, 4, 2, 4), 0.003);
}
