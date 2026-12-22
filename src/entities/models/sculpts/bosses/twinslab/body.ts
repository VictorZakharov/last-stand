// Slab's skeleton (m, a man's measures: form/resized.ts grows it): the stoutest bones of the crypt, a wide cage of
// seven ribs a side on a broad breastbone, shoulder blades for his yoke to lie on, a back of one thick bone on another
// with no gap from his hips to his skull, short heavy legs on great bare feet.
import type { Node } from '../../../../../engine/api/index.ts';
import { BodyForm } from '../../../form/bodyForm';
import { bonyFoot, forearm, shin, thighbone, upperArm } from '../../../form/bones';
import { openHand, shutHand } from '../../../form/hands';
import { backbone, girdle, pelvis, ribCage, type Cage, type Girdle } from '../../../form/skeleton';
import { noise3 } from '../../../shapes';
import { SLAB, type TwinRig } from './rig';
import { BONE, BONES, WORN } from './tones';

/** how far his right hand is turned on its forearm at rest, its palm in (rad) */
export const PALM_IN = 1.35;
/** his hands' and feet's size against the kit's, his ankles' height (m), and how far his feet are turned out (rad) */
const HAND = 1.5;
const FOOT = 1.7;
const ANKLE = 0.098;
const TOES_OUT = 0.24;

const CAGE: Cage = {
  back: -0.125,
  ribs: [
    { back: 0.56, front: 0.5, wide: 0.158, ahead: 0.112, end: 0.044, r: 0.0208 },
    { back: 0.512, front: 0.446, wide: 0.21, ahead: 0.14, end: 0.05, r: 0.0226 },
    { back: 0.463, front: 0.392, wide: 0.24, ahead: 0.158, end: 0.053, r: 0.0234 },
    { back: 0.412, front: 0.339, wide: 0.253, ahead: 0.167, end: 0.054, r: 0.0236 },
    { back: 0.36, front: 0.286, wide: 0.25, ahead: 0.164, end: 0.066, r: 0.0232 },
    { back: 0.31, front: 0.238, wide: 0.233, ahead: 0.143, end: 0.118, r: 0.0218 },
    { back: 0.262, front: 0.204, wide: 0.205, ahead: 0.098, end: 0.165, r: 0.0198 },
  ],
  breast: [
    [0, 0.556, 0.102], [0, 0.514, 0.126], [0, 0.486, 0.13], [0, 0.42, 0.158], [0, 0.345, 0.168], [0, 0.285, 0.16],
  ],
  breastR: [0.046, 0.043, 0.033, 0.036, 0.034, 0.02],
};
const GIRDLE: Girdle = {
  collar: [[0.036, 0.556, 0.1], [0.12, 0.588, 0.108], [0.21, 0.606, 0.066], [0.285, 0.6, 0.004]],
  blade: { at: [0.165, 0.45, -0.182], turn: [0.1, 0.34, 0.1], half: [0.084, 0.116, 0.016] },
  tip: [[0.2, 0.55, -0.168], [0.262, 0.6, -0.09], [0.29, 0.614, -0.02]],
  r: 0.0235,
};

/** What every form of his bone is given: how large its blends are, its dents, its stains. */
export function aged(form: BodyForm): void {
  Object.assign(form, { wholeSize: true, size: 0.4, darkest: 0.68 });
  const [coarse, fine] = [noise3(61), noise3(67)];
  form.lumps = (x, y, z) => (
    (coarse(x * 21, y * 21, z * 21) - 0.5) * 0.0032 + (fine(x * 70, y * 70, z * 70) - 0.5) * 0.001
  );
  form.mottle = (x, y, z, out) => {
    const stain = coarse(x * 11 + 9, y * 10, z * 11);
    // (specks of brown where the old bone is pitted)
    const speck = Math.max(0, fine(x * 62, y * 62 + 5, z * 62) - 0.72) * 1.9;
    const light = 0.86 + stain * 0.26 - speck;
    out.set(light, light * (0.94 + stain * 0.07 - speck * 0.2), light * (0.86 + stain * 0.17 - speck * 0.4));
  };
}

/** His skeleton laid on `rig`, but his skull and jaw. */
export function bodyForm(rig: TwinRig, bones: Node[]): BodyForm {
  const form = new BodyForm(rig.root, bones);
  aged(form);
  const { body, chest, neck, thigh, shin: shank, shoulder, elbow, hand, hipX } = rig;
  const [hip, upper, fore] = [SLAB.hip / 3, SLAB.upper / 3, SLAB.fore / 3];
  ribCage(form, chest, CAGE, BONES);
  girdle(form, chest, GIRDLE, BONES);
  backbone(form.on(chest, BONE), [
    [0, -0.1, -0.03], [0, 0.05, -0.07], [0, 0.2, -0.116], [0, 0.4, -0.13], [0, 0.55, -0.112], [0, 0.64, -0.082],
  ], 11, [0.055, 0.044], BONES);
  backbone(form.on(neck, BONE), [[0, -0.02, -0.006], [0, 0.07, -0.004], [0, 0.185, 0.004]], 4, [0.046, 0.043], BONES);
  pelvis(form, body, [0, hip, 0], hipX * 0.88, BONES);
  for (const [i, side] of [[0, 1], [1, -1]] as const) {
    form.sided(shoulder[i], side, BONE, (b) => upperArm(b, upper, 0.0365, BONES));
    form.sided(elbow[i], side, BONE, (b) => forearm(b, fore, 0.028, i ? PALM_IN : 0.2, BONES));
    form.sided(thigh[i], side, BONE, (b) => thighbone(b, hip / 2, 0.0445, BONES));
    form.sided(shank[i], side, BONE, (b) => {
      shin(b, hip / 2 - ANKLE + 0.01, 0.0342, BONES);
      bonyFoot(b.placed([0, ANKLE - hip / 2, 0], [0, TOES_OUT, 0], FOOT), ANKLE / FOOT, BONES);
    });
  }
  const look = { skin: BONE, nail: WORN, bony: WORN, stout: 1.16 };
  form.sided(hand[0], 1, BONE, (b) => shutHand(b.placed([0, 0, 0], [0, 0, 0], HAND), look));
  form.sided(hand[1], -1, BONE, (b) => openHand(b.placed([0, 0, 0], [0, PALM_IN, 0], HAND), look));
  return form;
}
