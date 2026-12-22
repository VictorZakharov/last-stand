// The Rift Witch's hands of bone, long and fine, held open under the orb, and the forearms they stand on
// as far up as her sleeves show them.
import type { Node } from '../../../../engine/api/index.ts';
import { BodyForm } from '../../form/bodyForm';
import { forearm } from '../../form/bones';
import { openHand, type HandLook } from '../../form/hands';
import type { Joints } from '../../rig';
import { BONE, BONES, WORN } from './tones';

const LOOK: HandLook = { skin: BONE, nail: WORN, bony: WORN, stout: 0.72, claw: { long: 0.016, r: 0.0048, drop: 0.002 } };
/** how far each hand is turned on its forearm (rad), and how much longer than a man's it is */
const TURNED = 2.3;
const LONG = 1.32;

export function handsForm(j: Joints, bones: Node[]): BodyForm {
  const form = new BodyForm(j.root, bones);
  form.size = 0.35;
  for (const [hand, elbow, side] of [[j.handL, j.elbowL, 1], [j.handR, j.elbowR, -1]] as const) {
    form.sided(hand, side, BONE, (b) => openHand(b.placed([0, 0, 0], [0, TURNED, 0], LONG), LOOK));
    form.sided(elbow, side, BONE, (b) => forearm(b, j.P.foreL, 0.0108, TURNED, BONES));
  }
  return form;
}
