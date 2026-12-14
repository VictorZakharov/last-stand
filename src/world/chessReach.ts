// A move starts with the near hand closing on the piece. Its actual node, including the knight's
// arc and the last frame of a promotion, remains the target until it lands.
import { Node, Quat, Vec3 } from '../engine/api/index.ts';
import { reachArm } from '../entities/models/rig';
import { clampWrist } from '../entities/models/anatomy';
import { poseHand, type Digit, type Hand } from '../entities/models/hands';
import type { Kind } from '../chess/rules';
import type { SeatSpot } from './seats';
import { BOARD } from './chessTable';

const high: Record<Kind, number> = { p: 0.036, n: 0.049, b: 0.058, r: 0.044, q: 0.068, k: 0.074 };
const ease = (x: number) => x * x * (3 - 2 * x);
const down = new Vec3(0, -1, 0), up = new Vec3(0, 1, 0);
const tip = (d: Digit) => d.j[2].localToWorld(down.clone().multiplyScalar(d.len[2] - d.r * 0.45));

// Limit the bend first, then keep forearm roll within the hand's natural range.
function relaxed(elbow: Node, world: Quat, limit: number, hand: Hand) {
  const turn = elbow.getWorldQuaternion(new Quat()).invert().multiply(world);
  const direction = down.clone().applyQuaternion(turn);
  const angle = down.angleTo(direction);
  if (angle > limit) turn.premultiply(new Quat().slerp(new Quat().setFromUnitVectors(direction, down), 1 - limit / angle));
  clampWrist(turn, hand.s > 0, turn);
  return turn;
}

// Curl the pads around opposite sides of the finial, preserving each joint's existing roll.
function closeOn(d: Digit, target: Vec3, weight: number) {
  for (let pass = 0; pass < 4; pass++) for (let i = 2; i >= 0; i--) {
    const joint = d.j[i];
    const a = joint.worldToLocal(tip(d)).normalize(), b = joint.worldToLocal(target.clone()).normalize();
    joint.quaternion.multiply(new Quat().slerp(new Quat().setFromUnitVectors(a, b), weight));
  }
}

export function chessReach(spot: SeatSpot, hands: readonly Hand[], board: Vec3, consider = false) {
  const forward = new Vec3(Math.sin(spot.yaw), 0, Math.cos(spot.yaw));
  const left = new Vec3(forward.z, 0, -forward.x);
  const seat = new Vec3(spot.x, 0, spot.z);
  let piece: Node | null = null, hand = hands[0], time = 0, releasing = false;
  let distance = Infinity, bend = 0, study = 0, worry = 0, clock = 0, pause = 0;
  const chestJoint = hands[0].vis.parent!.parent!.parent!.parent!;
  const at = new Vec3();
  // Keep the free hand at the rim while the other reaches. Its fingers point in along the edge,
  // clear of the corner pieces, the candle and the captured men.
  const rests = hands.map(h => ({
    h, at: board.clone().addScaledVector(forward, -0.375).addScaledVector(left, h.s * 0.19).addScaledVector(up, 0.04),
    pads: [...h.f, h.thumb],
    pole: new Vec3(h.s * 0.55, -1, -0.6),
    turn: new Quat().setFromAxisAngle(up, spot.yaw - h.s * 0.76)
      .multiply(new Quat().setFromAxisAngle(new Vec3(1, 0, 0), -1.49)),
  }));
  const top = board.y - BOARD.thick;
  const point = new Vec3(), target = new Vec3();
  function brace(weight: number) {
    for (const rest of rests) {
      const h = rest.h, wrist = h.vis.parent!, elbow = wrist.parent!, shoulder = elbow.parent!, chest = shoulder.parent!;
      const curl = h === hands[0] ? worry * 0.12 + study * (0.05 + Math.sin(clock * 6) * 0.035) : 0;
      poseHand(h, 0.15 + curl, 0.18);
      let rise = 0;
      // A level wrist alone doesn't keep the pads on the surface when the chest
      // turns. Fit the elbow to the lowest finger after the final torso pose.
      for (let pass = 0; pass < 3; pass++) {
        const from = weight < 1 && shoulder.quaternion.clone(), bend = weight < 1 && elbow.quaternion.clone();
        target.copy(rest.at).y += rise;
        reachArm(shoulder, elbow, elbow.position.length(), wrist.position.length(), chest.worldToLocal(target), rest.pole);
        if (from && bend) {
          shoulder.quaternion.copy(from.slerp(shoulder.quaternion, weight));
          elbow.quaternion.copy(bend.slerp(elbow.quaternion, weight));
        }
        wrist.quaternion.slerp(relaxed(elbow, rest.turn, 0.31, h), weight);
        if (weight < 1 || pass === 2) break;
        h.vis.updateWorldMatrix(true, true);
        let low = Infinity;
        for (const d of rest.pads) {
          point.set(0, -d.len[2] + d.r * 0.45, 0).applyMatrix4(d.j[2].matrixWorld);
          low = Math.min(low, point.y - d.r * h.vis.scale.x);
        }
        const lift = top + 0.003 - low;
        if (lift < 0.001) break;
        rise += lift;
      }
    }
  }
  function take(n: Node) {
    if (!piece) {
      piece = n;
      time = 0;
      pause = consider ? 0.9 : 0;
      releasing = false;
      hand = hands[n.getWorldPosition(at).sub(seat).dot(left) >= 0 ? 0 : 1];
    }
    return n === piece && !releasing && time >= 1 && pause <= 0;
  }
  function update(dt: number, thinking = false, worried = false) {
    clock += dt;
    if (time === 1 && pause > 0) pause -= dt;
    const follow = 1 - Math.exp(-dt * 4);
    study += ((thinking && !piece ? 1 : 0) - study) * follow;
    worry += ((worried && !piece ? 1 : 0) - worry) * follow;
    if (study + worry > 0.001) {
      // Scan the files, leaning closer to think. Sit back and shift uneasily in trouble.
      chestJoint.rotation.y += 0.13 * Math.sin(clock * 2.4) * study;
      chestJoint.rotation.x += 0.15 * study - 0.17 * worry;
      chestJoint.rotation.z += 0.08 * Math.sin(clock * 3.1) * worry;
    }
    if (!piece) { brace(1); return; }
    if (!piece.userData.moving && !releasing) {
      // Sample the landing too, even when a slow frame spanned the last part of
      // the descent. Keep it fixed until the fingers are clear.
      piece.getWorldPosition(at);
      at.y += high[piece.userData.piece.k as Kind];
      releasing = true;
    }
    time = Math.max(0, Math.min(1, time + dt * (releasing ? -1.3 : 1.5)));
    if (!time) { piece = null; brace(1); return; }
    // Hold the wrist still while the finger pads let go. Ease the entire arm
    // (including the elbow's pole and palm roll) back into the exact resting pose.
    const k = ease(Math.min(1, time / 0.8)), close = ease(Math.max(0, (time - 0.8) / 0.2));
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
    brace(1);
    const pitch = new Quat().setFromAxisAngle(new Vec3(1, 0, 0), -1.38);
    const across = at.clone().sub(seat).dot(left) - hand.s * 0.24;
    const turn = new Quat().setFromAxisAngle(up, spot.yaw + Math.atan2(across, far - 0.21)).multiply(pitch);
    const grip = new Vec3(-hand.s * 0.028, -0.097, -0.072).multiplyScalar(hand.vis.scale.x);
    const start = wrist.getWorldPosition(new Vec3());
    const upper = elbow.position.length(), fore = wrist.position.length();
    const home = rests[hand === hands[0] ? 0 : 1];
    const pole = home.pole.clone().lerp(new Vec3(hand.s * 0.82, -0.65, -0.5), k);
    const rest = shoulder.position.clone(), aim = turn.clone(), palm = home.turn.clone().slerp(turn, k);
    // Re-solve the elbow for the grip a relaxed wrist can actually reach.
    for (let pass = 0; pass < 4; pass++) {
      const point = start.clone().lerp(at.clone().sub(grip.clone().applyQuaternion(aim)), k);
      point.y += 0.125 * Math.sin(Math.PI * k);
      const local = chest.worldToLocal(point), delta = local.clone().sub(rest);
      const short = Math.max(0, delta.length() - upper - fore + 0.002);
      shoulder.position.copy(rest).addScaledVector(delta.normalize(), Math.min(0.075, short) * k);
      reachArm(shoulder, elbow, upper, fore, local, pole);
      wrist.quaternion.copy(relaxed(elbow, palm, 0.31 + k * 0.01, hand));
      wrist.getWorldQuaternion(aim);
    }
    bend = down.angleTo(down.clone().applyQuaternion(wrist.quaternion));
    poseHand(hand, 0.15 + k * 0.12 + close * 0.42, 0.18 - close * 0.13);
    if (close > 0) {
      const gap = 0.014 + (1 - close) * 0.026;
      closeOn(hand.f[0], at.clone().addScaledVector(forward, gap), close);
      closeOn(hand.thumb, at.clone().addScaledVector(forward, -gap), close);
      distance = Math.max(tip(hand.f[0]).distanceTo(at), tip(hand.thumb).distanceTo(at));
    }
  }
  return { take, brace, update, get busy() { return !!piece; }, get holding() { return !!piece && time === 1; },
    get movingHand() { return hand; }, get resting() { return hand === hands[0] ? hands[1] : hands[0]; },
    get distance() { return distance; }, get bend() { return bend; } };
}
