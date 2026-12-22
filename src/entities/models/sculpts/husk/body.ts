// The Hollow Husk's skeleton (m): stout old bones a little rounder than a man's, a wide cage of six ribs a side round the
// crystals that woke it, a stooped back, long arms, big hands and feet. Its skull is `head.ts`'s.
import type { Node } from '../../../../engine/api/index.ts';
import { BodyForm } from '../../form/bodyForm';
import { strand } from '../../form/strand';
import { bonyFoot, forearm, rib, shin, thighbone, upperArm, vertebra, type Rib } from '../../form/bones';
import { openHand } from '../../form/hands';
import type { Joints } from '../../rig';
import { ellipsoid } from '../../sdf';
import { noise3 } from '../../shapes';
import { neckOf, skullOf } from './head';
import { BONE, BONES, WORN } from './tones';

/** the hand's turn on its forearm at rest (rad) */
const HAND_TURN = 0.95;
/** the depth the back's bones stand at behind the chest's joint (m) */
const BACK = -0.082;

const RIBS: Rib[] = [
  { back: 0.2, front: 0.158, wide: 0.094, ahead: 0.066, end: 0.018, r: 0.0105 },
  { back: 0.162, front: 0.108, wide: 0.13, ahead: 0.088, end: 0.02, r: 0.0112 },
  { back: 0.121, front: 0.06, wide: 0.151, ahead: 0.101, end: 0.021, r: 0.0114 },
  { back: 0.078, front: 0.014, wide: 0.16, ahead: 0.105, end: 0.022, r: 0.0114 },
  { back: 0.034, front: -0.034, wide: 0.156, ahead: 0.1, end: 0.045, r: 0.011 },
  { back: -0.01, front: -0.074, wide: 0.142, ahead: 0.082, end: 0.09, r: 0.0104 },
];

function trunk(form: BodyForm, j: Joints): void {
  form.pair(j.chest, j.chest, (b) => {
    for (const one of RIBS) rib(b, one, BACK, BONES);
    // the collarbone, the shoulder blade and its spine reaching out over the arm
    b.in(BONE).hide(strand([[0.03, 0.176, 0.076], [0.085, 0.202, 0.074], [0.15, 0.212, 0.036], [0.205, 0.2, 0.0]], [0.0165, 0.0142, 0.0142, 0.0175]), 0.005);
    b.in(WORN).hide(ellipsoid(0.031, 0.175, 0.077, 0.0215, 0.0205, 0.0185), 0.005);
    const blade = b.placed([0.108, 0.115, -0.118], [0.1, 0.32, 0.12]);
    blade.in(BONE).hide(ellipsoid(0, 0, 0, 0.05, 0.078, 0.0095), 0.008);
    blade.hide(strand([[-0.045, 0.04, -0.008], [0.05, 0.068, -0.012]], [0.0085, 0.0115]), 0.008);
    b.in(WORN).hide(strand([[0.158, 0.186, -0.112], [0.205, 0.2, -0.05], [0.212, 0.205, -0.012]], [0.0125, 0.0135, 0.0145]), 0.008);
  }, BONE);
  const chest = form.on(j.chest, WORN);
  // the breastbone: its handle, its blade
  chest.hide(ellipsoid(0, 0.158, 0.076, 0.034, 0.03, 0.0145), 0.01);
  chest.hide(strand([[0, 0.15, 0.076], [0, 0.07, 0.102], [0, 0.0, 0.107]], [0.0225, 0.0205, 0.0185]), 0.009);
  chest.hide(strand([[0, 0.0, 0.106], [0, -0.034, 0.1]], [0.012, 0.007]), 0.006);
  for (let i = 0; i < 6; i++) vertebra(chest, [0, 0.21 - i * 0.045, BACK - 0.008 + 0.006 * i], 0.0265, 0.04, BONES, -0.12);
  const spine = form.on(j.spine, BONE);
  for (let i = 0; i < 4; i++) vertebra(spine, [0, 0.176 - i * 0.047, -0.05 + 0.008 * i], 0.0315, 0.043, BONES);
}

/** A pelvis: two broad wings over the hips, the wedge between them behind, the bar joining them before. */
function pelvis(form: BodyForm, j: Joints): void {
  form.pair(j.hips, j.hips, (b) => {
    const wing = b.placed([0.088, 0.046, -0.02], [0.15, 0.62, -0.32]);
    wing.in(BONE).hide(ellipsoid(0, 0, 0, 0.062, 0.062, 0.014), 0.012);
    b.in(WORN).hide(strand([[0.048, 0.078, -0.082], [0.11, 0.108, -0.045], [0.148, 0.083, 0.012], [0.136, 0.05, 0.05]], [0.0125, 0.0145, 0.0145, 0.0125]), 0.012);
    b.in(BONE).hide(ellipsoid(0.1, -0.012, 0.004, 0.034, 0.034, 0.032), 0.014);
    b.hide(strand([[0.095, -0.01, 0.024], [0.05, -0.03, 0.058], [0.0, -0.04, 0.066]], [0.0165, 0.0135, 0.0165]), 0.01);
    b.hide(strand([[0.092, -0.025, -0.008], [0.064, -0.082, -0.012], [0.026, -0.058, 0.05]], [0.0175, 0.0165, 0.0115]), 0.01);
  }, BONE);
  const middle = form.on(j.hips, BONE);
  middle.hide(strand([[0, 0.07, -0.062], [0, 0.0, -0.086], [0, -0.045, -0.076]], [0.042, 0.032, 0.014]), 0.016);
  vertebra(middle, [0, 0.096, -0.034], 0.0325, 0.043, BONES);
}

/** The skeleton laid on `j`, the lower jaw left out (it's a form of its own: `jawForm`). */
export function huskForm(j: Joints, bones: Node[]): BodyForm {
  const form = new BodyForm(j.root, bones);
  // (each bone moves with its own joint alone: nothing between two of them stretches)
  form.size = 0.36;
  skullOf(form, j);
  neckOf(form, j);
  trunk(form, j);
  pelvis(form, j);
  for (const side of [1, -1] as const) {
    const [shoulder, elbow, hand] = side > 0 ? [j.shoulderL, j.elbowL, j.handL] : [j.shoulderR, j.elbowR, j.handR];
    const [thigh, knee, ankle] = side > 0 ? [j.thighL, j.kneeL, j.ankleL] : [j.thighR, j.kneeR, j.ankleR];
    form.sided(shoulder, side, BONE, (b) => upperArm(b, j.P.upperL, 0.0205, BONES));
    form.sided(elbow, side, BONE, (b) => forearm(b, j.P.foreL, 0.0152, HAND_TURN, BONES));
    form.sided(hand, side, BONE, (b) => openHand(b.placed([0, 0, 0], [0, HAND_TURN, 0], 1.42), { skin: BONE, nail: WORN, bony: WORN, stout: 1.02, claw: { long: 0.011, r: 0.0062, drop: 0.001 } }));
    form.sided(thigh, side, BONE, (b) => thighbone(b, j.P.thighL, 0.0265, BONES));
    form.sided(knee, side, BONE, (b) => shin(b, j.P.shinL, 0.0225, BONES));
    form.sided(ankle, side, BONE, (b) => bonyFoot(b, 0.0605, BONES));
  }
  const coarse = noise3(41);
  const fine = noise3(97);
  form.lumps = (x, y, z) => (coarse(x * 34, y * 34, z * 34) - 0.5) * 0.0022 + (fine(x * 95, y * 95, z * 95) - 0.5) * 0.0008;
  form.mottle = (x, y, z, out) => {
    const stain = coarse(x * 15 + 9, y * 13, z * 15);
    const light = 0.76 + stain * 0.4 + (fine(x * 70, y * 70 + 5, z * 70) - 0.5) * 0.22;
    out.set(light, light * (0.96 + stain * 0.05), light * (0.9 + stain * 0.13));
  };
  return form;
}
