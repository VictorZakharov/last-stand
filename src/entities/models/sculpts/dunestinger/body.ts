// The Dunestinger's body: a great plated trunk, its belly ringed and pale, shoulders under domes of shell, thick jointed
// limbs, pincers as large as its chest, a broad low head. Each part on its own joint (m, before the model's scale).
import type { Geometry, Node, Vec3Tuple } from '../../../../engine/api/index.ts';
import type { BodyForm } from '../../form/bodyForm';
import { eyeball, eyeParts } from '../../form/eyes';
import { placed } from '../../form/pieces';
import { smoothed, strand } from '../../form/strand';
import type { Joints } from '../../rig';
import { ellipsoid } from '../../sdf';
import { AMBER, BELLY, DARK, INSIDE, JOINT, SHELL } from './tones';

export function trunk(form: BodyForm, j: Joints): void {
  const chest = form.on(j.chest, BELLY);
  chest.hide(ellipsoid(0, 0.06, 0.02, 0.32, 0.28, 0.22), 0.05);
  // the plates over its back, each lapping the one below, and two over its breast
  for (const [y, z, wide, high, deep] of [[0.2, -0.05, 0.37, 0.14, 0.27], [0.07, -0.085, 0.36, 0.12, 0.25], [-0.055, -0.09, 0.325, 0.11, 0.225]]) {
    chest.in(SHELL).hide(ellipsoid(0, y, z, wide, high, deep), 0.007);
  }
  chest.in(SHELL).hide(ellipsoid(0, 0.19, 0.06, 0.34, 0.115, 0.215), 0.008);
  chest.in(AMBER).hide(ellipsoid(0, 0.085, 0.07, 0.295, 0.085, 0.195), 0.008);
  form.pair(j.chest, j.chest, (s) => {
    s.in(SHELL).hide(ellipsoid(0.4, 0.23, -0.01, 0.17, 0.13, 0.185), 0.008);
    s.in(AMBER).hide(ellipsoid(0.42, 0.135, -0.01, 0.15, 0.075, 0.165), 0.008);
  });
  const spine = form.on(j.spine, BELLY);
  spine.hide(ellipsoid(0, 0.12, 0.015, 0.25, 0.25, 0.2), 0.05);
  spine.in(SHELL).hide(ellipsoid(0, 0.1, -0.08, 0.28, 0.11, 0.19), 0.007);
  const hips = form.on(j.hips, BELLY);
  hips.hide(ellipsoid(0, 0.0, 0, 0.24, 0.15, 0.19), 0.05);
  hips.in(SHELL).hide(ellipsoid(0, 0.045, -0.07, 0.265, 0.11, 0.185), 0.007);
  form.on(j.neck, JOINT).hide(ellipsoid(0, 0.0, -0.05, 0.15, 0.11, 0.13), 0.04);
}

export function arm(form: BodyForm, shoulder: Node, elbow: Node, hand: Node, side: 1 | -1): void {
  form.sided(shoulder, side, JOINT, (b) => {
    b.hide(ellipsoid(0.01, -0.02, 0, 0.12, 0.12, 0.12), 0.02);
    b.in(SHELL).hide(strand([[0.01, -0.09, 0], [0.02, -0.2, 0], [0, -0.31, 0]], [0.085, 0.115, 0.082]), 0.008);
  });
  form.sided(elbow, side, JOINT, (b) => {
    b.hide(ellipsoid(0, 0, 0, 0.086, 0.08, 0.086), 0.01);
    b.in(SHELL).hide(strand([[0, -0.055, 0], [0.012, -0.17, 0], [0, -0.28, 0]], [0.086, 0.12, 0.085]), 0.008);
    b.in(JOINT).hide(ellipsoid(0, -0.33, 0, 0.07, 0.06, 0.07), 0.01);
  });
  // a pincer: its palm a great shell, its outer finger one with it (the inner's a joint of its own: `finger`)
  form.sided(hand, side, SHELL, (b) => {
    b.hide(ellipsoid(0.012, -0.15, 0, 0.145, 0.165, 0.105), 0.02);
    b.hide(strand(smoothed([[0.06, -0.24, 0], [0.128, -0.36, 0.004], [0.112, -0.48, 0.006], [0.03, -0.575, 0.006]], 3), [0.092, 0.084, 0.076, 0.068, 0.06, 0.052, 0.042, 0.03, 0.018, 0.009]), 0.03);
    b.stain(strand([[0.12, -0.46, 0.006], [0.03, -0.575, 0.006]], [0.05, 0.05]), DARK, 0.03);
    b.in(AMBER).hide(ellipsoid(0.045, -0.12, 0, 0.125, 0.07, 0.112), 0.006);
  });
}

export function leg(form: BodyForm, thigh: Node, knee: Node, ankle: Node, side: 1 | -1): void {
  form.sided(thigh, side, SHELL, (b) => {
    b.in(JOINT).hide(ellipsoid(-0.01, 0.0, 0, 0.13, 0.12, 0.13), 0.03);
    b.in(SHELL).hide(strand([[0.004, -0.08, 0.004], [0.014, -0.2, 0.012], [0, -0.35, 0]], [0.12, 0.13, 0.086]), 0.01);
  });
  form.sided(knee, side, JOINT, (b) => {
    b.hide(ellipsoid(0, 0, 0.0, 0.086, 0.085, 0.09), 0.01);
    b.in(AMBER).hide(ellipsoid(0, 0.005, 0.05, 0.078, 0.095, 0.066), 0.007);
    b.in(SHELL).hide(strand([[0, -0.06, 0], [0.006, -0.17, -0.01], [0, -0.34, 0]], [0.085, 0.108, 0.07]), 0.008);
  });
  form.sided(ankle, side, JOINT, (b) => {
    b.hide(ellipsoid(0, 0.0, 0, 0.07, 0.07, 0.074), 0.01);
    b.in(SHELL).hide(strand([[0, -0.012, 0.0], [0, -0.02, 0.1]], [0.078, 0.082]), 0.012);
    // three stout toes, black at their tips
    for (const [x, turn, long] of [[-0.06, -0.3, 0.13], [0, 0, 0.15], [0.06, 0.3, 0.13]]) {
      const tip: Vec3Tuple = [x + Math.sin(turn) * long, -0.042, 0.1 + Math.cos(turn) * long];
      b.in(SHELL).hide(strand([[x * 0.6, -0.018, 0.09], [x + Math.sin(turn) * long * 0.5, -0.004, 0.1 + Math.cos(turn) * long * 0.55], tip], [0.048, 0.04, 0.012]), 0.008);
      b.stain(ellipsoid(...tip, 0.05, 0.06, 0.06), DARK, 0.03);
    }
    b.cut(ellipsoid(0, -6.05, 0, 12, 6, 12), 0.004);
  });
}

const EYE = { at: [0.082, 0.112, 0.135] as Vec3Tuple, turn: [0.02, 0.26, 0] as Vec3Tuple, r: 0.05 };
/** the small eye beside each: where, turned how far out, its radius */
const LITTLE = { at: [0.152, 0.116, 0.092] as Vec3Tuple, turn: 0.75, r: 0.025 };

export function headOf(form: BodyForm, j: Joints): void {
  const b = form.on(j.head, SHELL);
  b.hide(ellipsoid(0, 0.09, 0.02, 0.205, 0.108, 0.15), 0.02);
  b.in(AMBER).hide(ellipsoid(0, 0.035, 0.1, 0.12, 0.06, 0.085), 0.02);
  // the shield over its brow, notched in the middle
  form.pair(j.head, j.head, (s) => {
    s.in(DARK).hide(strand(smoothed([[0.012, 0.172, 0.158], [0.085, 0.184, 0.165], [0.165, 0.165, 0.105], [0.198, 0.12, 0.02]], 3), [0.021, 0.024, 0.024, 0.0235, 0.022, 0.02, 0.018, 0.016, 0.013, 0.01]), 0.012);
    s.in(AMBER).hide(ellipsoid(0.085, 0.098, 0.118, 0.066, 0.064, 0.05), 0.01);
    s.hide(ellipsoid(0.105, 0.028, 0.118, 0.045, 0.036, 0.045), 0.02);
    s.cut(ellipsoid(...EYE.at, 0.052, 0.052, 0.052), 0.004);
    const { at: [x, y, z], r } = LITTLE;
    s.in(AMBER).hide(ellipsoid(x - 0.006, y, z - 0.006, r * 1.3, r * 1.3, r * 1.3), 0.008);
    s.cut(ellipsoid(x, y, z, r * 1.06, r * 1.06, r * 1.06), 0.003);
  });
  // a wide crooked mouth
  const line = smoothed([[-0.082, 0.03, 0.146], [-0.03, 0.004, 0.182], [0.03, 0.006, 0.182], [0.082, 0.038, 0.146]] as Vec3Tuple[], 3);
  b.cut(strand(line, [0.011, 0.015, 0.018, 0.019, 0.019, 0.019, 0.019, 0.017, 0.014, 0.01]), 0.004);
  b.stain(strand(line, [0.019, 0.022, 0.022]), INSIDE, 0.004);
}

export const eye = (): Geometry => placed(eyeball({
  r: EYE.r, iris: 0.8, pupil: 0.5, parts: eyeParts([0.55, 1.0, 0.12], 0.7, [0.8, 0.7, 0.45]), glint: 0.26,
}), EYE.at, EYE.turn);
export const littleEye = (): Geometry => placed(eyeball({
  r: LITTLE.r, iris: 1.05, pupil: 0.55, parts: eyeParts([0.55, 1.0, 0.12], 0.7), glint: 0.3,
}), LITTLE.at, [0, LITTLE.turn, 0]);
