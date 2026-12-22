// Reliquary's skeleton (m, a man's measures: form/resized.ts grows it): long thin bones, a narrow cage, a back rounded
// into a stoop with the neck reaching out ahead of it, long hands laid on its casket's sides, bare feet.
import type { Node } from '../../../../../engine/api/index.ts';
import { BodyForm } from '../../../form/bodyForm';
import { bonyFoot, forearm, shin, thighbone, upperArm } from '../../../form/bones';
import { openHand } from '../../../form/hands';
import { backbone, girdle, pelvis, ribCage, type Cage, type Girdle } from '../../../form/skeleton';
import { noise3 } from '../../../shapes';
import { RELIQUARY, type TwinRig } from '../twinslab/rig';
import { BONE, BONES, WORN } from './tones';

/** how its hands are turned on its forearms: palms ahead with the arms hanging, so a turn of the wrist lays each on its
 *  side of the casket, the thumb up (rad) */
const PALM = 2.92;
/** its hands' and feet's size against the kit's, its ankles' height (m) */
const HAND = 1.2;
const FOOT = 1.18;
const ANKLE = 0.074;

const CAGE: Cage = {
  back: -0.118,
  ribs: [
    { back: 0.585, front: 0.535, wide: 0.09, ahead: 0.07, end: 0.028, r: 0.0112 },
    { back: 0.542, front: 0.482, wide: 0.118, ahead: 0.092, end: 0.029, r: 0.0118 },
    { back: 0.496, front: 0.43, wide: 0.134, ahead: 0.106, end: 0.03, r: 0.012 },
    { back: 0.448, front: 0.378, wide: 0.141, ahead: 0.112, end: 0.031, r: 0.012 },
    { back: 0.4, front: 0.328, wide: 0.139, ahead: 0.11, end: 0.04, r: 0.0118 },
    { back: 0.352, front: 0.284, wide: 0.13, ahead: 0.098, end: 0.07, r: 0.0114 },
    { back: 0.306, front: 0.252, wide: 0.116, ahead: 0.066, end: 0.1, r: 0.0104 },
  ],
  breast: [
    [0, 0.592, 0.066], [0, 0.552, 0.084], [0, 0.522, 0.089], [0, 0.455, 0.109], [0, 0.385, 0.117], [0, 0.335, 0.111],
  ],
  breastR: [0.021, 0.0205, 0.0148, 0.0162, 0.016, 0.0105],
};
const GIRDLE: Girdle = {
  collar: [[0.022, 0.592, 0.07], [0.08, 0.622, 0.078], [0.14, 0.638, 0.05], [0.19, 0.636, 0.004]],
  blade: { at: [0.105, 0.49, -0.158], turn: [0.16, 0.34, 0.1], half: [0.048, 0.078, 0.0105] },
  tip: [[0.13, 0.57, -0.14], [0.172, 0.62, -0.075], [0.19, 0.636, -0.015]],
  r: 0.0128,
};

/** What every form of its bone is given: how large its blends are, its dents, its stains. */
export function aged(form: BodyForm): void {
  Object.assign(form, { wholeSize: true, size: 0.3, darkest: 0.68 });
  const [coarse, fine] = [noise3(161), noise3(167)];
  form.lumps = (x, y, z) => (
    (coarse(x * 26, y * 26, z * 26) - 0.5) * 0.002 + (fine(x * 80, y * 80, z * 80) - 0.5) * 0.0007
  );
  form.mottle = (x, y, z, out) => {
    const stain = coarse(x * 13 + 9, y * 11, z * 13);
    const speck = Math.max(0, fine(x * 70, y * 70 + 5, z * 70) - 0.74) * 1.5;
    const light = 0.86 + stain * 0.26 - speck;
    out.set(light, light * (0.95 + stain * 0.06 - speck * 0.2), light * (0.9 + stain * 0.12 - speck * 0.3));
  };
}

/** Its skeleton laid on `rig`, but its skull and jaw. */
export function bodyForm(rig: TwinRig, bones: Node[]): BodyForm {
  const form = new BodyForm(rig.root, bones);
  aged(form);
  const { body, chest, neck, thigh, shin: shank, shoulder, elbow, hand, hipX } = rig;
  const [hip, upper, fore] = [RELIQUARY.hip / 3, RELIQUARY.upper / 3, RELIQUARY.fore / 3];
  ribCage(form, chest, CAGE, BONES);
  girdle(form, chest, GIRDLE, BONES);
  // (rounded back between the shoulders, and coming forward again to the neck's foot)
  backbone(form.on(chest, BONE), [
    [0, -0.1, -0.05], [0, 0.05, -0.058], [0, 0.2, -0.088], [0, 0.4, -0.125], [0, 0.54, -0.115], [0, 0.655, -0.062],
  ], 13, [0.036, 0.029], BONES);
  backbone(form.on(neck, BONE), [[0, -0.012, -0.002], [0, 0.08, 0.004], [0, 0.17, 0.004]], 5, [0.0295, 0.0275], BONES);
  pelvis(form, body, [0, hip, 0], hipX * 0.72, BONES);
  for (const [i, side] of [[0, 1], [1, -1]] as const) {
    form.sided(shoulder[i], side, BONE, (b) => upperArm(b, upper, 0.0195, BONES));
    form.sided(elbow[i], side, BONE, (b) => forearm(b, fore, 0.0155, 1.79, BONES));
    form.sided(thigh[i], side, BONE, (b) => thighbone(b, hip / 2, 0.0235, BONES));
    form.sided(shank[i], side, BONE, (b) => {
      shin(b, hip / 2 - ANKLE + 0.008, 0.0195, BONES);
      bonyFoot(b.placed([0, ANKLE - hip / 2, 0], [0, 0.12, 0], FOOT), ANKLE / FOOT, BONES);
    });
    form.sided(hand[i], side, BONE, (b) => openHand(
      b.placed([0, 0, 0], [0, PALM, 0], HAND), { skin: BONE, nail: WORN, bony: WORN, stout: 0.94 }
    ));
  }
  return form;
}
