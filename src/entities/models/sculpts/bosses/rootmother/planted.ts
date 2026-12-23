// The Rootmother's hands kept where they lie on her stump's rim, however her body sways, leans into a throw of her other
// arm or sinks as she dies: each arm bent to reach from her shoulder to where its hand lies at rest. Posed by its angles
// alone, a hand slid on the rim with her sway and went down through the bark with her lean.
import { Mat4, Quat, Vec3 } from '../../../../../engine/api/index.ts';
import { clamp } from '../../../../../util.ts';
import { FORE, UPPER, type RootmotherRig } from './rig';

/** An arm's turns: its shoulder's, its elbow's and its hand's (rad; `y`, `z`, `yaw` and `roll` her left's). */
export interface ArmPose { x: number; y: number; z: number; el: number; hand: number; yaw: number; roll: number }

const ACROSS_X = new Vec3(1, 0, 0);
const turnOf = (x: number, y: number, z: number): Quat => {
  const about = (axis: Vec3, by: number): Quat => new Quat().setFromAxisAngle(axis, by);
  return about(new Vec3(1, 0, 0), x).multiply(about(new Vec3(0, 1, 0), y)).multiply(about(new Vec3(0, 0, 1), z));
};
const [across, up, ahead, reach, elbowAt, toHand] = Array.from({ length: 6 }, () => new Vec3());
const [bodyTurn, shoulderTurn, foreTurn, handTurn] = Array.from({ length: 4 }, () => new Quat());
const basis = new Mat4();

/** Lays `rig`'s arms by `rest` and answers with what holds each hand there: called once her waist and chest are turned
 *  and her arms posed, with how much of each arm is still at rest (1 its hand held on the rim, 0 as it was posed). */
export function plantedHands({ waist, chest, shoulder, elbow, hand }: RootmotherRig, waistY: number, rest: ArmPose) {
  // where each hand and elbow lies with her body upright, from her chest's joint
  const laid = shoulder.map((joint, i) => {
    const side = i === 0 ? 1 : -1;
    const upper = turnOf(rest.x, side * rest.y, side * rest.z);
    const fore = upper.clone().multiply(turnOf(rest.el, 0, 0));
    const bend = new Vec3(0, -UPPER, 0).applyQuaternion(upper);
    const wrist = joint.position.clone().add(bend).add(new Vec3(0, -FORE, 0).applyQuaternion(fore));
    return {
      bend, turn: fore.multiply(turnOf(rest.hand, side * rest.yaw, side * rest.roll)),
      wrist: wrist.add(chest.position).add(new Vec3(0, waistY, 0)),
    };
  });
  return (stays: number[]): void => {
    bodyTurn.copy(waist.quaternion).multiply(chest.quaternion).invert();
    laid.forEach(({ bend, turn, wrist }, i) => {
      if (stays[i] <= 0) return;
      // the way from her shoulder to where the hand lies, in her chest's own space as it's turned now
      const chestAt = elbowAt.copy(chest.position).applyQuaternion(waist.quaternion).add(waist.position);
      reach.copy(wrist).sub(chestAt).applyQuaternion(bodyTurn).sub(shoulder[i].position);
      const far = clamp(reach.length(), 0.3, (UPPER + FORE) * 0.995);
      reach.normalize();
      const along = (UPPER ** 2 + far ** 2 - FORE ** 2) / (2 * far);
      // (her elbow kept on the side it's on at rest)
      across.copy(bend).addScaledVector(reach, -bend.dot(reach)).normalize();
      elbowAt.copy(reach).multiplyScalar(along).addScaledVector(across, Math.sqrt(Math.max(0, UPPER ** 2 - along ** 2)));
      toHand.copy(reach).multiplyScalar(far).sub(elbowAt).normalize();
      up.copy(elbowAt).normalize().negate();
      const bent = -Math.acos(clamp(-toHand.dot(up), -1, 1));
      ahead.copy(toHand).addScaledVector(up, -toHand.dot(up)).normalize();
      across.crossVectors(up, ahead);
      shoulderTurn.setFromRotationMatrix(basis.makeBasis(across, up, ahead));
      foreTurn.setFromAxisAngle(ACROSS_X, bent);
      handTurn.copy(shoulderTurn).multiply(foreTurn).invert().multiply(bodyTurn).multiply(turn);
      shoulder[i].quaternion.slerp(shoulderTurn, stays[i]);
      elbow[i].rotation.x += (bent - elbow[i].rotation.x) * stays[i];
      hand[i].quaternion.slerp(handTurn, stays[i]);
    });
  };
}
