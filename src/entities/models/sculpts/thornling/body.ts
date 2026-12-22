// The Thornling's body: roots braided into limbs, a basket of them for a chest with the sap's light inside, root toes,
// twig fingers, a tail of vine. Each part on its own joint (m), a limb hanging down -y.
import type { Node, Vec3Tuple } from '../../../../engine/api/index.ts';
import type { BodyForm, Brush } from '../../form/bodyForm';
import { smoothed, strand } from '../../form/strand';
import { basket, braid, wound } from '../../form/braid';
import { digit, type Claw, type DigitTones } from '../../form/digits';
import type { Joints } from '../../rig';
import { ellipsoid } from '../../sdf';
import type { Shape } from '../../sdf';
import { DARK, PALE, TIP, WOOD } from './tones';

const FURROW = 0.0035;
const TONES = [WOOD, PALE, WOOD, DARK];

const wind = (b: Brush, strands: Shape[], blend = FURROW): void => wound(b, strands, TONES, blend);

/** the chest's barrel, about its joint */
export const CHEST = { middle: [0, 0.055, 0] as Vec3Tuple, half: [0.118, 0.135, 0.092] as Vec3Tuple };

/** the roots over its left hip, from its waist onto its thigh (its hips' joint's space): each one's way and how thick */
const HIP_ROOTS: [Vec3Tuple[], number][] = [
  [[[-0.022, 0.125, 0.052], [0.006, 0.045, 0.079], [0.044, -0.03, 0.07], [0.082, -0.115, 0.05]], 0.0225],
  [[[0.012, 0.125, 0.057], [0.05, 0.055, 0.077], [0.082, -0.012, 0.07], [0.1, -0.12, 0.052]], 0.024],
  [[[0.045, 0.125, 0.04], [0.09, 0.062, 0.054], [0.12, -0.004, 0.044], [0.124, -0.115, 0.034]], 0.0245],
  [[[0.062, 0.12, 0.006], [0.112, 0.055, 0.008], [0.135, -0.01, 0.004], [0.134, -0.115, 0.002]], 0.0245],
  [[[0.05, 0.125, -0.036], [0.092, 0.058, -0.052], [0.118, -0.008, -0.048], [0.12, -0.115, -0.034]], 0.0245],
  [[[0.02, 0.125, -0.055], [0.05, 0.052, -0.08], [0.08, -0.02, -0.072], [0.096, -0.12, -0.046]], 0.024],
  [[[-0.018, 0.12, -0.055], [0.008, 0.04, -0.08], [0.042, -0.036, -0.07], [0.08, -0.115, -0.044]], 0.0225],
];

export function trunk(form: BodyForm, j: Joints): void {
  const hips = form.on(j.hips, WOOD);
  hips.hide(ellipsoid(0, 0.03, 0, 0.106, 0.09, 0.076), 0.02).hide(ellipsoid(0, 0.022, 0, 0.1, 0.048, 0.056), 0.02);
  // and between the legs three roots cross under it from the front to the back, one over another, high between the
  // thighs (any lower they hung there as a lump)
  wind(hips, [
    strand(smoothed([[-0.05, 0.1, 0.062], [-0.022, 0.045, 0.07], [0.022, 0.004, 0.046], [0.034, -0.012, 0], [0.012, 0.004, -0.052]], 3), [0.017, 0.021, 0.021, 0.02, 0.016]),
    strand(smoothed([[0.05, 0.1, 0.062], [0.024, 0.045, 0.066], [-0.02, 0.002, 0.043], [-0.034, -0.012, 0], [-0.012, 0.004, -0.052]], 3), [0.017, 0.02, 0.02, 0.02, 0.016]),
    strand(smoothed([[-0.01, 0.1, 0.066], [0.0, 0.04, 0.072], [0.0, -0.002, 0.046], [0.0, -0.014, 0], [0.0, 0.01, -0.06]], 3), [0.015, 0.018, 0.018, 0.018, 0.015]),
  ], 0.005);
  // the waist's roots run on down over it and part onto each thigh, before, beside and behind (a basket under an arch of
  // them read as a bare pelvis): each from under the waist, its foot in among the thigh's own
  form.pair(j.hips, j.hips, (s) => wind(s, HIP_ROOTS.map(([way, r]) => strand(smoothed(way, 3), [r * 0.8, r, r * 0.95, r * 0.3])), 0.007), WOOD);
  const spine = form.on(j.spine, WOOD);
  wind(spine, braid({ along: [[0, -0.04, 0], [0, 0.05, -0.004], [0, 0.15, 0]], radii: [0.082, 0.07, 0.084], count: 9, turns: 0.42, thick: 0.31 }), 0.0025);
  spine.hide(strand([[0, -0.04, 0], [0, 0.15, 0]], [0.06, 0.06]), 0.004);
  const chest = form.on(j.chest, WOOD);
  wind(chest, basket(CHEST.middle, CHEST.half, { count: 10, turns: 0.46, low: -0.92, high: 0.95, r: 0.0172, steps: 12 }), 0.002);
  const inner = CHEST.half.map((half) => half * 0.93) as Vec3Tuple;
  wind(chest, basket(CHEST.middle, inner, { count: 7, turns: -0.4, low: -0.92, high: 0.95, r: 0.0125, from: 0.04, steps: 10 }), 0.002);
  // the shoulders' yoke, roots over the basket's top
  form.pair(j.chest, j.chest, (s) => {
    wind(s, [
      // (each runs on into the arm: ended on the shoulder, they were knobs of bone)
      strand([[0.0, 0.17, 0.014], [0.06, 0.176, 0.018], [0.125, 0.146, 0.012], [0.165, 0.095, 0.004]], [0.018, 0.024, 0.022, 0.01]),
      strand([[0.01, 0.17, -0.03], [0.07, 0.165, -0.035], [0.13, 0.13, -0.022], [0.162, 0.08, -0.006]], [0.02, 0.023, 0.019, 0.01]),
      strand([[0.158, 0.115, 0.006], [0.122, 0.092, 0.034], [0.082, 0.045, 0.06], [0.03, 0.0, 0.082]], [0.01, 0.018, 0.017, 0.011]),
    ], 0.006);
  }, WOOD);
}

export function arm(form: BodyForm, shoulder: Node, elbow: Node, hand: Node, side: 1 | -1): void {
  form.sided(shoulder, side, WOOD, (b) => {
    b.hide(ellipsoid(0, 0, 0, 0.041, 0.043, 0.041), 0.014);
    b.hide(strand([[0, 0.0, 0], [0, -0.265, 0]], [0.029, 0.021]), 0.004);
    wind(b, braid({ along: [[-0.03, 0.045, 0], [0, 0.008, 0], [0.002, -0.1, 0.002], [0, -0.265, 0]], radii: [0.02, 0.05, 0.043, 0.032], count: 6, turns: 0.6, thick: 0.36, steps: 12 }), 0.002);
  });
  form.sided(elbow, side, WOOD, (b) => {
    b.in(PALE).hide(ellipsoid(0, 0, -0.004, 0.032, 0.033, 0.032), 0.01);
    b.hide(strand([[0, 0.0, 0], [0, -0.275, 0]], [0.022, 0.015]), 0.004);
    wind(b, braid({ along: [[0, 0.005, 0], [0.003, -0.1, 0], [0, -0.275, 0]], radii: [0.036, 0.04, 0.0245], count: 5, turns: 0.65, from: 0.12, thick: 0.4 }), 0.002);
  });
  form.sided(hand, side, WOOD, (b) => handOf(b.placed([0, 0, 0], [0, 0.6, 0])));
}

const HOOK: Claw = { long: 0.034, r: 0.0065, drop: 0.012 };
const TWIGS: DigitTones = { skin: WOOD, joint: PALE, nail: TIP };
const FINGERS: [number, number, number, number[], number, number[]][] = [
  [-0.026, 0.05, -0.28, [0.046, 0.037, 0.024], 0.0104, [0.1, 0.3, 0.3]],
  [-0.009, 0.056, -0.08, [0.052, 0.042, 0.027], 0.0108, [0.14, 0.34, 0.3]],
  [0.01, 0.055, 0.1, [0.05, 0.04, 0.026], 0.0104, [0.18, 0.38, 0.3]],
  [0.027, 0.048, 0.32, [0.042, 0.034, 0.023], 0.0096, [0.22, 0.4, 0.3]],
];

function handOf(b: Brush): void {
  b.hide(ellipsoid(0, -0.028, 0, 0.03, 0.034, 0.018), 0.01);
  for (const [x, down, splay, bones, r, bend] of FINGERS) {
    b.in(DARK).hide(strand([[x * 0.3, 0.004, 0.008], [x, -down, 0.004]], [0.0085, 0.009]), 0.004);
    digit(b, { from: [x, -down, 0], way: [Math.sin(splay), -Math.cos(splay), 0], bones, r, bend, claw: HOOK, waist: 0.8, knuckle: 1.2, taper: 0.88 }, TWIGS);
  }
  digit(b, { from: [-0.024, -0.016, -0.006], way: [-0.72, -0.55, -0.3], bones: [0.036, 0.031, 0.021], r: 0.0104, bend: [0, 0.22, 0.3], claw: HOOK, waist: 0.8, knuckle: 1.2 }, TWIGS);
}

export function leg(form: BodyForm, thigh: Node, knee: Node, ankle: Node, side: 1 | -1): void {
  form.sided(thigh, side, WOOD, (b) => {
    b.hide(strand([[-0.004, 0.0, 0], [0, -0.29, 0]], [0.04, 0.027]), 0.004);
    wind(b, braid({ along: [[-0.05, 0.05, 0], [-0.014, 0.014, 0.002], [0.002, -0.09, 0.004], [0, -0.29, 0]], radii: [0.03, 0.056, 0.061, 0.04], count: 7, turns: 0.5, thick: 0.34, steps: 12 }), 0.002);
  });
  form.sided(knee, side, WOOD, (b) => {
    b.in(PALE).hide(ellipsoid(0, 0.002, 0.012, 0.038, 0.037, 0.034), 0.012);
    b.hide(strand([[0, 0.0, 0], [0, -0.27, 0]], [0.027, 0.019]), 0.004);
    wind(b, braid({ along: [[0, 0.004, 0], [0.002, -0.1, -0.006], [0, -0.27, 0]], radii: [0.041, 0.046, 0.03], count: 6, turns: 0.55, from: 0.2, thick: 0.37 }), 0.002);
  });
  form.sided(ankle, side, WOOD, (b) => {
    b.hide(ellipsoid(0, -0.008, 0.004, 0.034, 0.034, 0.036), 0.012);
    // toes: roots spreading over the ground, one behind
    for (const [turn, long, r] of [[-0.62, 0.115, 0.015], [-0.18, 0.135, 0.0165], [0.24, 0.13, 0.016], [0.72, 0.105, 0.014], [2.9, 0.075, 0.014]]) {
      const [s, c] = [Math.sin(turn), Math.cos(turn)];
      b.in(turn > 0.2 && turn < 1 ? PALE : WOOD);
      b.hide(strand([[s * 0.008, 0.002, c * 0.008], [s * long * 0.36, -0.018, c * long * 0.36], [s * long * 0.7, -0.0335, c * long * 0.7], [s * long, -0.0395, c * long]],
        [r * 1.35, r * 1.15, r * 0.85, r * 0.35]), 0.007);
    }
    b.cut(ellipsoid(0, -2.0465, 0, 4, 2, 4), 0.002);
  });
}

/** The vine of its tail, along its joints. */
export function tail(form: BodyForm, joints: Node[]): void {
  joints.forEach((node, i) => {
    const r = 0.0185 * (1 - i * 0.12);
    const long = i === joints.length - 1 ? 0.07 : 0.076;
    form.on(node, i % 2 ? PALE : WOOD).hide(strand([[0, 0, 0.012], [0, 0.003, -long / 2], [0, 0, -long]], [r * 1.1, r * 0.9, r * 1.02]), 0.006);
  });
}
