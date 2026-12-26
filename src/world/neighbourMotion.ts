// Pose the chores over the shared gait. Targets are wrists in the resident's standing frame.
import { Vec3 } from '../engine/api/index.ts';
import { fistAxisLocal, hold, layOn, poseHand } from '../entities/models/hands';
import { idle, reachArm, resetPose, updateJoints } from '../entities/models/rig';
import { restHands, sitPose } from '../entities/models/sit';
import { damp } from '../util';
import { G } from '../state';
import { groundHeight } from './ground';
import type { Neighbour } from './neighbourModel';
import type { Errand } from './neighbourDay';

const left = new Vec3(), right = new Vec3(), wanted = new Vec3(), dir = new Vec3();
const rim = new Vec3(), lips = new Vec3(), wrist = new Vec3();
const table = { at: new Vec3(0, 0.835, 0), normal: new Vec3(0, 1, 0) };
const poleL = new Vec3(0.54, -1, -0.62), poleR = new Vec3(-0.54, -1, -0.62);
const smooth = (u: number) => { const x = Math.min(1, Math.max(0, u)); return x * x * (3 - 2 * x); };

export function moveNeighbour(body: Neighbour, e: Errand, dt: number, time: number, arrived: boolean) {
  const { j, gait, pail, water, rag, cup, spoon } = body;
  const { root, P } = j, scale = root.scale.x;
  const { task, at: t, speed } = e;
  const y = groundHeight(e.x, e.z);
  root.position.set(e.x, y, e.z);
  root.rotation.y = e.facing;
  if (arrived) {
    gait.place();
    body.velocity = body.angle = 0;
    body.pace = speed;
  }
  resetPose(j);
  gait.advance(dt, speed);
  j.body.position.y = 0.03;
  gait.cycle();
  idle(j, time, 1 - gait.amt);
  const swing = gait.armSwing();
  const weight = smooth(Math.min(t, e.duration - t) / 0.58);
  const beat = Math.sin(3.5 * t), slow = Math.sin(1.7 * t);
  const seat = task === 'sit' ? smooth(t / 1.15) : task === 'stretch' ? smooth((e.duration - t) / 1.25) : e.seat ? 1 : 0;
  const level = 0.875 / scale;
  const carry = task === 'carry' || task === 'check' || task === 'fill';
  const tip = task === 'drink' ? smooth(Math.min(t, 4 - t) / 1.1) : 0;
  let bend = 0, twist = 0, pitch = 0;
  left.set(0.29, 0.927, 0.09 + 0.18 * swing);
  right.set(-0.29, 0.927, 0.09 - 0.18 * swing);
  if (e.seat) {
    left.set(0.167, 0.59 / scale + 0.115, 0.29);
    right.set(-0.167, left.y, 0.29);
  }
  switch (task) {
    case 'fill': {
      // Lift over the stone rim, dip into the water, then bring the pail back by the same arc.
      const before = Math.min(t, 6 - t);
      const extend = smooth((before - 0.65) / 1.15), dip = smooth((before - 1.8) / 0.9);
      const lift = smooth(before / 0.65);
      bend = 0.39 * extend + 0.44 * dip;
      left.set(0.32 - 0.14 * extend, 0.94 + lift * (0.36 + 0.6 * (1 - scale)) - 0.37 * dip, 0.16 + 0.62 * extend);
      right.set(-0.24, 1.06 - 0.2 * extend, 0.33 + 0.15 * extend);
      pitch = 0.21 * lift;
      break;
    }
    case 'carry':
    case 'check':
      left.set(0.391, 0.942, 0.15 + 0.047 * swing);
      twist = -0.045;
      if (task === 'check') pitch = 0.43;
      break;
    case 'wipe':
    case 'scrub':
    case 'press':
    case 'stir': {
      const rub = task === 'scrub', mix = task === 'stir', press = task === 'press';
      const stroke = rub ? Math.sin(t * 7.4) : beat;
      bend = (press ? 0.42 + 0.094 * beat : 0.39) * weight;
      pitch = 0.27;
      twist = 0.1 * slow;
      right.set(mix ? -0.09 + 0.072 * beat : -0.17 + (press ? 0.027 : rub ? 0.072 : 0.182) * stroke,
        level + (mix ? 0.19 : press ? 0.07 - 0.053 * beat : 0.042),
        0.5 + (mix ? 0.06 * Math.cos(3.5 * t) : 0.046 * stroke));
      left.set(0.23, press ? right.y : level + 0.012, press ? right.z : 0.444);
      break;
    }
    case 'sit':
      pitch = 0.18 + 0.052 * slow;
      break;
    case 'sew':
      pitch = 0.39;
      left.set(0.083, 0.59 / scale + 0.26, 0.34);
      right.set(-0.13 - 0.1 * slow, left.y + 0.12 * (1 + slow), 0.33 + 0.035 * beat);
      break;
    case 'stretch':
      left.lerp(wanted.set(0.34, 1.61, 0.22), weight);
      right.lerp(wanted.set(-0.34, 1.61, 0.22), weight);
      pitch = -0.18 * weight;
      break;
    case 'warm':
      left.set(0.16, 1.17 + 0.035 * beat, 0.514);
      right.set(-0.16, 1.17 - 0.035 * beat, 0.514);
      bend = 0.14;
      break;
    case 'wave':
    case 'order':
      right.set(-0.325 + weight * 0.085 * Math.sin(6 * t), 1.47 + 0.09 * weight, 0.32);
      break;
    case 'point':
      right.set(-0.31, 1.31, 0.505);
      twist = -0.23;
      break;
    case 'listen':
      twist = 0.16 * slow;
      right.set(-0.17, 1.26, 0.29);
      break;
    case 'nod':
      pitch = 0.15 * (1 - Math.cos(4.1 * t)) * weight;
      break;
    case 'toast':
    case 'drink':
      right.set(-0.204 + 0.16 * tip, 1.16 + 0.24 * weight * (1 - tip) + 0.36 * tip, 0.4 - 0.13 * tip);
      pitch = -0.14 * tip;
      break;
    case 'rest':
      left.set(0.19, 1.09, 0.18);
      right.set(-0.19, 1.09, 0.18);
      twist = 0.105 * slow;
      break;
  }
  const blend = arrived ? 1 : 1 - Math.exp(-dt * 12);
  body.lean = damp(body.lean, bend, 7, dt);
  body.turn = damp(body.turn, twist, 6, dt);
  j.spine.rotation.x += body.lean * 0.62;
  j.chest.rotation.x += body.lean * 0.38;
  j.chest.rotation.y += body.turn;
  body.pitch = damp(body.pitch, pitch, 8, dt);
  j.head.rotation.x += body.pitch;
  // Keep the hands at work while turning to acknowledge a visitor.
  const look = Math.atan2(G.player.pos.x - e.x, G.player.pos.z - e.z) - e.facing;
  const glance = Math.atan2(Math.sin(look), Math.cos(look));
  body.attention = Math.max(0, body.attention - dt);
  body.gaze = damp(body.gaze, body.attention ? Math.max(-0.95, Math.min(0.95, glance)) : 0, 6, dt);
  j.head.rotation.y += body.gaze;
  updateJoints(root);
  gait.standOrWalk(gait.stands(speed));
  gait.plant(dt, { x: speed * Math.sin(e.facing), z: speed * Math.cos(e.facing) });
  const sitting = { w: seat, hip: 0.49 + 0.09 * scale, foot: (scale < 0.8 ? 0.61 : 0.41) * scale, before: 0, after: 0 };
  if (seat) sitPose(j, sitting, time);
  updateJoints(root);
  for (const l of [true, false]) {
    const target = (l ? body.armL : body.armR).lerp(l ? left : right, blend);
    root.localToWorld(wanted.copy(target));
    j.chest.worldToLocal(wanted);
    reachArm(l ? j.shoulderL : j.shoulderR, l ? j.elbowL : j.elbowR, P.upperL, P.foreL, wanted, l ? poleL : poleR, 1, 0.045);
  }
  if (seat) {
    const free = task === 'sit' ? 0 : weight;
    restHands(j, sitting, [0, 1], undefined, 0.007, undefined, 1, [free, free]);
  }
  updateJoints(root);
  poseHand(body.left, task === 'warm' || task === 'sit' ? 0.16 : 0.41, 0.17);
  poseHand(body.right, task === 'wave' || task === 'warm' || task === 'order' ? 0.1 : 0.45, 0.2, task === 'point' ? 1 : 0);
  if (task === 'press' || task === 'stir' || task === 'wipe' || task === 'scrub') {
    layOn(body.left, table);
    if (task !== 'stir') layOn(body.right, table);
  }
  rag.visible = task === 'wipe' || task === 'scrub' || task === 'sew';
  if (rag.visible) {
    if (task === 'sew') {
      rag.position.copy(body.armL);
      rag.position.z += 0.077;
      rag.rotation.x = 0.65;
    } else {
      rag.position.set(body.armR.x, 0.835 / scale + 0.019, body.armR.z + 0.054);
      rag.rotation.x = 0;
    }
  }
  cup.visible = task === 'drink' || task === 'toast';
  spoon.visible = task === 'stir';
  pail.visible = carry;
  if (carry) {
    dir.set(0, 0, 1).transformDirection(root.matrixWorld);
    hold(body.left, dir, 0.016);
    pail.position.copy(root.worldToLocal(body.left.vis.localToWorld(fistAxisLocal(body.left, 0.016, wanted))));
    // Pendulum about the bail. A stop swings the pail forward and the water settles independently.
    const step = Math.min(0.04, dt);
    body.velocity += step * (-27 * body.angle - 3.6 * body.velocity) - 1.72 * (speed - body.pace);
    body.angle += step * body.velocity;
    pail.rotation.x = -body.angle - 0.054 * swing;
    if (task === 'fill') pail.rotation.x -= 0.62 * smooth((Math.min(t, 6 - t) - 1.5) / 1.15);
    water.visible = task !== 'fill' || t > 3;
    water.rotation.x = -pail.rotation.x * 0.78;
  }
  body.pace = speed;
  if (cup.visible || spoon.visible) {
    const prop = cup.visible ? cup : spoon;
    prop.rotation.x = cup.visible ? -0.86 * tip : -0.19;
    dir.set(0, 1, 0).applyQuaternion(prop.quaternion).transformDirection(root.matrixWorld);
    hold(body.right, dir, 0.009);
    prop.position.copy(root.worldToLocal(body.right.vis.localToWorld(fistAxisLocal(body.right, 0.009, wanted))));
    if (tip) {
      // Close the remaining distance between the near rim and the lip on this particular head.
      j.head.localToWorld(lips.set(0, 0.05, 0.085));
      cup.localToWorld(rim.set(0, 0.067, 0.02));
      j.handR.getWorldPosition(wrist).addScaledVector(lips.sub(rim), tip);
      j.chest.worldToLocal(wrist);
      reachArm(j.shoulderR, j.elbowR, P.upperL, P.foreL, wrist, poleR, 1, 0.045);
      updateJoints(root);
      hold(body.right, dir, 0.009);
      cup.position.copy(root.worldToLocal(body.right.vis.localToWorld(fistAxisLocal(body.right, 0.009, wanted))));
    }
  }
  body.last.copy(root.position);
}
