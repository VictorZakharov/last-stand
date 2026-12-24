// The Linenbound's body: a broad old warrior wound in linen, every band of it standing over the last (`wrapped`), the dark
// skin showing at its fingers, its toes and in a gap at its ribs. Each part on its own joint (m).
import type { Node, Vec3 } from '../../../../engine/api/index.ts';
import type { BodyForm, Brush } from '../../form/bodyForm';
import { smooth } from '../../form/cloth';
import { digit, toe, type DigitTones } from '../../form/digits';
import { smoothed, strand } from '../../form/strand';
import type { Joints } from '../../rig';
import { ellipsoid } from '../../sdf';
import { noise3 } from '../../shapes';
import { GRIMY, INSIDE, LINEN, PALE, SKIN } from './tones';

const TONES: DigitTones = { skin: SKIN, joint: SKIN, nail: GRIMY };

export function trunk(form: BodyForm, j: Joints): void {
  const chest = form.on(j.chest, LINEN);
  chest.hide(ellipsoid(0, 0.09, -0.005, 0.195, 0.17, 0.128), 0.04);
  form.pair(j.chest, j.chest, (s) => {
    s.hide(strand([[0.05, 0.215, -0.02], [0.15, 0.2, -0.01], [0.23, 0.17, 0]], [0.06, 0.066, 0.066]), 0.05);
    s.hide(ellipsoid(0.085, 0.1, 0.07, 0.09, 0.075, 0.06), 0.04);
  }, LINEN);
  // the gap at its ribs: a band slipped, the skin under it dark
  chest.placed([-0.075, -0.005, 0.12], [0, -0.3, 0.32]).stain(ellipsoid(0, 0, 0, 0.075, 0.021, 0.05), SKIN, 0.006);
  form.on(j.spine, LINEN).hide(ellipsoid(0, 0.08, 0, 0.142, 0.18, 0.112), 0.05);
  form.on(j.hips, LINEN).hide(ellipsoid(0, 0.0, 0, 0.158, 0.105, 0.12), 0.05);
  form.on(j.neck, LINEN).hide(strand([[0, -0.05, -0.012], [0, 0.05, 0], [0, 0.15, 0.004]], [0.09, 0.074, 0.07]), 0.04);
}

export function arm(form: BodyForm, shoulder: Node, elbow: Node, hand: Node, side: 1 | -1): void {
  form.sided(shoulder, side, LINEN, (b) => {
    b.hide(ellipsoid(0.006, -0.01, 0, 0.074, 0.08, 0.074), 0.03);
    b.hide(strand([[0.002, -0.05, 0], [0.006, -0.15, 0.002], [0, -0.31, 0]], [0.062, 0.06, 0.047]), 0.02);
  });
  form.sided(elbow, side, LINEN, (b) => {
    b.hide(strand([[0, 0, 0], [0.004, -0.11, 0], [0, -0.29, 0]], [0.049, 0.062, 0.043]), 0.02);
    // (a turn wound thick at the wrist)
    b.in(PALE).hide(ellipsoid(0, -0.255, 0, 0.056, 0.036, 0.054), 0.008);
  });
  form.sided(hand, side, LINEN, (b) => handOf(b.placed([0, 0, 0], [0, 0.5, 0])));
}

function handOf(b: Brush): void {
  b.hide(ellipsoid(0, -0.055, 0, 0.05, 0.06, 0.03), 0.02);
  for (const [x, splay, r] of [[-0.033, -0.12, 0.0165], [-0.002, 0.0, 0.018], [0.031, 0.14, 0.0165]]) {
    digit(b, { from: [x, -0.096, 0], way: [Math.sin(splay), -Math.cos(splay), 0], bones: [0.05, 0.036, 0.028], r, bend: [0.16, 0.36, 0.3], waist: 0.9, knuckle: 1.1 }, TONES);
  }
  digit(b, { from: [-0.042, -0.04, -0.008], way: [-0.6, -0.72, -0.3], bones: [0.045, 0.034], r: 0.018, bend: [0, 0.26], waist: 0.9 }, TONES);
  b.in(PALE).hide(ellipsoid(0, -0.075, 0, 0.056, 0.02, 0.036), 0.006);
}

export function leg(form: BodyForm, thigh: Node, knee: Node, ankle: Node, side: 1 | -1): void {
  form.sided(thigh, side, LINEN, (b) => {
    b.hide(strand([[-0.012, 0.0, 0], [0, -0.16, 0.006], [0, -0.42, 0]], [0.098, 0.088, 0.06]), 0.05);
  });
  form.sided(knee, side, LINEN, (b) => {
    b.hide(ellipsoid(0, 0, 0.012, 0.062, 0.062, 0.06), 0.02);
    b.hide(strand([[0, -0.02, 0], [0.002, -0.14, -0.016], [0, -0.4, 0]], [0.058, 0.066, 0.045]), 0.02);
  });
  form.sided(ankle, side, LINEN, (b) => {
    b.hide(ellipsoid(0, -0.01, -0.018, 0.048, 0.056, 0.058), 0.02);
    b.hide(strand([[0, -0.012, 0.01], [0, -0.03, 0.085]], [0.045, 0.043]), 0.025);
    for (const [x, r] of [[-0.031, 0.0225], [0, 0.0205], [0.029, 0.019]]) {
      toe(b.in(SKIN), { from: [x * 0.8, -0.028, 0.1], ball: [x, -0.044, 0.125], long: 0.028, r, claw: { long: 0.004, r: 0.008, drop: 0 } }, TONES);
    }
    b.cut(ellipsoid(0, -4.072, 0, 8, 4, 8), 0.003);
  });
}

export function headOf(form: BodyForm, j: Joints): void {
  const b = form.on(j.head, LINEN);
  b.hide(ellipsoid(0, 0.135, -0.01, 0.112, 0.122, 0.122), 0.03);
  b.hide(ellipsoid(0, 0.085, 0.045, 0.082, 0.07, 0.075), 0.03);
  b.hide(ellipsoid(0, 0.09, 0.115, 0.02, 0.03, 0.022), 0.02);
  // the gap its eyes look out of, a heavy band over it drawn down in the middle, one sagging under it
  b.cut(strand([[-0.078, 0.142, 0.082], [0, 0.128, 0.13], [0.078, 0.142, 0.082]], [0.027, 0.0245, 0.027]), 0.006);
  b.stain(strand([[-0.078, 0.142, 0.082], [0, 0.128, 0.125], [0.078, 0.142, 0.082]], [0.03, 0.0275, 0.03]), INSIDE, 0.004);
  b.in(PALE).over(strand(smoothed([[-0.108, 0.176, 0.04], [-0.05, 0.181, 0.1], [0.0, 0.17, 0.12], [0.05, 0.179, 0.1], [0.108, 0.186, 0.04]], 3), [0.0165]), 0.006);
  b.over(strand(smoothed([[-0.106, 0.112, 0.04], [-0.045, 0.092, 0.108], [0.02, 0.1, 0.13], [0.07, 0.104, 0.1], [0.108, 0.124, 0.04]], 3), [0.013]), 0.006);
  // its mouth: a gap in the wrappings, crooked, up at one end
  b.cut(strand(smoothed([[-0.036, 0.046, 0.1], [0.0, 0.038, 0.118], [0.042, 0.056, 0.098]], 3), [0.0085, 0.0115, 0.0075]), 0.004);
  b.stain(strand([[-0.036, 0.046, 0.1], [0.0, 0.038, 0.116], [0.042, 0.056, 0.098]], [0.011, 0.0135, 0.01]), INSIDE, 0.003);
}

/** how wide a band is (m) */
const BAND = 0.047;

/** `form` wound in its linen: every band's lower edge stands over the next, each a little its own shade. */
export function wrapped(form: BodyForm): void {
  const lean = noise3(23), fine = noise3(77);
  /** where in its band a point is: 0 at its top edge to 1 at its foot, and which band */
  const bandAt = (x: number, y: number, z: number): [number, number] => {
    const at = -(y + (lean(x * 5 + 3, y * 3, z * 5) - 0.5) * 0.09 + x * 0.16 + z * 0.12) / BAND;
    const which = Math.floor(at);
    return [at - which, which];
  };
  form.lumps = (x, y, z) => {
    const [t] = bandAt(x, y, z);
    // (0.7 mm of weave, a step of 7 mm at each band's foot)
    return (0.5 - t) * 0.0085 * smooth(1, 0.86, t) + (fine(x * 130, y * 130, z * 130) - 0.5) * 0.0014;
  };
  form.mottle = (x, y, z, out: Vec3) => {
    const [t, which] = bandAt(x, y, z);
    const own = 0.8 + 0.34 * Math.abs(Math.sin(which * 12.9898) * 43.7 % 1);
    const under = 0.5 + 0.5 * smooth(0, 0.2, t);
    const grime = 0.8 + 0.4 * lean(x * 14, y * 9 + 4, z * 14);
    const light = own * under * grime * (0.93 + 0.14 * fine(x * 60, y * 200, z * 60));
    out.set(light, light * 0.97, light * 0.92);
  };
}
