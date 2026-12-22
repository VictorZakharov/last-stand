// The Ossuary Cantor's bones below its skull, a man's drawn `GIANT` times as large: the spine and the hips it rises
// from, a neck, collarbones, a cage of ribs parted down its breastbone (each half swings open on its own hinge), and
// the two bare forearms and hands out of its sleeves, one round the crozier, one held out open.
import { Euler, Mat4, Vec3, type Vec3Tuple } from '../../../../../engine/api/index.ts';
import { BodyForm, type Brush } from '../../../form/bodyForm';
import { forearm, rib, vertebra, type Rib } from '../../../form/bones';
import { litAt } from '../../../form/eyes';
import { openHand, shutHand, type HandLook } from '../../../form/hands';
import { strand } from '../../../form/strand';
import { ellipsoid } from '../../../sdf';
import { FORE, GRIP, HEART_Y, HINGE_X, SPINE_Z, type CantorRig } from './rig';
import { aged } from './skull';
import { BONE, BONES, WORN } from './tones';

/** how much larger than a man's its bones are, and its hands (long, as a player of pipes') */
const GIANT = 3.6;
const HAND = 4.7;

const formOf = (root: CantorRig['root'], joints: CantorRig['root'][], size: number): BodyForm => {
  const form = new BodyForm(root, joints);
  Object.assign(form, { wholeSize: true, size, darkest: 0.7 });
  aged(form, 2.4);
  return form;
};

/** a man's metres above his feet at `y` m of the body */
const man = (y: number): number => y / GIANT;
const BACK = SPINE_Z / GIANT;

/** Its spine, the bowl of its hips over the robe's waist, and its collarbones, on the body's joint. */
export function trunkForm({ root, body }: CantorRig): BodyForm {
  const form = formOf(root, [body], 2.2);
  const own = form.on(body, BONE).placed([0, 0, 0], [0, 0, 0], GIANT);
  for (let i = 0; i < 12; i++) vertebra(own, [0, man(2.86) + i * 0.0465, BACK + 0.012 * Math.sin(i * 0.5)], 0.026,
    0.045, BONES, -0.06);
  own.in(BONE).hide(ellipsoid(0, man(2.86), BACK + 0.012, 0.034, 0.03, 0.02), 0.01);
  form.pair(body, body, (mine) => {
    const b = mine.placed([0, 0, 0], [0, 0, 0], GIANT);
    // the hip's wing, its rim rolled
    b.placed([0.082, man(2.98), -0.03], [0.35, 0.5, -0.5]).hide(ellipsoid(0, 0, 0, 0.058, 0.034, 0.014), 0.012);
    b.in(WORN).hide(strand([[0.028, man(3.05), -0.075], [0.085, man(3.17), -0.05], [0.13, man(3.1), 0.0],
      [0.128, man(2.98), 0.035]], [0.009, 0.0115, 0.0115, 0.01]), 0.01);
    // the collarbone, thick at its inner end, its outer one down under the mantle
    b.in(BONE).hide(strand([[0.03, 1.312, 0.128], [0.075, 1.312, 0.121], [0.12, 1.302, 0.085], [0.155, 1.284, 0.035]],
      [0.0135, 0.0112, 0.0115, 0.0125]), 0.006);
    b.in(WORN).hide(ellipsoid(0.028, 1.312, 0.128, 0.0195, 0.0175, 0.0165), 0.008);
  }, BONE);
  return form;
}

/** Its neck's seven bones, up into the skull. */
export function neckForm({ root, neck }: CantorRig): BodyForm {
  const form = formOf(root, [neck], 1.7);
  const own = form.on(neck, BONE).placed([0, 0, 0], [0, 0, 0], GIANT);
  for (let i = 0; i < 7; i++) {
    const up = i / 6;
    vertebra(own, [0, -0.028 + i * 0.0275, -0.052 + 0.058 * up ** 0.8], 0.0215 - 0.0015 * up, 0.0285, BONES,
      0.16 - 0.1 * up);
  }
  return form;
}

/** the left side's ribs from the top (a man's metres): where each leaves the spine and meets the breastbone or the arch
 *  of gristle under it */
const RIBS: Rib[] = [
  [1.318, 1.283, 0.088, 0.112, 0.024], [1.287, 1.243, 0.126, 0.126, 0.018], [1.254, 1.205, 0.151, 0.133, 0.015],
  [1.219, 1.168, 0.168, 0.137, 0.014], [1.182, 1.13, 0.178, 0.138, 0.0135], [1.143, 1.092, 0.18, 0.135, 0.02],
  [1.103, 1.048, 0.174, 0.125, 0.052], [1.062, 1.006, 0.16, 0.108, 0.084],
].map(([back, front, wide, ahead, end]) => ({ back, front, wide, ahead, end, r: 0.0122 }));

/** Its cage: each side's ribs and half the breastbone on that side's hinge, the bell's light on their inside. */
export function cageForm({ root, ribs }: CantorRig): BodyForm {
  const form = formOf(root, ribs, 2);
  form.mapped = (x, y, z) => {
    const near = Math.hypot(x, (y - HEART_Y + 0.25) * 0.8, z - 0.05);
    return [0, litAt(Math.max(0, 1 - near / 0.75) ** 1.5)];
  };
  form.pair(ribs[0], ribs[1], (own) => {
    const b = own.placed([-HINGE_X, 0, -SPINE_Z], [0, 0, 0], GIANT);
    for (const one of RIBS) rib(b, one, BACK, BONES);
    breastbone(b);
    // the arch of gristle the lower ribs end on
    b.in(BONES.gristle).hide(strand([[0.0135, 1.098, 0.137], [0.036, 1.066, 0.132], [0.068, 1.027, 0.118],
      [0.098, 0.992, 0.098]], [0.0095, 0.0105, 0.01, 0.0085]), 0.004);
  }, BONE);
  return form;
}

/** Half the breastbone: the broad shield the collarbones meet, a blade narrowing down, its tip. */
function breastbone(b: Brush): void {
  b.in(WORN).hide(ellipsoid(0.0175, 1.281, 0.126, 0.0215, 0.026, 0.0115), 0.006);
  b.in(BONE).hide(strand([[0.0125, 1.255, 0.131], [0.0118, 1.2, 0.138], [0.0125, 1.14, 0.142], [0.0095, 1.1, 0.142]],
    [0.0125, 0.0125, 0.0135, 0.0095]), 0.007);
  b.hide(strand([[0.0072, 1.098, 0.1415], [0.0052, 1.066, 0.1395]], [0.0078, 0.0048]), 0.006);
}

const LOOK: HandLook = { skin: BONE, nail: WORN, bony: WORN, stout: 0.86,
  claw: { long: 0.008, r: 0.006, drop: 0.001 } };

/** the thumb of the hand round the crozier: over the shaft and down across its first finger */
const CLOSED: HandLook['thumb'] = { way: [-0.05, 0.1, -1], bend: [0, 0.95, 0.7] };

/** The conducting arm (-x): its forearm, and its hand held out, the palm up. */
export function openArmForm({ root, elbow, hand }: CantorRig): BodyForm {
  const form = formOf(root, [elbow[1], hand[1]], 1.5);
  form.sided(hand[1], -1, BONE, (b) => openHand(b.placed([0, 0, 0], [0, Math.PI, 0], HAND), LOOK));
  form.sided(elbow[1], -1, BONE, (b) => forearm(b.placed([0, 0, 0], [0, 0, 0], GIANT), FORE / GIANT, 0.0125, 0, BONES));
  return form;
}

/** The crozier's arm (+x): its forearm, and its hand shut round the shaft: laid on the crozier's own joint, upright at
 *  rest, the fingers ahead and the thumb up. */
export function gripArmForm({ root, elbow, crozier }: CantorRig): BodyForm {
  const form = formOf(root, [elbow[0], crozier], 1.5);
  const turned = new Euler().setFromRotationMatrix(
    new Mat4().makeBasis(new Vec3(0, -1, 0), new Vec3(0, 0, -1), new Vec3(1, 0, 0)));
  const wrist = GRIP.map((off) => -off) as Vec3Tuple;
  shutHand(form.on(crozier, BONE).placed(wrist, [turned.x, turned.y, turned.z], HAND),
    { ...LOOK, thumb: CLOSED });
  forearm(form.on(elbow[0], BONE).placed([0, 0, 0], [0, 0, 0], GIANT), FORE / GIANT, 0.0125, 1.4, BONES);
  return form;
}
