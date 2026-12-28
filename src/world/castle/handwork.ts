// Work in the actual surfaces' frames. The palm faces local -Z and the fingers
// run down -Y. The tool solver in acts.ts has the last word on occupied hands.
import { Mat4, Quat, Vec3, type Node } from '../../engine/api/index.ts';
import { layOn, poseHand, type Hand } from '../../entities/models/hands';
import { clamp, smooth, TAU } from '../../util';
import type { Body, Doing } from './folk';
import { OAT_BED, PALM_DEPTH, remaining, SCOOP } from './oats';
import { WASH } from './pailWater';
import type { Routine } from './routine';

const before = new Quat();
/** Follow the palm through a change of task. Interpolating wrist-local
 * angles alone can flip the hand as the forearm rolls under it. */
export class PalmTurn {
  private readonly last = new Quat();
  private readonly joint = new Quat();
  private readonly target = new Quat();
  private ready = false;

  follow(hand: Hand, dt: number, free: boolean): void {
    const { joint, last, target } = this;
    hand.vis.parent!.getWorldQuaternion(joint);
    target.copy(joint).multiply(hand.vis.quaternion);
    if (this.ready && dt > 0) {
      last.rotateTowards(target, dt * 11);
      hand.vis.quaternion.copy(joint.invert()).multiply(last);
      if (free) {
        easeSignal(hand);
        last.copy(joint.invert()).multiply(hand.vis.quaternion);
      }
    } else last.copy(target);
    this.ready = true;
  }
}
const frame = new Mat4(), turn = new Quat(), inverse = new Quat();
const x = new Vec3(), y = new Vec3(), z = new Vec3();
const rest = new Vec3(0.19, 1.04, 0.23);
const pad = { at: new Vec3(), normal: new Vec3() };
const along = new Vec3(), wrist = new Vec3(), handAt = new Vec3();
const scoop = new Vec3();
const ease = (t: number) => smooth(clamp(t, 0, 1));
const flat = new Set(['knead', 'roll', 'press', 'smooth', 'fold', 'wipe', 'dust', 'flour', 'warm', 'level']);
const pinch = new Set(['turnPage', 'knot', 'whistle', 'pin', 'season', 'snip', 'bridle', 'sample']);

export function palm(hand: Hand, direction: Vec3, normal: Vec3, weight: number): void {
  z.copy(normal).normalize();
  x.crossVectors(direction, z).normalize().negate();
  y.crossVectors(z, x);
  hand.vis.parent!.getWorldQuaternion(inverse).invert();
  turn.setFromRotationMatrix(frame.makeBasis(x, y, z)).premultiply(inverse);
  hand.vis.quaternion.slerp(turn, weight);
}

/** layOn resets the hand. Preserve the turned palm in the wrist while fitting the digits. */
export function restOn(hand: Hand, direction: Vec3, surface: typeof pad, weight = 1, palmNormal = surface.normal): void {
  const joint = hand.vis.parent!;
  palm(hand, direction, palmNormal, weight);
  before.copy(joint.quaternion);
  joint.quaternion.multiply(hand.vis.quaternion);
  layOn(hand, surface);
  joint.quaternion.copy(before);
  palm(hand, direction, palmNormal, weight);
}

// A signal can turn the palm around the forearm freely. Ease just the bend as the
// elbow comes under a raised hand, retaining the roll and the individual finger pose.
const straight = new Vec3(), fingers = new Vec3(), bend = new Quat(), neutral = new Quat();
function easeSignal(hand: Hand): void {
  inverse.copy(hand.vis.parent!.quaternion).invert();
  straight.set(0, -1, 0).applyQuaternion(inverse);
  fingers.set(0, -1, 0).applyQuaternion(hand.vis.quaternion);
  const angle = straight.angleTo(fingers);
  if (angle <= 0.7) return;
  const eased = 0.7 + 0.46 * Math.tanh((angle - 0.7) / 0.46);
  bend.setFromUnitVectors(fingers, straight).slerp(neutral, eased / angle);
  hand.vis.quaternion.premultiply(bend);
}

// A long pass down the blaze with a shorter return. For the buckle, rub just
// below the cheek strap. Both landmarks move as the horse yields to the hand.
export function strokeHorse(head: Node, body: Body, routine: Routine, doing: Doing): void {
  const rub = routine.action === 'bridle', p = routine.u;
  if (routine.action === 'feed') {
    // Dip below the grain, clear the near edge of the bin, then turn
    // toward Sorrel. Keep the diminishing heap on the flat of the palm.
    const dip = ease((p - 0.064) / 0.044);
    const lift = ease((p - SCOOP) / 0.064);
    const offer = ease((p - SCOOP - 0.02) / 0.106);
    const finish = ease((1 - p) / 0.19);
    head.localToWorld(pad.at.set(-0.027, -0.357, 0.466));
    const tilt = 0.51 * dip * (1 - lift);
    along.set(0, -Math.sin(tilt), Math.cos(tilt)).transformDirection(body.root.matrixWorld);
    pad.normal.set(0, -Math.cos(tilt), -Math.sin(tilt)).transformDirection(body.root.matrixWorld);
    const scale = body.root.scale.x * body.hands.L.vis.scale.x;
    scoop.copy(OAT_BED);
    scoop.y += 0.142 * (1 - dip) + 0.124 * lift - 0.027;
    wrist.copy(scoop).lerp(pad.at, offer).addScaledVector(along, -0.09 * scale);
    wrist.addScaledVector(pad.normal, scale * (PALM_DEPTH + 0.025 * offer * remaining(p)));
    doing.left = body.root.worldToLocal(wrist).lerp(rest, 1 - finish);
    wrist.lerp(handAt.set(0.3, 1.04, 0.153), 1 - ease((p - 0.031) / 0.057));
    doing.right = handAt.set(-0.316, 0.912, 0.105);
    doing.lean = (0.37 - 0.05 * offer) * finish;
    doing.turn = -0.13 * offer * finish;
    doing.look = scoop.lerp(pad.at, offer);
    return;
  }
  const wave = 0.5 - 0.5 * Math.cos(TAU * p * (rub ? 3 : 2));
  const path = routine.reach < 0 ? 1 - wave : wave;
  const s = rub ? 0.238 + 0.068 * path : 0.17 + 0.127 * path;
  head.updateWorldMatrix(true, false);
  // Follow the doubled leather down from the temple, then the curve of the blaze on the bare hand pass.
  if (rub) pad.at.set(0.116 - 0.009 * path, -0.145 - 0.034 * path, s);
  else pad.at.set(0.016 + 0.009 * Math.sin(TAU * p), -0.004 - 0.85 * (s - 0.24), s);
  head.localToWorld(pad.at);
  pad.normal.set(rub ? 1 : 0.23, rub ? 0.04 : 1, rub ? 0.15 : 0.85).transformDirection(head.matrixWorld);
  along.set(rub ? 0.13 : 0, rub ? 0.5 : 0.85, -1).transformDirection(head.matrixWorld);
  wrist.copy(pad.at).addScaledVector(pad.normal, 0.028).addScaledVector(along, -0.096);
  body.root.worldToLocal(wrist);
  const approach = clamp(Math.min(p, 1 - p) * routine.duration / 0.62, 0, 1);
  const reach = approach * approach * (3 - 2 * approach);
  doing.right = wrist.lerp(handAt.set(-0.269, 1.058, 0.282), 1 - reach);
  doing.left?.lerp(rest, 1 - reach);
  doing.lean = (0.22 + 0.1 * (1 - path)) * reach;
  doing.turn = (0.12 + 0.08 * path) * reach;
  doing.look = pad.at;
}

export function handwork(body: Body, routine: Routine, doing: Doing, horse?: Node): void {
  const { action, u, reach } = routine;
  if (action === 'roll') return;
  // The sentry's free hand makes the entire signal. Pose it once so the
  // spear solver cannot erase a cupped ear, raised palm or pointed finger.
  if (routine.id === 'guard' && doing.right && !action) {
    const hand = body.hands.L, sign = routine.sign;
    if (!sign) {
      // A resting glove hangs edge-on beside the skirt with the fingers loosely curled.
      poseHand(hand, 0.48, 0.1);
      hand.vis.rotation.y = Math.PI / 2;
      return;
    }
    body.j.handL.rotation.x += routine.palm * (1 - routine.brow);
    const weight = Math.min(1, 2.4 * Math.sin(Math.PI * u));
    // The patrol starts and ends with a hanging glove. Restore that roll
    // through the signal's edges before the arm returns to the walk.
    const rest = 1 - weight * weight * (3 - 2 * weight);
    poseHand(hand, routine.curl + (0.48 - routine.curl) * rest, 0.21 - 0.11 * rest, sign === 'point' ? 1 - rest : 0);
    if (routine.brow) {
      workDir.set(-0.88, 0.2, 0.36);
      workNormal.set(-0.12, 0.92, sign === 'salute' ? 0.5 : -0.05);
    } else if (sign === 'listen') {
      workDir.set(-0.08, 0.98, 0.17);
      workNormal.set(0.99, -0.04, -0.12);
    } else if (sign === 'wave' || sign === 'halt') {
      workDir.set(0.09, 1, 0.14);
      workNormal.set(0, 0, -1);
    } else if (sign === 'beckon') {
      // A high beckon curls back toward the face. At waist height the open palm faces up.
      const lift = clamp(((doing.left?.y ?? 1.1) - 1.15) * 2.4, 0, 1);
      workDir.set(0, 0.15 + lift, 1 - 0.72 * lift);
      workNormal.set(0, -workDir.z, workDir.y);
    } else if (sign === 'point') {
      workDir.set(doing.left?.x ?? 0, 0.03, 0.52);
      workNormal.set(0, 1, 0);
    } else {
      hand.vis.rotation.y = Math.PI / 2 * rest;
      return;
    }
    palm(hand, workDir.transformDirection(body.root.matrixWorld),
      workNormal.transformDirection(body.root.matrixWorld), routine.brow || weight);
    easeSignal(hand);
    if (rest) hand.vis.rotateY(Math.PI / 2 * rest);
    return;
  }
  const beat = Math.sin(Math.PI * u);
  const weight = clamp(beat * 4, 0, 1);
  for (let k = 0; k < 2; k++) {
    const left = k === 0, hand = left ? body.hands.L : body.hands.R;
    if (left === (reach >= 0) && routine.greeting !== undefined) {
      // Open toward the guard across the bridge only once the elbow
      // comes under the hand. The fingers lead the last little arc.
      const lift = routine.greeting;
      const open = ease((lift - 0.06) / 0.71);
      poseHand(hand, 0.29 - 0.19 * open, 0.115 + 0.115 * open);
      workDir.set(0.145 * Math.sin(TAU * u * 1.5), 1, 0.14);
      if (routine.id === 'page') workNormal.set(0.68, 0, -0.74);
      else workNormal.set(left ? -0.32 : 0.32, 0, -0.95);
      palm(hand, workDir.transformDirection(body.root.matrixWorld),
        workNormal.transformDirection(body.root.matrixWorld), ease((lift - 0.15) / 0.78));
      easeSignal(hand);
      continue;
    }
    const active = left ? doing.left : doing.right;
    if (!left && routine.pointing !== undefined) {
      const lift = ease(routine.pointing / 0.68);
      poseHand(hand, 0.29 + 0.48 * lift, 0.1);
      for (const joint of hand.f[0].j) joint.rotation.x *= 1 - lift;
      // Aim from the actual wrist, after the lean and elbow solve.
      hand.vis.parent!.getWorldPosition(handAt);
      workDir.set(WASH.x, body.root.position.y + WASH.top, WASH.z).sub(handAt).normalize();
      workNormal.set(0, 1, 0).projectOnPlane(workDir).normalize();
      palm(hand, workDir, workNormal, lift);
      easeSignal(hand);
      continue;
    }
    const main = left === (reach >= 0);
    const point = (action === 'point' && main) || (action === 'trace' && left);
    const fine = action && pinch.has(action) && (action === 'pin' || action === 'knot'
      || (action === 'turnPage' || action === 'season' ? left : !left));
    const press = action && (flat.has(action) || (left && (action === 'write' || action === 'read')));
    const open = press || (main && (action === 'halt' || action === 'wave' || action === 'feed' || action === 'salute'));
    const curl = action === 'stamp' || action === 'polish' ? 0.73 : open ? 0.105 : fine ? 0.46 : 0.29;
    poseHand(hand, curl + 0.045 * Math.sin(TAU * u + k), open ? 0.23 : 0.115);
    const brow = main ? routine.brow : 0, cup = left ? 0 : routine.cup;
    if (active && !left && routine.id === 'cook' && action === 'call') {
      // +Z is the back of the hand. Turn the palm in to project the call
      // and let the fingers follow the forearm while it is still rising.
      poseHand(hand, 0.22, 0.035);
      workDir.set(-0.33, 0.36, 0.93).transformDirection(body.root.matrixWorld);
      workNormal.set(-0.94, 0.02, -0.34).transformDirection(body.root.matrixWorld);
      palm(hand, workDir, workNormal, cup);
      continue;
    }
    if (active && brow + cup > 0) {
      const side = left ? -1 : 1;
      if (action === 'shade') {
        poseHand(hand, 0.095, 0.05);
        workDir.set(side, 0.03, 0.15).transformDirection(body.j.head.matrixWorld);
        workNormal.set(0, 1, 0).transformDirection(body.j.head.matrixWorld);
        palm(hand, workDir, workNormal, brow);
        easeSignal(hand);
        continue;
      } else if (cup) {
        poseHand(hand, 0.24, 0.03);
        workDir.set(0.16, 0.66, 0.72);
        workNormal.set(0.93, -0.06, -0.24);
      } else {
        workDir.set(side * 0.88, 0.2, 0.36);
        workNormal.set(side * 0.12, -0.92, action === 'salute' ? 0.5 : -0.05);
      }
      palm(hand, workDir.transformDirection(body.root.matrixWorld), workNormal.transformDirection(body.root.matrixWorld), brow + cup);
      continue;
    }
    if (active && left && routine.id === 'gateSergeant' && action) {
      // (on his hip over the keys, the fingers forward along his belt)
      poseHand(hand, 0.42, 0.12);
      workDir.set(-0.34, -0.42, 0.84);
      workNormal.set(-0.9, -0.1, -0.36);
      palm(hand, workDir.transformDirection(body.root.matrixWorld), workNormal.transformDirection(body.root.matrixWorld), 0.9 * weight);
      continue;
    }
    if (!action || !active) continue;
    if (horse && left && action === 'feed') {
      // Open palm upward as the oats approach the muzzle, unwind on the way down.
      const cup = ease((u - 0.046) / 0.06) * (1 - ease((u - SCOOP) / 0.098));
      poseHand(hand, 0.12 + cup * 0.56, 0.16);
      palm(hand, along, pad.normal, ease(u / 0.08) * ease((1 - u) / 0.16));
      continue;
    }
    if (horse && !left && action !== 'feed') {
      // Lay each digit against the local tangent instead of closing a fist in midair.
      const distance = body.j.handR.getWorldPosition(handAt).distanceTo(wristWorld.copy(wrist).applyMatrix4(body.root.matrixWorld));
      const contact = clamp(1 - distance * 6, 0, 1) * clamp(Math.min(u, 1 - u) * routine.duration / 0.62, 0, 1);
      if (contact > 0.72) restOn(hand, along, pad, contact);
      else palm(hand, along, pad.normal, contact);
      continue;
    }
    if (action === 'beckon' && main) poseHand(hand, 0.12 + 0.68 * Math.sin(TAU * u) ** 2, 0.17);
    if (point || fine) {
      const index = hand.f[0].j;
      index[0].rotation.x = point ? 0.035 : 0.42 + beat * 0.22;
      index[1].rotation.x = point ? 0.04 : 0.82;
      index[2].rotation.x = point ? 0.03 : 0.49;
      if (fine) hand.thumb.j[1].rotation.x += 0.26 * beat;
      if (point) for (let finger = 1; finger < hand.f.length; finger++) {
        const joints = hand.f[finger].j;
        joints[0].rotation.x = 0.8;
        joints[1].rotation.x = 1.2;
        joints[2].rotation.x = 0.7;
      }
    }
    if (press || point || (open && main) || (action === 'turnPage' && left) || (action === 'beckon' && main)
      || (action === 'shade' && main) || (action === 'listen' && main) || (action === 'call' && !left)) {
      const wave = action === 'wave' || action === 'halt';
      const down = action === 'trace' || action === 'write' || action === 'read';
      const d = workDir.set(left ? -0.09 : 0.09, wave ? 1 : down ? -0.92 : -0.47, wave ? 0.13 : 1);
      const n = workNormal.set(0, action === 'feed' ? -1 : wave ? 0 : 1, wave ? -1 : 0.25);
      if (action === 'beckon') n.set(0, -1, 0.18);
      if (action === 'listen' || action === 'call') { d.set(0, 0.9, 0.25); n.set(left ? 1 : -1, 0, -0.1); }
      if (action === 'shade' || action === 'salute') { d.set(left ? -1 : 1, 0.05, 0.09); n.set(0, 1, -0.26); }
      if (routine.id === 'page' && action === 'salute') { d.set(1, 0.41, 0); n.set(0, -doing.lean, 1); }
      if (routine.id === 'page' && action === 'point') { d.set(-0.23, 0.04, 1); n.set(0, 1, -0.04); }
      const turn = action === 'listen' ? weight * clamp(beat * 1.5, 0, 1) : weight;
      palm(hand, d.transformDirection(body.root.matrixWorld), n.transformDirection(body.root.matrixWorld), turn);
      if (wave || point || action === 'listen' || action === 'beckon' || action === 'salute') easeSignal(hand);
    }
  }
}
const workDir = new Vec3(), workNormal = new Vec3(), wristWorld = new Vec3();
