// A person's hand on a creature sculpted whole (the Rift Witch's, the Sporecaller's): a palm, four fingers and a thumb of
// a man's proportions, open or shut round a handle. Laid in its hand joint's space, the fingers down -y, the palm to -z,
// the thumb to -x (a left hand; `BodyForm.sided` mirrors it).
import type { Vec3Tuple } from '../../../engine/api/index.ts';
import { ellipsoid } from '../sdf';
import type { Brush, Tone } from './bodyForm';
import { strand } from './strand';
import { digit, type Claw, type DigitTones } from './digits';

export interface HandLook {
  skin: Tone;
  nail: Tone;
  /** how thick its digits and its palm are against a slim hand's */
  stout?: number;
  claw?: Claw;
  /** a skeleton's: its joints' tone, its palm the bones to each finger with air between them */
  bony?: Tone;
  /** its thumb's own way and bends, where its pose's isn't the one: round a staff thicker or thinner than a handle */
  thumb?: { way: Vec3Tuple; bend: number[] };
}

/** the four fingers: where each knuckle is (across, down), its splay, its bones and its radius (m) */
const FINGERS: { at: [number, number]; splay: number; bones: number[]; r: number }[] = [
  { at: [-0.0245, 0.068], splay: -0.16, bones: [0.036, 0.024, 0.019], r: 0.0088 },
  { at: [-0.0085, 0.073], splay: -0.04, bones: [0.041, 0.027, 0.02], r: 0.0091 },
  { at: [0.0085, 0.071], splay: 0.08, bones: [0.038, 0.025, 0.019], r: 0.0088 },
  { at: [0.0235, 0.064], splay: 0.24, bones: [0.029, 0.019, 0.016], r: 0.0076 },
];
const NAIL: Claw = { long: 0.012, r: 0.005, drop: 0.001 };

interface Pose {
  /** each finger's bends (rad), the first finger's to the last's */
  bends: number[][];
  splayed: number;
  thumb: { way: Vec3Tuple; bend: number[] };
}

const OPEN: Pose = {
  bends: [[0.05, 0.22, 0.2], [0.1, 0.26, 0.22], [0.16, 0.32, 0.24], [0.24, 0.36, 0.26]], splayed: 1,
  thumb: { way: [-0.72, -0.62, -0.2], bend: [0, 0.16, 0.2] },
};
const LOOSE: Pose = {
  bends: [[0.35, 0.7, 0.55], [0.42, 0.75, 0.55], [0.48, 0.78, 0.55], [0.55, 0.78, 0.55]], splayed: 0.7,
  thumb: { way: [-0.62, -0.62, -0.45], bend: [0, 0.3, 0.35] },
};
const SHUT: Pose = {
  bends: [[1.0, 1.35, 0.9], [1.02, 1.4, 0.95], [1.05, 1.4, 0.95], [1.08, 1.35, 0.9]], splayed: 0.15,
  thumb: { way: [-0.4, -0.5, -0.75], bend: [0, 0.5, 0.4] },
};

export const openHand = (b: Brush, look: HandLook): void => handIn(b, look, OPEN);
/** Hanging, half curled. */
export const looseHand = (b: Brush, look: HandLook): void => handIn(b, look, LOOSE);
/** Shut round a handle lying across the palm (along x), its middle about 2.6 cm before the palm and 7 cm down. */
export const shutHand = (b: Brush, look: HandLook): void => handIn(b, look, SHUT);

function handIn(b: Brush, look: HandLook, { bends, splayed, thumb: posed }: Pose): void {
  const { skin, nail, stout = 1, claw = NAIL, bony, thumb = posed } = look;
  const tones: DigitTones = { skin, joint: bony ?? skin, nail };
  // (its fingers' roots apart as they're thick: a giant's stand wide)
  const spread = 0.8 + 0.2 * stout + Math.max(0, stout - 1.3) * 0.9;
  const [waist, knuckle] = bony ? [0.76, 1.12] : [0.92, 1.06];
  if (bony) {
    b.in(bony).hide(ellipsoid(0, -0.004, 0, 0.0195 * stout, 0.0145 * stout, 0.0125 * stout), 0.008);
    for (const { at: [x, down], r } of FINGERS) {
      const root = r * stout;
      const middle = -0.012 - (down - 0.012) * 0.5;
      b.in(skin).hide(strand([[x * 0.55, -0.012, 0], [x * (0.3 + 0.55 * spread), middle, 0.002], [x * spread, -down, 0]], [root, root * 0.7, root]), 0.0025);
    }
  } else palmIn(b.in(skin), spread, stout);
  FINGERS.forEach(({ at: [x, down], splay, bones, r }, i) => {
    const aside = splay * splayed;
    digit(b, {
      from: [x * spread, -down, 0], way: [Math.sin(aside), -Math.cos(aside), 0], bones, r: r * stout,
      bend: bends[i], claw, waist, knuckle, taper: 0.92,
    }, tones);
  });
  if (!bony) b.in(skin).hide(ellipsoid(-0.021, -0.03, -0.006, 0.014 * stout, 0.024, 0.0115 * stout), 0.01);
  else b.in(skin).hide(strand([[-0.012, -0.012, -0.002], [-0.026 * (0.6 * spread + 0.4), -0.03, -0.006]], [0.0085 * stout, 0.0095 * stout]), 0.003);
  digit(b, {
    from: [-0.026 * (0.6 * spread + 0.4), -0.03, -0.006], way: thumb.way, bones: [0.032, 0.024, 0.018], r: 0.0098 * stout, bend: thumb.bend, claw,
    waist, knuckle, taper: 0.93,
  }, tones);
}

/** The palm, and the wrist it narrows to, laid with `b`: as wide as its fingers are `spread`, as thick as they're `stout`. */
function palmIn(b: Brush, spread: number, stout: number): void {
  b.hide(ellipsoid(0, -0.043, 0, 0.0325 * (0.5 * spread + 0.35 + 0.15 * stout), 0.04, 0.0145 * stout), 0.012);
  b.hide(ellipsoid(0, 0.004, 0, 0.0195 * stout, 0.034, 0.0165 * stout), 0.016);
}
