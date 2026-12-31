// Grip a real handle with the posed hero's hand. Keep IK memory separate from
// the weapon pose and blend back through the wrist's anatomical angles.
import { Quat, Vec3, type Node } from '../engine/api/index.ts';
import { clampWrist, wristAngles, wristTurn } from '../entities/models/anatomy';
import { recall, remembered, solveArm, type ArmMemory } from '../entities/models/armIK';
import { fistReach, fistTurn, hold, loosen, SLANT } from '../entities/models/hands';
import type { Model } from '../types';
import { lerp } from '../util';

export interface HandAction {
  /** whoever's hands they are: the hero, a partner, or one of the village's folk on the same rig */
  hero: { model: Pick<Model, 'joints' | 'hands' | 'root'> };
  hidden: Set<Node>;
  arms: { L: ArmMemory; R: ArmMemory };
  dt: number;
  /** the fastest an elbow goes round (m/s; none: a calm hand's 1.1) */
  elbow?: number;
}

export function freeHands(s: HandAction) {
  const j = s.hero.model.joints!, hands = s.hero.model.hands!;
  for (const joint of [j.handR, j.handL]) {
    for (const item of joint.children) {
      if (item === hands.R.vis || item === hands.L.vis || !item.visible) continue;
      s.hidden.add(item);
      item.visible = false;
    }
  }
}

const vertical = new Vec3(0, 1, 0), up = new Vec3(), wrist = new Vec3(), turn = new Quat(), pole = new Vec3();
const fingers = Array.from({ length: 15 }, () => new Quat());

export function graspHandle(s: HandAction, left: boolean, at: Vec3, axis: Vec3, radius: number,
  facing: number, reach: number, curl: number, toWrist?: Vec3) {
  const model = s.hero.model, j = model.joints!, hand = left ? model.hands!.L : model.hands!.R;
  const r = radius / model.root.scale.x;
  // (the hand's length, from the handle toward his wrist: level and back toward him, unless the reach says)
  if (toWrist) up.copy(toWrist);
  else up.set(0, 0, -1).applyAxisAngle(vertical, facing);
  fistTurn(hand, axis, up, turn);
  fistReach(hand, axis, up, r, wrist).negate().add(at);
  const bones = left ? [j.shoulderL, j.elbowL, j.handL] : [j.shoulderR, j.elbowR, j.handR];
  const rest = bones.map(b => b.quaternion.clone());
  const shoulder = bones[0], home = shoulder.position.clone();
  const neutral = wristAngles(rest[2].clone().multiply(hand.vis.quaternion), left);
  const own = remembered(shoulder), side = left ? 'L' : 'R';
  recall(shoulder, s.arms[side]);
  pole.set(left ? 0.65 : -0.65, -1, 0).applyAxisAngle(vertical, facing);
  const fit = solveArm(j, left, { wrist, hand: turn, pole, girdle: true,
    roll: { axis, range: 0.8, at }, slant: SLANT, slantOnHandle: true, glide: 1 - Math.exp(-20 * s.dt),
    maxMove: (s.elbow ?? 1.1) * s.dt, keep: 2 });
  s.arms[side] = remembered(shoulder);
  recall(shoulder, own);
  const digits = [...hand.f, hand.thumb];
  if (reach < 1) {
    let i = 0;
    for (const digit of digits) for (const node of digit.j) fingers[i++].copy(node.quaternion);
  }
  hold(hand, axis, r, up.applyAxisAngle(axis, fit.roll), fit.slant);
  loosen(hand, 0.8 * (1 - curl));
  const joint = bones[2].quaternion;
  turn.copy(joint).multiply(hand.vis.quaternion);
  clampWrist(turn, left, turn);
  if (reach < 1) {
    shoulder.position.lerp(home, 1 - reach);
    shoulder.quaternion.slerp(rest[0], 1 - reach);
    bones[1].quaternion.slerp(rest[1], 1 - reach);
    joint.slerp(rest[2], 1 - reach);
    let i = 0;
    for (const digit of digits) for (const node of digit.j) node.quaternion.slerp(fingers[i++], 1 - reach);
    // Blend the actual anatomical angles: two independent shortest-path
    // quaternion blends could reverse direction in the middle of letting go.
    const held = wristAngles(turn, left);
    wristTurn(lerp(neutral.pronation, held.pronation, reach), lerp(neutral.flexion, held.flexion, reach),
      lerp(neutral.radial, held.radial, reach), left, turn);
  }
  hand.vis.quaternion.copy(joint).invert().multiply(turn);
}
