// Every action has a reason, a look, an approach and a release. The gait owns the joints unless
// a hand has a job. Targets are in the standing frame, scaled to meet furniture in world units.
import { Quat, Vec3, type Node } from '../engine/api/index.ts';
import { asleepPose } from '../entities/models/bedtime';
import { fistAxisLocal, fistReach, hold, layOn, poseHand } from '../entities/models/hands';
import { idle, reachArm, resetPose, updateJoints } from '../entities/models/rig';
import { restHands, sitPose } from '../entities/models/sit';
import { damp } from '../util';
import { G } from '../state';
import { groundHeight } from './ground';
import { BAR } from '../data/tavern';
import type { Neighbour } from './neighbourModel';
import type { Errand } from './neighbourDay';

const left = new Vec3(), right = new Vec3(), wanted = new Vec3(), dir = new Vec3();
const rim = new Vec3(), lips = new Vec3(), wrist = new Vec3(), goal = new Vec3(), local = new Vec3();
const table = { at: new Vec3(0, 0.835, 0), normal: new Vec3(0, 1, 0) };
const poleL = new Vec3(0.38, -1, -0.27), poleR = new Vec3(-0.38, -1, -0.27);
const cupPole = new Vec3(-0.48, -1.52, 0.46);
const knuckles = new Vec3();
const freeHand = new Quat(), shoulder = new Quat(), elbow = new Quat();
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

export function moveNeighbour(body: Neighbour, e: Errand, dt: number, time: number, arrived: boolean, tool?: Node) {
  const { j, gait, pail, water, rag, cup, spoon, stream, bundle, note, pencil, cover } = body;
  const { root } = j, scale = root.scale.x;
  const { task, at: t, speed } = e;
  const y = groundHeight(e.x, e.z) + (e.lift ?? 0);
  root.position.set(e.x, y, e.z);
  root.rotation.y = e.facing;
  for (const item of [pail, rag, cup, spoon, stream, bundle, note, pencil, cover]) item.visible = false;
  for (const eye of body.head.eyes) eye.visible = task !== 'sleep';
  if (body.drape) body.drape.mesh.visible = task !== 'sleep';
  for (const piece of body.headwear) piece.visible = task !== 'sleep';
  if (task === 'sleep') {
    asleepPose(j, cover, time);
    body.last.copy(root.position);
    return;
  }
  resetPose(j);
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
  const tip = task === 'drink' ? pulse(t, 0.12, 1.14, 2.08, 2.92) : 0;
  const wave = task === 'wave' && e.partner && e.focus ? pulse(t, 0.17, 0.65, 1.04, 1.57) : 0;
  const point = task === 'point' && e.partner && e.focus ? pulse(t, 0.24, 0.83, 1.12, 1.79) : 0;
  const filling = task === 'fill' ? pulse(t, 0, 1.64, 6.29, 7.97) : 0;
  const take = task === 'toast' ? smooth((t - 0.28) / 1.23) : task === 'drink' ? smooth((3.43 - t) / 0.79) : 0;
  const unload = task === 'unload' ? smooth((t - 0.21) / 1.49) : task === 'arrange' ? 1 : 0;
  const crouch = task === 'unload' ? unload * smooth((3.67 - t) / 1.45) : 0;
  const parcelY = 1.054 - unload * 0.937 + stride * Math.sin(phase * 6) * 0.012;
  const parcelZ = 0.371 + unload * 0.183;
  const leftPoint = e.focus && Math.sin(Math.atan2(e.focus.x - e.x, e.focus.z - e.z) - e.facing) > 0;
  // Leave each arm to the gait until a specific task takes that hand.
  let bend = 0, twist = 0, pitch = 0, look = 0, wl = 0, wr = 0;
  left.set(0.27, 0.9, 0.12);
  right.set(-0.27, 0.9, 0.12);
  const focus = e.focus;
  const taking = tool ? pulse(t, 0.7, 0.98, e.duration - 0.96, e.duration - 0.67) : 0;
  if (focus) {
    const yaw = Math.atan2(focus.x - e.x, focus.z - e.z) - e.facing;
    look = Math.atan2(Math.sin(yaw), Math.cos(yaw)) * (task === 'point' ? point : weight);
  }
  switch (task) {
    case 'walk':
      break;
    case 'check':
    case 'carry':
    case 'fill':
      wl = 1;
      // The tap runs over the bail. The free hand stays down beside the knee.
      left.set(0.414, 0.965 + 0.015 * Math.abs(swing), 0.14 - 0.049 * swing);
      left.lerp(wanted.set(0.263 / scale, 0.935 / scale, 0.49 / scale), filling);
      if (task === 'check') left.z += 0.094 * weight;
      bend = filling * (child ? 0.37 : 0.57);
      twist = -0.06 + 0.11 * filling;
      pitch = task === 'check' ? 0.42 * weight : 0.23 * filling;
      look = task === 'check' ? 0.58 * weight : 0.21 * filling;
      break;
    case 'water':
    case 'trim': {
      if (!tool) break;
      const cut = task === 'trim', working = pulse(t, 1, 2.1, e.duration - 2.05, e.duration - 1);
      const hand = cut ? left : right;
      root.worldToLocal(tool.getWorldPosition(hand));
      // Bring the wrist over the handle before closing the fingers.
      hand.y += (1 - taking) * 0.096;
      hand.z -= 0.056;
      if (cut) wl = weight; else wr = weight;
      bend = child ? weight * 0.34 : weight * (cut ? 0.80 : 0.634) - working * (cut ? 0.19 : 0.23);
      twist = weight * (cut ? 0.112 : -0.082) * (1 - working);
      pitch = weight * (child ? 0.16 : 0.39) - working * (child ? 0.21 : 0.12);
      look = weight * (cut ? 0.33 : -0.32) * (1 - working) + working * (cut ? 0.11 * Math.sin(t * 1.4) : 0.065);
      break;
    }
    case 'wipe':
    case 'scrub':
    case 'press':
    case 'stir': {
      wl = wr = weight;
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
      wl = wr = weight;
      const pull = (1 - Math.cos(3.4 * t)) * 0.5;
      pitch = 0.34 * weight;
      left.set(0.073, 0.53 / scale + 0.167, 0.32);
      right.set(-0.025 - 0.164 * pull, left.y + 0.026 + 0.129 * pull, 0.339 - 0.048 * pull);
      break;
    }
    case 'stretch':
      // Ease a stiff shoulder after stitching, then brace both hands on the thighs to rise.
      wl = 0;
      wr = pulse(t, 0.24, 1.18, 2.22, 3.2);
      // The seated hips are substantially below the standing frame.
      right.set(0.067, 0.59 / scale + 0.319, 0.187);
      twist = 0.17 * wr;
      pitch = 0.117 * wr;
      break;
    case 'warm': {
      wl = wr = weight;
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
      right.set(-0.324 + 0.041 * Math.sin(8 * (t - 0.62)), 1.286 + 0.015 * beat, 0.284);
      pitch = 0.08 * wave;
      break;
    case 'order':
      // Catch the keeper's eye, nod once, then reach only as the mug arrives.
      pitch = -0.05 + 0.163 * pulse(t, 0.2, 0.58, 0.69, 1.12);
      wr = smooth((t - 2.17) / 0.83);
      right.set(-0.219, BAR.top / scale + 0.07, (child ? 0.345 : 0.46) / scale);
      break;
    case 'point': {
      wl = leftPoint ? point : 0;
      wr = leftPoint ? 0 : point;
      const s = leftPoint ? 1 : -1;
      (leftPoint ? left : right).set(0.517 * s, 1.084, 0.266);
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
      wr = task === 'toast' ? 1 : smooth((4 - t) / 0.47);
      cup.visible = true;
      right.set(-0.219, BAR.top / scale + 0.07, (child ? 0.345 : 0.46) / scale);
      right.lerp(wanted.set(-0.212, 1.19, child ? 0.26 : 0.331), take);
      right.lerp(wanted.set(-0.119, 1.506, 0.219), tip);
      pitch = 0.18 * (1 - take) - 0.124 * tip;
      bend = (child ? 0.19 : 0.092) * (1 - take);
      break;
    }
    case 'deliver':
    case 'unload': {
      const release = task === 'unload' ? smooth((t - 1.78) / 0.73) : 0;
      wl = wr = 1 - release;
      bend = 0.093 * wr + 1.04 * crouch;
      pitch = 0.19 * wr + 0.18 * smooth((4.2 - t) / 1.17) * unload;
      left.set(0.231 + release * 0.095, parcelY + 0.022 + 0.086 * unload, parcelZ - 0.077);
      right.set(-left.x, left.y, left.z);
      break;
    }
    case 'arrange': // Check the delivery slip after setting down the bundle.
    case 'read':
    case 'draw': {
      const write = task === 'draw', slip = task !== 'read';
      wl = slip ? weight : 0;
      wr = write ? pulse(t, 0.22, 1.05, e.duration - 1.05, e.duration - 0.22) : 0;
      left.set(0.13, 1.106, 0.304);
      right.set(-0.069 + 0.033 * beat, 1.184, 0.349 + slow * 0.021);
      pitch = slip ? 0.34 * weight : 0.085 * slow;
      look = (slip ? 0.04 : 0.15) * Math.sin(0.85 * t) * weight;
      break;
    }
    case 'rest': {
      // Let one shoulder settle lower, with a soft bend in that arm.
      // Ease back to the travelling pose before the next chore starts.
      const side = (e.id.charCodeAt(1) % 2 ? 1 : -1);
      const settle = weight * (0.82 + 0.18 * slow);
      const easy = side > 0 ? j.elbowL : j.elbowR;
      const shoulder = side > 0 ? j.shoulderL : j.shoulderR;
      j.spine.rotation.z -= side * settle * 0.048;
      j.neck.rotation.z += side * settle * 0.028;
      shoulder.rotation.x += 0.13 * settle;
      easy.rotation.x -= (child ? 0.51 : 0.37) * settle;
      easy.rotation.z -= side * 0.17 * settle;
      twist = 0.063 * slow + 0.083 * side * settle;
      look = 0.18 * Math.sin(phase * 0.67);
      break;
    }
  }
  // A free hand can open the inn while the other keeps the bucket. Stay with
  // the latch side until it clears the step, even as it crosses the centreline.
  const d = e.door;
  if (d && !(d.left ? wl : wr)) {
    const x = (d.x - e.x) * Math.cos(e.facing) - (d.z - e.z) * Math.sin(e.facing);
    const z = (d.x - e.x) * Math.sin(e.facing) + (d.z - e.z) * Math.cos(e.facing);
    const grip = d.grip * smooth((z + 0.08) / 0.34);
    if (grip > 0) {
      (d.left ? left : right).set(x / scale, (d.y - y) / scale, z / scale);
      if (d.left) wl = grip; else wr = grip;
      look = Math.atan2(x, z) * grip;
    }
    bend = grip * 0.19 + (child ? 0 : 0.25 * d.open);
    pitch = 0.16 * d.open;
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
  if (crouch) {
    const a = crouch * 1.42, b = crouch * 1.03;
    j.body.position.y -= j.P.thighL * (1 - Math.cos(a)) + j.P.shinL * (1 - Math.cos(b));
    j.body.position.z += j.P.shinL * Math.sin(b) - j.P.thighL * Math.sin(a);
    for (const side of ['L', 'R'] as const) {
      j[`thigh${side}`].rotation.x -= a;
      j[`knee${side}`].rotation.x += a + b;
      j[`ankle${side}`].rotation.x -= b;
    }
  }
  const sitting = { w: seat, hip: 0.49 + 0.09 * scale, foot: (child ? 0.61 : 0.41) * scale, before: 0, after: 0 };
  if (seat) sitPose(j, sitting, time);
  updateJoints(root);
  body.drape?.(dt, time, speed, seat);
  reach(body, true, body.armL.lerp(left, blend), wl);
  if (task !== 'draw') reach(body, false, body.armR.lerp(right, blend), wr);
  if (seat) {
    // The folded apron rises above the trouser seam at the top of the thigh.
    const rise = body.drape && e.id !== 'fenn' ? (child ? 0.049 : 0.038) : 0.007;
    restHands(j, sitting, [0, 1], undefined, rise, [], 1, [wl, wr]);
  }
  updateJoints(root);
  poseHand(body.left, task === 'warm' || seat ? 0.17 : 0.35, 0.19, leftPoint ? point : 0);
  poseHand(body.right, task === 'warm' || wave ? 0.089 : 0.35, 0.22, leftPoint ? 0 : point);
  if (tool && taking) {
    root.worldToLocal(tool.getWorldPosition(rim));
    // A diagonal grip across the bows follows the shears as they leave
    // the block. The can has a separate bail, angled away from the spout.
    const cut = task === 'trim';
    const yaw = cut ? tool.rotation.y * 0.76 : 0;
    dir.set(cut ? -Math.cos(yaw) : 1, 0, -Math.sin(yaw)).transformDirection(tool.matrixWorld);
    const hand = cut ? body.left : body.right;
    // The palm's +Y points back to the wrist. Aim toward the elbow with a
    // small forward bias to keep the hand steady as the tool passes the chest.
    knuckles.set(0, 0, -1).transformDirection(root.matrixWorld).multiplyScalar(0.064);
    knuckles.add((cut ? j.elbowL : j.elbowR).getWorldPosition(goal)).sub(tool.getWorldPosition(wanted));
    freeHand.copy(hand.vis.quaternion);
    const radius = 0.016 / scale;
    root.localToWorld(wrist.copy(rim)).sub(fistReach(hand, dir, knuckles, radius, wanted));
    reach(body, cut, root.worldToLocal(wrist), taking);
    updateJoints(root);
    hold(hand, dir, radius, knuckles);
    hand.vis.quaternion.slerp(freeHand, 1 - taking);
  }
  if (wave) {
    // Fingers above the wrist, palm towards the other person, a little follow-through.
    const q = body.right.vis.quaternion;
    j.handR.getWorldQuaternion(shoulder).invert();
    root.getWorldQuaternion(elbow);
    q.setFromAxisAngle(dir.set(0, 0, 1), Math.PI - 0.24 + 0.13 * Math.sin(t * 9 - 0.6));
    q.premultiply(elbow).premultiply(shoulder).slerp(elbow.identity(), 1 - wave);
  }
  if (task === 'stir' || task === 'wipe' || task === 'scrub') {
    layOn(body.left, table);
    if (task !== 'stir') layOn(body.right, table);
  }
  if (task === 'wipe' || task === 'scrub' || task === 'sew') {
    rag.visible = true;
    if (task === 'sew') {
      root.worldToLocal(j.handL.getWorldPosition(rag.position));
      rag.position.z += 0.064;
      rag.rotation.x = 0.65;
    } else {
      root.worldToLocal(j.handR.getWorldPosition(rag.position));
      rag.position.set(rag.position.x, 0.835 / scale + 0.019, Math.max(0.444, rag.position.z + 0.054));
      rag.rotation.x = 0;
    }
  }
  if ((task === 'draw' || task === 'arrange') && wl > 0.03) {
    note.visible = true;
    root.worldToLocal(j.handL.getWorldPosition(note.position));
    note.position.add(wanted.set(-0.093, 0.023, 0.081));
    note.rotation.x = -0.31;
    if (wr > 0) {
      pencil.visible = true;
      pencil.rotation.x = -0.24;
      dir.set(0, 1, 0).applyQuaternion(pencil.quaternion).transformDirection(root.matrixWorld);
      rim.copy(note.position).add(wanted.set(-0.039 + 0.052 * beat, 0.092 + 0.008 * slow, 0.022 * slow - 0.02));
      // Ease once, from the free arm to a known writing grip. Repeatedly correcting
      // the partially raised wrist for a moving pencil made it jump on release.
      knuckles.set(-0.5, 0, -1).transformDirection(root.matrixWorld);
      root.localToWorld(wrist.copy(rim)).sub(fistReach(body.right, dir, knuckles, 0.005, wanted));
      reach(body, false, root.worldToLocal(wrist), wr);
      updateJoints(root);
      pencil.position.copy(grip(body, false, dir, 0.005, rim, 0, knuckles));
    }
  }
  if (task === 'deliver' || task === 'unload' || task === 'arrange') {
    bundle.visible = true;
    bundle.position.set(0, parcelY, parcelZ);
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
    rim.set(-0.219, BAR.top / scale + 0.07, bar / scale);
    // Ease the fingers off the stationary handle first. A hard change from a locked
    // grip to a half-retracted wrist used to jump the hand across the counter in one frame.
    const contact = task === 'order' ? 0 : task === 'toast' ? smooth(t / 0.27) : smooth((3.66 - t) / 0.23);
    if (!contact) {
      cup.position.copy(rim);
    } else {
      // The contact point is the near lip of the vessel, with the handle to the right of the nose.
      root.worldToLocal(body.mouth.getWorldPosition(lips));
      lips.sub(goal.set(0.108, 0.07, -0.059).applyQuaternion(cup.quaternion));
      // Clear the edge before lowering the mug. Especially important for Pip and Lark,
      // whose resting hands are well below counter height.
      rim.x += (right.x - rim.x) * take;
      rim.z += ((child ? 0.26 : 0.331) - rim.z) * take;
      const clear = smooth((take - 0.74) / 0.26);
      rim.y += (1.19 - rim.y) * clear + 0.048 * Math.sin(take * Math.PI);
      rim.lerp(lips, tip);
      dir.set(0, 1, 0).applyQuaternion(cup.quaternion).transformDirection(root.matrixWorld);
      // With the elbow folded the forearm can line up with the handle. Use the cup frame
      // to keep the wrist on the outside of the mug throughout the sip.
      knuckles.set(-0.35 - tip * 0.61, -0.52, -1 + tip * 1.27).transformDirection(root.matrixWorld);
      const grasp = grip(body, false, dir, 0.008, rim, contact, knuckles);
      cup.position.copy(take ? grasp : rim);
    }
  }
  body.last.copy(root.position);
}
