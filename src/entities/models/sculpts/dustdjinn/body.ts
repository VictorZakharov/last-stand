// The Dust Djinn's body: a broad strongman's chest and arms over a narrow waist, melting into sand at the hips; a big
// glad face, a wide grin, long pointed ears, two short horns and a crest and beard of blown sand. Each part on its own joint (m).
import type { Geometry, Node, Vec3Tuple } from '../../../../engine/api/index.ts';
import type { BodyForm, Brush } from '../../form/bodyForm';
import { digit, type DigitTones } from '../../form/digits';
import { eyeball, eyeParts } from '../../form/eyes';
import { placed } from '../../form/pieces';
import { bothSides, spikes } from '../../form/spikes';
import { smoothed, strand } from '../../form/strand';
import type { Joints } from '../../rig';
import { ellipsoid } from '../../sdf';
import { DARK_SAND, DEEP, INSIDE, LIGHT_SAND, LIP, NAIL, SAND, SKIN, WARM } from './tones';

export function trunk(form: BodyForm, j: Joints): void {
  const chest = form.on(j.chest, SKIN);
  chest.hide(ellipsoid(0, 0.07, -0.012, 0.185, 0.17, 0.12), 0.04);
  form.pair(j.chest, j.chest, (s) => {
    s.hide(ellipsoid(0.09, 0.1, 0.066, 0.1, 0.074, 0.062), 0.018);
    s.hide(strand([[0.04, 0.235, -0.03], [0.14, 0.205, -0.02], [0.25, 0.18, 0]], [0.055, 0.066, 0.06]), 0.045);
    s.hide(ellipsoid(0.13, 0.03, -0.045, 0.07, 0.13, 0.066), 0.03);
    s.in(DEEP).hide(ellipsoid(0.105, 0.075, 0.127, 0.012, 0.011, 0.006), 0.004);
  }, SKIN);
  const spine = form.on(j.spine, SKIN);
  spine.hide(ellipsoid(0, 0.08, -0.004, 0.128, 0.18, 0.094), 0.04);
  form.pair(j.spine, j.spine, (s) => {
    for (const [y, r] of [[0.16, 0.036], [0.095, 0.036], [0.032, 0.034]]) s.hide(ellipsoid(0.037, y, 0.074, 0.037, r * 0.86, 0.022), 0.012);
  }, SKIN);
  const hips = form.on(j.hips, SKIN);
  hips.hide(ellipsoid(0, 0.02, 0, 0.128, 0.12, 0.1), 0.04);
  hips.stain(ellipsoid(0, -0.12, 0, 0.4, 0.17, 0.4), SAND, 0.06, true);
  form.on(j.neck, SKIN).hide(strand([[0, -0.05, -0.02], [0, 0.03, -0.006], [0, 0.13, 0.004]], [0.09, 0.07, 0.066]), 0.04);
}

export function arm(form: BodyForm, shoulder: Node, elbow: Node, hand: Node, side: 1 | -1): void {
  form.sided(shoulder, side, SKIN, (b) => {
    b.hide(ellipsoid(0.008, -0.022, 0, 0.076, 0.092, 0.076), 0.02);
    b.hide(strand([[0, -0.05, 0], [0, -0.16, 0], [0, -0.3, 0]], [0.055, 0.052, 0.043]), 0.02);
    b.hide(ellipsoid(0.002, -0.17, 0.022, 0.046, 0.075, 0.042), 0.018);
  });
  form.sided(elbow, side, SKIN, (b) => {
    b.hide(strand([[0, 0, 0], [0.006, -0.08, 0], [0, -0.27, 0]], [0.044, 0.057, 0.034]), 0.02);
  });
  form.sided(hand, side, SKIN, (b) => handOf(b.placed([0, 0, 0], [0, 0.5, 0])));
}

const TONES: DigitTones = { skin: SKIN, joint: SKIN, nail: NAIL };

function handOf(b: Brush): void {
  b.hide(ellipsoid(0, -0.05, 0, 0.045, 0.054, 0.025), 0.018);
  for (const [x, splay, long] of [[-0.033, -0.2, 0.9], [-0.011, -0.06, 1.05], [0.013, 0.08, 1], [0.034, 0.22, 0.82]]) {
    digit(b, {
      from: [x, -0.088, 0], way: [Math.sin(splay), -Math.cos(splay), 0], bones: [0.045 * long, 0.034 * long, 0.026 * long], r: 0.0135, bend: [0.05, 0.2, 0.2],
      waist: 0.92, knuckle: 1.04, claw: { long: 0.012, r: 0.0065, drop: 0.002 },
    }, TONES);
  }
  digit(b, { from: [-0.036, -0.032, -0.006], way: [-0.78, -0.6, -0.2], bones: [0.042, 0.032], r: 0.0155, bend: [0, 0.2], waist: 0.92, knuckle: 1.04, claw: { long: 0.01, r: 0.007, drop: 0.002 } }, TONES);
}

const EYE = { at: [0.044, 0.148, 0.084] as Vec3Tuple, turn: [0, 0.18, 0] as Vec3Tuple };
export const eye = (): Geometry => placed(eyeball({
  r: 0.0285, iris: 0.78, pupil: 0.4, parts: eyeParts([1.0, 0.72, 0.16], 0.9, [0.85, 0.8, 0.7]), glint: 0.26,
}), EYE.at, EYE.turn);

/** the grin's line, `up` over it */
const grin = (up: number, out: number): Vec3Tuple[] => smoothed([
  [-0.062, 0.079 + up, 0.076 + out], [-0.03, 0.058 + up, 0.108 + out], [0, 0.053 + up, 0.117 + out], [0.03, 0.058 + up, 0.108 + out], [0.062, 0.079 + up, 0.076 + out],
], 3);

export function headOf(form: BodyForm, j: Joints): void {
  const b = form.on(j.head, SKIN);
  b.hide(ellipsoid(0, 0.155, -0.01, 0.112, 0.118, 0.118), 0.02);
  b.hide(ellipsoid(0, 0.075, 0.035, 0.092, 0.07, 0.08), 0.03);
  b.hide(ellipsoid(0, 0.022, 0.082, 0.036, 0.028, 0.03), 0.026);
  // a short broad nose
  b.hide(strand(smoothed([[0, 0.152, 0.102], [0, 0.126, 0.119], [0, 0.108, 0.125]], 3), [0.012, 0.0145, 0.018, 0.02]), 0.012);
  form.pair(j.head, j.head, (s) => {
    s.hide(ellipsoid(0.017, 0.104, 0.119, 0.0125, 0.0105, 0.0125), 0.008);
    s.in(WARM).hide(ellipsoid(0.064, 0.094, 0.072, 0.032, 0.027, 0.03), 0.014);
    const lid = s.placed(EYE.at, EYE.turn);
    lid.cut(ellipsoid(0, 0, 0.006, 0.031, 0.025, 0.03), 0.004);
    lid.in(DEEP).hide(strand(smoothed([[-0.032, 0.0, 0.014], [-0.006, 0.0215, 0.027], [0.022, 0.016, 0.019], [0.036, -0.002, 0.002]], 3), [0.0062]), 0.003);
    lid.in(SKIN).hide(strand(smoothed([[-0.032, -0.004, 0.014], [0, -0.0215, 0.025], [0.034, -0.006, 0.004]], 3), [0.006]), 0.004);
    // brows raised in glee, of sand
    s.in(DARK_SAND).hide(strand(smoothed([[0.016, 0.188, 0.113], [0.046, 0.207, 0.099], [0.082, 0.194, 0.066], [0.102, 0.202, 0.03]], 3), [0.0085, 0.0115, 0.0115, 0.011, 0.009, 0.0075, 0.005, 0.003]), 0.003);
    // a pointed ear, laid back
    s.in(SKIN).hide(strand(smoothed([[0.104, 0.118, -0.005], [0.138, 0.15, -0.022], [0.182, 0.2, -0.055]], 3), [0.024, 0.022, 0.019, 0.016, 0.011, 0.006, 0.0025]), 0.01);
    s.cut(strand([[0.12, 0.132, 0.01], [0.152, 0.17, -0.02]], [0.0115, 0.005]), 0.005);
  }, SKIN);
  // the grin, its lips and the dark behind its teeth
  b.cut(strand(grin(0, 0), [0.0135, 0.016, 0.0185, 0.0195, 0.0195, 0.0195, 0.0195, 0.0195, 0.0195, 0.0195, 0.0185, 0.016, 0.0135]), 0.004);
  b.stain(strand(grin(0, -0.004), [0.017, 0.02, 0.022]), INSIDE, 0.003);
  b.in(LIP).over(strand(grin(0.0195, 0.002), [0.0058]), 0.004);
  b.over(strand(grin(-0.0195, 0.0), [0.0066]), 0.004);
}

/** Its teeth: a bright row in the grin. */
export const teeth = (): Geometry => spikes([-4, -3, -2, -1, 0, 1, 2, 3].map((i) => {
  const x = (i + 0.5) * 0.0134, far = Math.abs(x) / 0.062;
  return { at: [x, 0.0715 + 0.025 * far ** 2, 0.106 - 0.036 * far ** 1.8] as Vec3Tuple, way: [0, -1, 0.05] as Vec3Tuple, long: 0.0215, r: 0.0076, sides: 8, segments: 5, taper: 0.12 };
}), [0.8, 0.74, 0.6], [0.95, 0.92, 0.82]);

/** Its beard, of sand: a fork of two short locks blown to either side, a smaller one in the middle. */
export const beard = (): Geometry => spikes([1, 0, -1].map((s) => ({
  at: [0, 0.02, 0.09] as Vec3Tuple, way: [s, -1, 0.4] as Vec3Tuple, long: 0.14, r: s ? 0.027 : 0.021, ridges: 5, depth: 0.09, sides: 9, segments: 18, taper: 0.75,
  path: [[s * 0.022, 0.03, 0.084], [s * 0.032, -0.02, 0.112], [s * 0.05, -0.062, 0.12], [s * 0.088, -0.09 + (s ? 0 : -0.012), 0.112]] as Vec3Tuple[],
})), SAND, LIGHT_SAND);

/** Its horns: short, stout, turned up and in. */
export const horns = (): Geometry => spikes(bothSides([{
  at: [0.07, 0.232, 0.03], way: [0.9, 0.75, 0.2], long: 0.15, r: 0.026, hook: [-0.055, 0.045, 0], ridges: 7, depth: 0.09, sides: 10, segments: 16, taper: 0.7,
}]), NAIL, [0.5, 0.3, 0.12]);

/** The crest of blown sand it has for hair, on its own joint: locks swept up and back, each curled at its tip. */
export const crest = (): Geometry => spikes([
  [0, 0.06, 0.3, 0.046], [0.045, 0.03, 0.27, 0.042], [-0.045, 0.03, 0.28, 0.042], [0.02, -0.02, 0.33, 0.046], [-0.03, -0.025, 0.31, 0.044],
  [0.075, -0.02, 0.23, 0.036], [-0.075, -0.02, 0.22, 0.036], [0.04, -0.075, 0.26, 0.04], [-0.045, -0.075, 0.27, 0.04], [0, -0.09, 0.24, 0.04],
].map(([x, z, long, r], i) => ({
  at: [x, 0, z] as Vec3Tuple, way: [x * 2.2, 1, -0.45 + z * 3] as Vec3Tuple, long, r, sides: 8, segments: 16, taper: 0.72,
  hook: [x * 0.3 + 0.02 * Math.sin(i * 2.1), -0.05, -0.13] as Vec3Tuple, curl: [0.02 * Math.cos(i * 1.7), 0.07, 0.01] as Vec3Tuple,
})), DARK_SAND, LIGHT_SAND);
