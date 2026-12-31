import { type Node, Quat, Vec3 } from '../engine/api/index.ts';
import { fistReach, hold, loosen, poseHand } from '../entities/models/hands';
import { reachArm, resetPose } from '../entities/models/rig';
import { restHands } from '../entities/models/sit';
import { clamp, damp, smooth } from '../util';
import type { Body } from './castle/folk';
import { CASTLE_BOOT } from './castle/limbwear';

export const LID = 0.414;
const SEATED = { w: 1, hip: LID + 0.105, foot: 0.45, before: 0, after: 0 };
const BOTH = [0, 1];
const REST = { roll: [0, 0], bend: [0, 0], along: [0.045, -0.04] };

export function patientPose(man: Pick<Body, 'j' | 'hands' | 'head'>, root: Node, wheel: Node,
  groundHeight: (x: number, z: number) => number) {
  const { j, hands, head } = man;
  const secure = secureLinen(man);
  const ankleAt = new Vec3(), poleAt = new Vec3(), sole = new Quat(), sample = new Vec3();
  function ground(x: number, z: number) {
    sample.set(x, 0, z).applyQuaternion(root.quaternion).add(root.position);
    return groundHeight(sample.x, sample.z) - root.position.y;
  }
  function plant(left: boolean, x: number, z: number) {
    const thigh = left ? j.thighL : j.thighR, knee = left ? j.kneeL : j.kneeR;
    const ankle = left ? j.ankleL : j.ankleR;
    const yaw = left ? 0.12 : -0.19;
    const dx = Math.sin(yaw), dz = Math.cos(yaw);
    const { heel, toe } = CASTLE_BOOT;
    const back = ground(x - heel * dx, z - heel * dz);
    const rise = (ground(x + toe * dx, z + toe * dz) - back) / (heel + toe);
    const pitch = -Math.atan(rise);
    const floor = Math.max(ground(x, z), back + heel * rise);
    ankleAt.set(x, floor + CASTLE_BOOT.sole - SEATED.hip - 0.02, z);
    poleAt.set(dx, 0, dz);
    reachArm(thigh, knee, j.P.thighL, j.P.shinL, ankleAt, poleAt, -1);
    sole.setFromAxisAngle(poleAt.set(0, 1, 0), yaw);
    sole.multiply(ankle.quaternion.setFromAxisAngle(poleAt.set(1, 0, 0), pitch));
    ankle.quaternion.copy(thigh.quaternion).multiply(knee.quaternion).invert().multiply(sole);
  }

  let relief = 0, since = 0, notice = 0, yaw = 0, tending = 0, press = 0;
  let restingPress = 0, restingFold = 0;
  function step(dt: number, time: number, progress: number, lookX: number, lookZ: number) {
    const helped = progress === 1;
    if (progress) {
      // Treatment starts over immediately, even if the hand is still
      // leaving the linen. Resume from that reach and the same fold.
      const reach = smooth(clamp(progress / 0.31, 0, 1));
      press = (restingPress + (1 - restingPress) * reach) * smooth(clamp((1 - progress) / 0.34, 0, 1));
      tending = restingPress ? restingFold + (progress - restingFold) * reach : progress;
    } else {
      restingPress = press = Math.max(0, press - dt * 1.9);
      restingFold = tending;
    }
    const distance = Math.hypot(lookX, lookZ);
    const turn = Math.atan2(lookX, lookZ);
    const near = Math.abs(turn) < 1.94 ? (1 - press) * smooth(clamp((7 - distance) / 3.5, 0, 1)) : 0;
    notice = damp(notice, near, 4, dt);
    yaw = damp(yaw, clamp(turn, -0.9, 0.9) * near, 4.6, dt);
    since = helped ? since + dt : 0;
    relief = damp(relief, helped ? 1 : 0, 2.25, dt);
    // Catch a breath, ease the shoulders, then acknowledge the rescuer once.
    const nod = Math.sin(Math.PI * clamp((since - 0.52) / 0.79, 0, 1)) ** 2;
    const breath = (1 - relief) * 0.027 * Math.sin(2.82 * time) + relief * 0.015 * Math.sin(1.59 * time);
    const lean = 0.29 - 0.17 * relief - 0.052 * notice + breath;
    const pitch = (1 - notice) * (0.68 - relief * 0.52)
      - notice * Math.atan2(0.47, Math.max(1, distance)) - lean + 0.26 * nod;
    resetPose(j);
    j.body.position.y = SEATED.hip + 0.02 - j.P.hipY;
    j.spine.rotation.set(lean * 0.57, yaw * 0.14, 0.054 * (1 - relief));
    j.chest.rotation.set(lean * 0.43, yaw * 0.13, -0.018 * (1 - relief));
    j.neck.rotation.set(pitch * 0.45, yaw * 0.32, 0);
    j.head.rotation.set(pitch * 0.55, yaw * 0.41 + 0.16 * (1 - notice), -0.058 * relief);
    if (head) for (const eye of head.eyes) {
      eye.rotation.y = near * clamp(turn - yaw, -0.2, 0.2);
      eye.rotation.x = 0.08 * (1 - notice);
    }
    wheel.position.y = 0.351 + ground(wheel.position.x + 0.049, wheel.position.z + 0.02);
    plant(true, 0.207, 0.628);
    plant(false, -0.185, 0.389);
    restHands(j, SEATED, BOTH, REST);
    poseHand(hands.L, 0.13 + 0.14 * (1 - relief), 0.08);
    poseHand(hands.R, 0.15, 0.1);
    secure(press, tending);
  }
  function reset() {
    relief = since = notice = yaw = tending = press = restingFold = restingPress = 0;
    step(0, 0, 0, 0, 10);
  }
  return { root, step, reset };
}

// He has already wound a strip of linen around his forearm. Bring his
// free palm over the fold and press it down while the helper is nearby.
function secureLinen({ j, hands: { R } }: Pick<Body, 'j' | 'hands'>) {
  const elbow = new Vec3(), axis = new Vec3(), wrist = new Vec3(), at = new Vec3();
  const start = new Vec3(), toward = new Vec3(), pole = new Vec3(-0.73, -0.96, 0.12);
  const rest = new Quat(), turned = new Quat(), neutral = new Quat();
  return (press: number, progress: number) => {
    if (!press) return;
    const radius = 0.047;
    j.elbowL.getWorldPosition(elbow);
    j.handL.getWorldPosition(axis).sub(elbow).normalize();
    const slide = 0.184 - Math.sin(Math.PI * progress) * 0.035;
    at.copy(elbow).addScaledVector(axis, slide * j.root.scale.x);
    axis.negate();
    j.handR.getWorldPosition(start);
    const across = j.shoulderR.getWorldPosition(toward).sub(at);
    rest.copy(j.handR.quaternion);
    turned.copy(R.vis.quaternion);
    for (let i = 0; i < 3; i++) {
      fistReach(R, axis, across, radius, wrist).negate().add(at);
      wrist.lerp(start, 1 - press);
      wrist.y += 0.117 * Math.sin(Math.PI * press);
      j.chest.worldToLocal(wrist);
      reachArm(j.shoulderR, j.elbowR, j.P.upperL, j.P.foreL, wrist, pole);
      if (i < 2) across.copy(j.elbowR.getWorldPosition(wrist)).sub(j.handR.getWorldPosition(elbow));
    }
    j.handR.quaternion.copy(rest).slerp(neutral, press);
    hold(R, axis, radius, across);
    loosen(R, 1 - 0.86 * press);
    R.vis.quaternion.slerp(turned, 1 - press);
  };
}
