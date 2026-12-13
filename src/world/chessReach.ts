// A move starts with the near hand closing on the piece. Its actual node, including the knight's
// arc and the last frame of a promotion, remains the target until it lands.
import { Node, Quat, Vec3 } from '../engine/api/index.ts';
import { reachArm } from '../entities/models/rig';
import { poseHand, type Digit, type Hand } from '../entities/models/hands';
import type { Kind } from '../chess/rules';
import type { SeatSpot } from './seats';

const high: Record<Kind, number> = { p: 0.029, n: 0.04, b: 0.048, r: 0.036, q: 0.056, k: 0.061 };
const ease = (x: number) => x * x * (3 - 2 * x);
const down = new Vec3(0, -1, 0), up = new Vec3(0, 1, 0);
const tip = (d: Digit) => d.j[2].localToWorld(down.clone().multiplyScalar(d.len[2] - d.r * 0.45));

// Curl the pads around opposite sides of the finial, preserving each joint's existing roll.
function closeOn(d: Digit, target: Vec3, weight: number) {
  for (let pass = 0; pass < 4; pass++) for (let i = 2; i >= 0; i--) {
    const joint = d.j[i];
    const a = joint.worldToLocal(tip(d)).normalize(), b = joint.worldToLocal(target.clone()).normalize();
    joint.quaternion.multiply(new Quat().slerp(new Quat().setFromUnitVectors(a, b), weight));
  }
}

export function chessReach(spot: SeatSpot, hands: readonly Hand[], board: Vec3) {
  const forward = new Vec3(Math.sin(spot.yaw), 0, Math.cos(spot.yaw));
  const left = new Vec3(forward.z, 0, -forward.x);
  const seat = new Vec3(spot.x, 0, spot.z);
  let piece: Node | null = null, hand = hands[0], time = 0, releasing = false, moving = false;
  let distance = Infinity;
  const at = new Vec3();
  // Keep the free hand at the rim while the other reaches. Its fingers point in along the edge,
  // clear of the corner pieces, the candle and the captured men.
  const rests = hands.map(h => ({
    h, at: board.clone().addScaledVector(forward, -0.375).addScaledVector(left, h.s * 0.19).addScaledVector(up, 0.04),
    turn: new Quat().setFromAxisAngle(up, spot.yaw - h.s * 0.76)
      .multiply(new Quat().setFromAxisAngle(new Vec3(1, 0, 0), -1.49)),
  }));
  function brace(weight: number) {
    for (const rest of rests) {
      const h = rest.h, wrist = h.vis.parent!, elbow = wrist.parent!, shoulder = elbow.parent!, chest = shoulder.parent!;
      const target = rest.at.clone();
      const from = shoulder.quaternion.clone(), bend = elbow.quaternion.clone();
      reachArm(shoulder, elbow, elbow.position.length(), wrist.position.length(), chest.worldToLocal(target),
        new Vec3(h.s * 0.55, -1, -0.6));
      shoulder.quaternion.copy(from.slerp(shoulder.quaternion, weight));
      elbow.quaternion.copy(bend.slerp(elbow.quaternion, weight));
      wrist.quaternion.slerp(elbow.getWorldQuaternion(new Quat()).invert().multiply(rest.turn), weight);
      poseHand(h, 0.15, 0.18);
    }
  }
  function take(n: Node) {
    if (!piece) {
      piece = n;
      time = 0;
      releasing = moving = false;
      hand = hands[n.getWorldPosition(at).sub(seat).dot(left) >= 0 ? 0 : 1];
    }
    return n === piece && !releasing && time >= 1;
  }
  function update(dt: number) {
    if (!piece) return;
    if (piece.userData.moving) moving = true;
    else if (moving) releasing = true;
    time = Math.max(0, Math.min(1, time + dt * (releasing ? -1.45 : 1.25)));
    if (!time) { piece = null; return; }
    const k = ease(time), close = ease(Math.max(0, (time - 0.76) / 0.24));
    const wrist = hand.vis.parent!, elbow = wrist.parent!, shoulder = elbow.parent!, chest = shoulder.parent!;
    const spine = chest.parent!;
    if (!releasing) {
      piece.getWorldPosition(at);
      at.y += high[piece.userData.piece.k as Kind];
    }
    const far = at.clone().sub(seat).dot(forward);
    const lean = Math.max(0.05, Math.min(0.74, (far - 0.42) * 1.65));
    spine.rotation.x += lean * k;
    chest.rotation.y -= hand.s * k * 0.36;
    brace(k);
    const pitch = new Quat().setFromAxisAngle(new Vec3(1, 0, 0), -1.23);
    const turn = new Quat().setFromAxisAngle(up, spot.yaw).multiply(pitch);
    const grip = new Vec3(-hand.s * 0.028, -0.103, -0.073).multiplyScalar(hand.vis.scale.x).applyQuaternion(turn);
    const start = wrist.getWorldPosition(new Vec3());
    const point = start.lerp(at.clone().sub(grip), k);
    point.y += 0.145 * Math.sin(Math.PI * k);
    const upper = elbow.position.length(), fore = wrist.position.length();
    const local = chest.worldToLocal(point);
    // Let the shoulder follow the reach over the far ranks.
    const delta = local.clone().sub(shoulder.position);
    const short = Math.max(0, delta.length() - upper - fore + 0.002);
    shoulder.position.addScaledVector(delta.normalize(), Math.min(0.075, short) * k);
    reachArm(shoulder, elbow, upper, fore, local, new Vec3(hand.s * 0.7, -1, -0.35));
    wrist.quaternion.slerp(elbow.getWorldQuaternion(new Quat()).invert().multiply(turn), k);
    poseHand(hand, 0.24 + close * 0.64, 0.18 - close * 0.13);
    if (close > 0) {
      const gap = 0.014 + (1 - close) * 0.026;
      closeOn(hand.f[0], at.clone().addScaledVector(forward, gap), close);
      closeOn(hand.thumb, at.clone().addScaledVector(forward, -gap), close);
      distance = Math.max(tip(hand.f[0]).distanceTo(at), tip(hand.thumb).distanceTo(at));
    }
  }
  return { take, brace, update, get holding() { return !!piece && time === 1; }, get distance() { return distance; } };
}
