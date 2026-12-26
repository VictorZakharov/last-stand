// Every action has a reason, a look, an approach and a release. The gait owns the joints unless
// a hand has a job. Targets are in the standing frame, scaled to meet furniture in world units.
import { Quat, Vec3 } from '../engine/api/index.ts';
import { fistAxisLocal, hold, layOn, poseHand } from '../entities/models/hands';
import { idle, reachArm, resetPose, updateJoints } from '../entities/models/rig';
import { restHands, sitPose } from '../entities/models/sit';
import { damp } from '../util';
import { G } from '../state';
import { groundHeight } from './ground';
import type { Neighbour } from './neighbourModel';
import type { Errand } from './neighbourDay';

const left = new Vec3(), right = new Vec3(), wanted = new Vec3(), dir = new Vec3();
const rim = new Vec3(), lips = new Vec3(), wrist = new Vec3(), goal = new Vec3(), local = new Vec3();
const table = { at: new Vec3(0, 0.835, 0), normal: new Vec3(0, 1, 0) };
const poleL = new Vec3(0.38, -1, -0.27), poleR = new Vec3(-0.38, -1, -0.27);
const cupPole = new Vec3(-0.48, -1.52, 0.46);
const knuckles = new Vec3();
const shoulder = new Quat(), elbow = new Quat();
const smooth = (u: number) => { const x = Math.min(1, Math.max(0, u)); return x * x * (3 - 2 * x); };
const pulse = (t: number, a: number, b: number, c: number, d: number) => smooth((t - a) / (b - a)) * smooth((d - t) / (d - c));

function reach(b: Neighbour, l: boolean, point: Vec3, weight: number) {
  if (!weight) return;
  const { j } = b, arm = l ? j.shoulderL : j.shoulderR, fore = l ? j.elbowL : j.elbowR;
  shoulder.copy(arm.quaternion);
  elbow.copy(fore.quaternion);
  j.root.localToWorld(wanted.copy(point));
  j.chest.worldToLocal(wanted);
  reachArm(arm, fore, j.P.upperL, j.P.foreL, wanted, l ? poleL : b.cup.visible ? cupPole : poleR, 1, 0.037);
  if (weight < 1) {
    arm.quaternion.slerp(shoulder, 1 - weight);
    fore.quaternion.slerp(elbow, 1 - weight);
  }
}

// The IK aims the wrist. Correct for the distance from the wrist to the centre of the closed fist.
function grip(b: Neighbour, l: boolean, axis: Vec3, radius: number, target: Vec3, w: number, up?: Vec3) {
  const { j } = b, hand = l ? b.left : b.right;
  for (let i = 0; ; i++) {
    hold(hand, axis, radius, up);
    j.root.worldToLocal(local.copy(hand.vis.localToWorld(fistAxisLocal(hand, radius, wanted))));
    if (!w || i === 3 || target.distanceTo(local) < 0.001) return local;
    j.root.worldToLocal((l ? j.handL : j.handR).getWorldPosition(wrist));
    wrist.addScaledVector(goal.copy(target).sub(local), w);
    reach(b, l, wrist, 1);
    updateJoints(j.root);
  }
}

export function moveNeighbour(body: Neighbour, e: Errand, dt: number, time: number, arrived: boolean) {
  const { j, gait, pail, water, rag, cup, spoon, stream, bundle, note, pencil, cover } = body;
  const { root } = j, scale = root.scale.x;
  const { task, at: t, speed } = e;
  const y = groundHeight(e.x, e.z) + (e.lift ?? 0);
  root.position.set(e.x, y, e.z);
  root.rotation.y = e.facing;
  resetPose(j);
  for (const item of [pail, rag, cup, spoon, stream, bundle, note, pencil, cover]) item.visible = false;
  for (const eye of body.head.eyes) eye.visible = task !== 'sleep';
  if (task === 'sleep') {
    const breath = 0.008 * Math.sin(1.28 * time);
    j.body.rotation.x = -Math.PI / 2;
    j.head.rotation.y = -0.46;
    j.head.rotation.x = 0.12;
    j.chest.rotation.x = -0.027 + breath;
    j.elbowL.rotation.x = -0.17;
    j.elbowR.rotation.x = -0.14;
    j.shoulderR.rotation.z = -0.13;
    cover.visible = true;
    cover.position.set(0, 0.067 + breath, -0.69);
    body.last.copy(root.position);
    return;
  }
  if (arrived) {
    gait.place();
    body.velocity = body.angle = 0;
    body.pace = speed;
  }
  gait.advance(dt, speed);
  j.body.position.y = 0.03;
  gait.cycle();
  const phase = time + e.id.charCodeAt(0) * 0.53;
  idle(j, phase, 1 - gait.amt);
  const swing = gait.armSwing(), stride = gait.amt;
  const child = scale < 0.8;
  // Walk with the shoulders in opposition to the hips, loose wrists following the elbows.
  const vigour = child ? 1.36 : e.id === 'fenn' ? 0.72 : e.id === 'mara' ? 0.87 : 1.08;
  for (const s of [1, -1]) {
    const arm = s === 1 ? j.shoulderL : j.shoulderR;
    arm.rotation.z += s * (0.088 + 0.037 * stride + 0.012 * Math.sin(phase * 2 + s));
    arm.rotation.x *= vigour;
    (s === 1 ? j.elbowL : j.elbowR).rotation.x -= 0.084 * stride * vigour;
    (s === 1 ? j.handL : j.handR).rotation.x += 0.11 * s * swing;
  }
  const weight = smooth(Math.min(t, e.duration - t) / 0.67);
  const beat = Math.sin(3.5 * t), slow = Math.sin(1.7 * t);
  const seat = task === 'sit' ? smooth(t / 1.15) : task === 'stretch' ? smooth((e.duration - t) / 1.25) : e.seat ? 1 : 0;
  const carry = task === 'carry' || task === 'check' || task === 'fill';
  const tip = task === 'drink' ? pulse(t, 0.12, 1.14, 2.08, 2.96) : 0;
  const wave = task === 'wave' ? pulse(t, 0.13, 0.68, 1.38, 1.86) : 0;
  const point = task === 'point' ? pulse(t, 0.24, 0.82, 1.5, 2.17) : 0;
  const filling = task === 'fill' ? pulse(t, 0, 1.64, 6.29, 7.97) : 0;
  const take = task === 'toast' ? smooth((t - 0.24) / 1.21) : task === 'drink' ? smooth((3.84 - t) / 0.92) : 0;
  const leftPoint = e.focus && Math.sin(Math.atan2(e.focus.x - e.x, e.focus.z - e.z) - e.facing) > 0;
  let bend = 0, twist = 0, pitch = 0, look = 0, wl = weight, wr = weight;
  left.set(0.27, 0.9, 0.12);
  right.set(-0.27, 0.9, 0.12);
  const focus = e.focus;
  if (focus) {
    const yaw = Math.atan2(focus.x - e.x, focus.z - e.z) - e.facing;
    look = Math.atan2(Math.sin(yaw), Math.cos(yaw)) * (task === 'point' ? point : weight);
  }
  switch (task) {
    case 'walk':
      wl = wr = 0;
      if (e.door) {
        const d = e.door;
        const x = (d.x - e.x) * Math.cos(e.facing) - (d.z - e.z) * Math.sin(e.facing);
        const z = (d.x - e.x) * Math.sin(e.facing) + (d.z - e.z) * Math.cos(e.facing);
        const leftHand = x > 0;
        const take = d.grip * smooth((z + 0.16) / 0.38);
        (leftHand ? left : right).set(x / scale, (d.y - y) / scale, z / scale);
        if (leftHand) wl = take; else wr = take;
        look = Math.atan2(x, z) * take;
        bend = take * 0.19 + (child ? 0 : 0.25 * d.open);
        pitch = 0.16 * d.open;
      }
      break;
    case 'check':
    case 'carry':
    case 'fill':
      wl = 1;
      wr = filling * 0.69;
      left.set(0.414, 0.965 + 0.015 * Math.abs(swing), 0.14 - 0.049 * swing);
      left.lerp(wanted.set(0.263 / scale, 0.935 / scale, 0.49 / scale), filling);
      if (task === 'check') left.y += 0.134 * weight;
      right.set(-0.18, 1.13, 0.413);
      bend = filling * (child ? 0.37 : 0.57);
      twist = -0.06 + 0.11 * filling;
      pitch = task === 'check' ? 0.42 * weight : 0.23 * filling;
      look = task === 'check' ? 0.58 * weight : 0.21 * filling;
      break;
    case 'wipe':
    case 'scrub':
    case 'press':
    case 'stir': {
      const rub = task === 'scrub', mix = task === 'stir', press = task === 'press';
      const stroke = rub ? Math.sin(t * 7.4) : beat;
      bend = (press ? 0.48 + 0.088 * beat : 0.424) * weight * (child ? 0.54 : 1);
      pitch = 0.23 * weight;
      twist = 0.1 * slow * weight;
      const level = 0.835 / scale;
      const pottery = press && (e.id === 'nessa' || e.id === 'bram');
      const work = pottery ? 0.24 : 0;
      right.set(mix ? -0.079 + 0.065 * beat : -0.164 + (press ? 0.023 : rub ? 0.061 : 0.143) * stroke,
        level + (mix ? 0.305 : press ? work + 0.105 - 0.042 * beat : 0.06),
        (child ? 0.416 : 0.504) + (mix ? 0.075 * Math.cos(3.5 * t) : 0.048 * stroke));
      left.set(0.213, press ? right.y : level + 0.046, press ? right.z : 0.432);
      break;
    }
    case 'sit':
      pitch = 0.113 + 0.043 * slow;
      break;
    case 'sew': {
      const pull = (1 - Math.cos(3.4 * t)) * 0.5;
      pitch = 0.34 * weight;
      left.set(0.073, 0.59 / scale + 0.26, 0.337);
      right.set(-0.025 - 0.164 * pull, left.y + 0.026 + 0.188 * pull, 0.349 - 0.048 * pull);
      break;
    }
    case 'stretch':
      // Ease a stiff shoulder after stitching, then brace both hands on the thighs to rise.
      wl = 0;
      wr = pulse(t, 0.24, 1.18, 2.22, 3.2);
      // The seated hips are substantially below the standing frame.
      right.set(0.025, 0.59 / scale + 0.346, 0.218);
      twist = 0.17 * wr;
      pitch = 0.117 * wr;
      break;
    case 'warm': {
      const rub = (1 + Math.sin(1.29 * t)) / 2;
      left.set(0.16 - rub * 0.1, 1.145 + 0.025 * beat, 0.45 - 0.18 * rub);
      right.set(-0.16 + rub * 0.1, 1.145 - 0.025 * beat, 0.45 - 0.18 * rub);
      bend = 0.138 * weight;
      pitch = 0.17 * weight;
      break;
    }
    case 'wave':
      wl = 0;
      wr = wave;
      right.set(-0.338 + 0.084 * Math.sin(9 * (t - 0.62)), 1.471 + 0.03 * beat, 0.28);
      pitch = 0.08 * wave;
      break;
    case 'order':
      wl = 0;
      wr = pulse(t, 0.2, 0.61, 0.91, 1.5);
      right.set(-0.187, 1.307, 0.381);
      pitch = -0.06 + 0.12 * wr;
      break;
    case 'point': {
      wl = leftPoint ? point : 0;
      wr = leftPoint ? 0 : point;
      const s = leftPoint ? 1 : -1;
      (leftPoint ? left : right).set(0.602 * s, 1.236, 0.262);
      twist = s * 0.28 * point;
      break;
    }
    case 'listen':
    case 'nod':
      wl = wr = 0;
      pitch = task === 'nod' ? pulse(t, 0.33, 0.68, 0.76, 1.14) * 0.208 : 0.045 * slow;
      j.head.rotation.z = 0.061 * weight;
      break;
    case 'toast':
    case 'drink': {
      wl = 0;
      wr = task === 'toast' ? smooth(t / 0.37) : smooth((4 - t) / 0.28);
      const raise = task === 'toast' ? pulse(t, 1.18, 1.86, 2.03, 2.88) : 0;
      cup.visible = true;
      right.set(-0.219, 1.143 / scale, (child ? 0.37 : 0.493) / scale);
      right.lerp(wanted.set(-0.212, 1.221 + 0.127 * raise, 0.347), take);
      right.lerp(wanted.set(-0.119, 1.506, 0.219), tip);
      pitch = 0.18 * (1 - take) - 0.124 * tip;
      bend = (child ? 0.19 : 0.092) * (1 - take);
      break;
    }
    case 'deliver':
    case 'unload':
    case 'arrange': {
      const down = task === 'unload' ? smooth(t / 1.57) : 0;
      if (task === 'arrange') {
        wl = wr = weight * 0.7;
        left.set(0.065, 1.1, 0.29);
        right.set(-0.051, 1.104 + beat * 0.019, 0.294);
        pitch = 0.28 * weight;
      } else {
        wl = wr = 1 - down;
        bend = 0.093 + 0.65 * pulse(t, 0, 1.52, 1.73, 3.14) * +(task === 'unload');
        left.set(0.215, 1.064 - down * 0.429, 0.319 + down * 0.109);
        right.set(-left.x, left.y, left.z);
      }
      break;
    }
    case 'read':
    case 'draw':
      wl = wr = task === 'draw' ? weight : 0;
      left.set(0.124, 1.143, 0.31);
      right.set(-0.036 + 0.042 * beat, 1.202, 0.36 + slow * 0.029);
      pitch = task === 'draw' ? 0.361 : 0.085 * slow;
      look = task === 'read' ? 0.15 * Math.sin(0.85 * t) : 0;
      break;
    case 'rest':
      wl = wr = 0;
      twist = 0.063 * slow;
      look = 0.18 * Math.sin(phase * 0.67);
      break;
  }
  const blend = arrived ? 1 : 1 - Math.exp(-dt * 17);
  body.lean = damp(body.lean, bend + stride * (carry ? 0.047 : 0.065), 9, dt);
  body.turn = damp(body.turn, twist, 8, dt);
  j.spine.rotation.x += body.lean * 0.64;
  j.chest.rotation.x += body.lean * 0.36;
  j.chest.rotation.y += body.turn;
  j.chest.rotation.z += carry ? -0.054 : 0;
  body.pitch = damp(body.pitch, pitch, 11, dt);
  j.head.rotation.x += body.pitch - body.lean * 0.43;
  body.attention = Math.max(0, body.attention - dt);
  if (body.attention && !focus && !e.door && (task === 'walk' || task === 'rest' || task === 'sit' || task === 'carry')) {
    const a = Math.atan2(G.player.pos.x - e.x, G.player.pos.z - e.z) - e.facing;
    look = Math.atan2(Math.sin(a), Math.cos(a));
  }
  body.gaze = damp(body.gaze, Math.max(-0.93, Math.min(0.93, look)), 7, dt);
  j.head.rotation.y += body.gaze;
  updateJoints(root);
  gait.standOrWalk(gait.stands(speed));
  gait.plant(dt, { x: speed * Math.sin(e.facing), z: speed * Math.cos(e.facing) });
  const sitting = { w: seat, hip: 0.49 + 0.09 * scale, foot: (child ? 0.61 : 0.41) * scale, before: 0, after: 0 };
  if (seat) sitPose(j, sitting, time);
  updateJoints(root);
  reach(body, true, body.armL.lerp(left, blend), wl);
  reach(body, false, body.armR.lerp(right, blend), wr);
  if (seat) restHands(j, sitting, [0, 1], undefined, 0.007, undefined, 1, task === 'sit' ? [0, 0] : [wl, wr]);
  updateJoints(root);
  poseHand(body.left, task === 'warm' || seat ? 0.17 : 0.35, 0.19, leftPoint ? point : 0);
  poseHand(body.right, task === 'warm' || wave ? 0.089 : 0.35, 0.22, leftPoint ? 0 : point);
  if (wave) {
    // Fingers above the wrist, palm towards the other person, a little follow-through.
    const q = body.right.vis.quaternion;
    j.handR.getWorldQuaternion(shoulder).invert();
    root.getWorldQuaternion(elbow);
    q.setFromAxisAngle(dir.set(0, 0, 1), Math.PI + 0.19 * Math.sin(t * 9 - 0.6));
    q.premultiply(elbow).premultiply(shoulder).slerp(elbow.identity(), 1 - wave);
  }
  if (task === 'stir' || task === 'wipe' || task === 'scrub') {
    layOn(body.left, table);
    if (task !== 'stir') layOn(body.right, table);
  }
  if (task === 'wipe' || task === 'scrub' || task === 'sew') {
    rag.visible = true;
    if (task === 'sew') {
      rag.position.copy(body.armL);
      rag.position.z += 0.066;
      rag.rotation.x = 0.65;
    } else {
      rag.position.set(body.armR.x, 0.835 / scale + 0.019, body.armR.z + 0.054);
      rag.rotation.x = 0;
    }
  }
  if (task === 'draw') {
    note.visible = pencil.visible = true;
    note.position.set(0.044, 1.141, 0.383);
    note.rotation.x = -0.29;
    dir.set(0, 1, 0).transformDirection(root.matrixWorld);
    pencil.position.copy(grip(body, false, dir, 0.005, right, 0));
  }
  if (task === 'deliver' || task === 'unload') {
    bundle.visible = true;
    const lower = task === 'unload' ? smooth(t / 1.65) : 0;
    bundle.position.set(0, 1.054 - lower * 0.937 + stride * Math.sin(phase * 6) * 0.012, 0.371 + lower * 0.31);
  }
  if (carry) {
    pail.visible = true;
    dir.set(filling, 0, 1 - filling).normalize().transformDirection(root.matrixWorld);
    const step = Math.min(0.04, dt);
    body.velocity += step * (-27 * body.angle - 3.6 * body.velocity) - 1.29 * (speed - body.pace);
    body.angle += step * body.velocity;
    pail.rotation.set(-body.angle - 0.039 * swing, Math.atan2(filling, 1 - filling), 0);
    const spout = child ? 0.412 : 0.563;
    rim.set(0.263 / scale, 0.913 / scale, spout / scale);
    pail.position.copy(grip(body, true, dir, 0.016, rim, filling));
    water.visible = !e.empty && (task !== 'fill' || t > 2);
    water.position.y = -0.257 - (task === 'fill' ? (1 - smooth((t - 2) / 4)) * 0.103 : 0);
    water.rotation.z = -pail.rotation.x * 0.75 * filling;
    water.rotation.x = -pail.rotation.x * 0.75 * (1 - filling);
    if (task === 'fill' && t > 1.94 && t < 6.1) {
      const length = Math.max(0.01, 0.864 / scale - pail.position.y - water.position.y);
      stream.visible = true;
      stream.position.set(0.263 / scale, 0.864 / scale - length / 2, (child ? 0.476 : 0.626) / scale);
      stream.scale.y = length;
    }
  }
  body.pace = speed;
  if (task === 'stir') {
    spoon.visible = true;
    spoon.rotation.x = -0.175;
    dir.set(0, 1, 0).applyQuaternion(spoon.quaternion).transformDirection(root.matrixWorld);
    spoon.position.copy(grip(body, false, dir, 0.009, right, 0));
  }
  if (task === 'drink' || task === 'toast' || task === 'order' && t > 1.9) {
    cup.visible = true;
    cup.rotation.x = -tip * (0.58 + 0.104 * smooth((t - 1.26) / 0.33));
    const bar = child ? 0.39 : 0.537;
    rim.set(-0.219, 1.07 / scale + 0.07, bar / scale);
    if (task === 'order' || task === 'drink' && t > 3.82 || task === 'toast' && t < 0.23) {
      cup.position.copy(rim);
    } else {
      // The contact point is the near lip of the vessel, with the handle to the right of the nose.
      root.worldToLocal(body.mouth.getWorldPosition(lips));
      lips.sub(goal.set(0.108, 0.07, -0.059).applyQuaternion(cup.quaternion));
      rim.lerp(right, take).lerp(lips, tip);
      dir.set(0, 1, 0).applyQuaternion(cup.quaternion).transformDirection(root.matrixWorld);
      // With the elbow folded the forearm can line up with the handle. Use the cup frame
      // to keep the wrist on the outside of the mug throughout the sip.
      knuckles.set(-0.35 - tip * 0.61, -0.52, -1 + tip * 1.27).transformDirection(root.matrixWorld);
      cup.position.copy(grip(body, false, dir, 0.008, rim, 1, knuckles));
    }
  }
  body.last.copy(root.position);
}
