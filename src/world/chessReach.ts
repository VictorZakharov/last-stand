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

// On the Warrior's larger thumb, aiming each joint independently twists the
// fingertip sideways and folds the skin. Share the curl between two hinges
// and steer the whole digit from its base, keeping the nail on the outside.
function pinch(d: Digit, target: Vec3, weight: number, thumb: boolean) {
  const [base, middle, end] = d.j;
  const local = base.worldToLocal(target);
  const reach = local.lengthSq();
  const [a, b, last] = d.len, c = last - d.r * 0.45;
  const ratio = thumb ? 0.5 : 0.68;
  let lo = 0, hi = thumb ? 1.04 : 1.65;
  // The pad gets closer to the knuckle as both joints flex.
  for (let i = 0; i < 9; i++) {
    const bend = (lo + hi) / 2;
    const y = a + b * Math.cos(bend) + c * Math.cos(bend * (1 + ratio));
    const z = b * Math.sin(bend) + c * Math.sin(bend * (1 + ratio));
    if (y * y + z * z > reach) lo = bend;
    else hi = bend;
  }
  middle.rotation.x += (hi - middle.rotation.x) * weight;
  end.rotation.x += (hi * ratio - end.rotation.x) * weight;
  const axis = base.worldToLocal(tip(d)).normalize();
  base.quaternion.multiply(new Quat().slerp(new Quat().setFromUnitVectors(axis, local.normalize()), weight));
}

export function chessReach(spot: SeatSpot, hands: readonly Hand[], board: Vec3, npc = false) {
  const forward = new Vec3(Math.sin(spot.yaw), 0, Math.cos(spot.yaw));
  const left = new Vec3(forward.z, 0, -forward.x);
  const seat = new Vec3(spot.x, 0, spot.z);
  let piece: Node | null = null, hand = hands[0], time = 0, releasing = false;
  let distance = Infinity, bend = 0, study = 0, worry = 0, clock = 0;
  const chestJoint = hands[0].vis.parent!.parent!.parent!.parent!;
  const at = new Vec3();
  // Keep the free hand at the rim while the other reaches. Its fingers point in along the edge,
  // clear of the corner pieces, the candle and the captured men.
  const edge = BOARD.sq * 4 + BOARD.frame;
  const setback = npc ? edge + 0.19 : hands[0].build.fist ? 0.35 : 0.375;
  const rests = hands.map(h => ({
    h, at: board.clone().addScaledVector(forward, -setback).addScaledVector(left, h.s * 0.19).addScaledVector(up, 0.04),
    pads: [...h.f, h.thumb],
    pole: new Vec3(h.s * 0.55, -1, -0.6),
    turn: new Quat().setFromAxisAngle(up, spot.yaw - h.s * (npc ? 0.9 : 0.76))
      .multiply(new Quat().setFromAxisAngle(new Vec3(1, 0, 0), -1.49)),
  }));
  const top = board.y - BOARD.thick;
  const point = new Vec3(), target = new Vec3();
  function brace(weight: number) {
    for (const rest of rests) {
      const h = rest.h, wrist = h.vis.parent!, elbow = wrist.parent!, shoulder = elbow.parent!, chest = shoulder.parent!;
      const curl = h === hands[0] ? worry * 0.12 + study * (0.05 + Math.sin(clock * 6) * 0.035) : 0;
      poseHand(h, 0.15 + curl, 0.18);
      // Bring the hand up on the near side of the rim before reaching in.
      const arc = weight < 1 ? Math.sin(Math.PI * weight) : 0;
      let rise = arc * 0.14, back = arc * 0.11;
      // A level wrist alone doesn't keep the pads on the surface when the chest
      // turns. Fit the elbow to the lowest finger after the final torso pose.
      for (let pass = 0; pass < 3; pass++) {
        const from = weight < 1 && shoulder.quaternion.clone(), bend = weight < 1 && elbow.quaternion.clone();
        target.copy(rest.at).addScaledVector(forward, -back).y += rise;
        reachArm(shoulder, elbow, elbow.position.length(), wrist.position.length(), chest.worldToLocal(target), rest.pole);
        if (from && bend) {
          shoulder.quaternion.copy(from.slerp(shoulder.quaternion, weight));
          elbow.quaternion.copy(bend.slerp(elbow.quaternion, weight));
        }
        wrist.quaternion.slerp(relaxed(elbow, rest.turn, 0.31, h), weight);
        if (weight < 1 || pass === 2) break;
        h.vis.updateWorldMatrix(true, true);
        let low = Infinity, over = 0;
        for (const d of rest.pads) {
          point.set(0, -d.len[2] + d.r * 0.45, 0).applyMatrix4(d.j[2].matrixWorld);
          const radius = d.r * h.vis.scale.x;
          low = Math.min(low, point.y - radius);
          // A far reach can twist the free hand toward the back rank.
          if (npc) over = Math.max(over, point.sub(board).dot(forward) + radius + edge + 0.016);
        }
        const lift = top + 0.003 - low;
        if (lift < 0.001 && over < 0.001) break;
        rise += Math.max(0, lift);
        back += over;
      }
    }
  }
  let dragging = false;
  let clearing: { piece: Node; at: Vec3; time: number } | null = null;
  function take(n: Node, held = false) {
    if (!piece) {
      piece = n;
      time = 0;
      releasing = false;
      dragging = held;
      hand = hands[n.getWorldPosition(at).sub(seat).dot(left) >= 0 ? 0 : 1];
    }
    // Only a dragged capture needs two hands. Keep the first grip closed
    // while the opposite hand removes the victim and withdraws.
    if (dragging && piece !== n && piece.userData.moving) {
      clearing ??= { piece: n, at: new Vec3(), time: 0 };
      return clearing.piece === n && clearing.time === 1;
    }
    if (clearing && !clearing.piece.userData.moving) return false;
    // Thinking happens before the reach. Lift on the first step with a closed grip.
    return n === piece && !releasing && time >= 1;
  }
  function update(dt: number, thinking = false, worried = false, seatWeight = 0) {
    clock += dt;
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
    const speed = dragging ? (releasing ? -2.5 : 3.5) : (releasing ? -1.3 : 1.5);
    time = Math.max(0, Math.min(1, time + dt * speed));
    if (!time) { piece = null; clearing = null; brace(1); return; }
    // Hold the wrist still while the finger pads let go. Ease the entire arm
    // (including the elbow's pole and palm roll) back into the exact resting pose.
    const k = ease(Math.min(1, time / 0.8));
    if (!releasing) {
      piece.getWorldPosition(at);
      at.y += high[piece.userData.piece.k as Kind];
    }
    if (clearing) {
      const c = clearing;
      if (c.piece.userData.moving) {
        c.piece.getWorldPosition(c.at);
        c.at.y += high[c.piece.userData.piece.k as Kind];
      }
      c.time = Math.max(0, Math.min(1, c.time + dt * (c.piece.userData.moving ? 2.6 : -2.8)));
      if (!c.time) clearing = null;
    }
    const lean = (p: Vec3) => Math.max(0.05, Math.min(0.74, (p.clone().sub(seat).dot(forward) - 0.42) * 1.65));
    const other = clearing ? ease(Math.min(1, clearing.time / 0.8)) : 0;
    // In Seat the torso is hidden. Keep the shoulders back under the camera and
    // let the elbows open to reach the pawn instead of rolling the sleeve ends into view.
    const torsoWeight = 1 - 0.8 * seatWeight;
    const pitch = Math.max(lean(at) * k, clearing ? lean(clearing.at) * other : 0);
    chestJoint.parent!.rotation.x += pitch * torsoWeight;
    chestJoint.rotation.y -= hand.s * (k - 2 * other) * 0.36 * torsoWeight;
    brace(1);
    if (clearing) gripAt(hand === hands[0] ? hands[1] : hands[0], clearing.at, clearing.time, other, seatWeight);
    gripAt(hand, at, time, k, seatWeight);
  }
  function gripAt(hand: Hand, at: Vec3, time: number, k: number, seatWeight: number) {
    const close = ease(Math.max(0, (time - 0.8) / 0.2));
    const wrist = hand.vis.parent!, elbow = wrist.parent!, shoulder = elbow.parent!, chest = shoulder.parent!;
    const far = at.clone().sub(seat).dot(forward);
    const pitch = new Quat().setFromAxisAngle(new Vec3(1, 0, 0), -1.38);
    const across = at.clone().sub(seat).dot(left) - hand.s * 0.24;
    const turn = new Quat().setFromAxisAngle(up, spot.yaw + Math.atan2(across, far - 0.21)).multiply(pitch);
    const heavy = hand.build.fist;
    const grip = heavy ? new Vec3(-hand.s * 0.032, -0.105, -0.076) : new Vec3(-hand.s * 0.028, -0.097, -0.072);
    grip.multiplyScalar(hand.vis.scale.x);
    const start = wrist.getWorldPosition(new Vec3());
    const upper = elbow.position.length(), fore = wrist.position.length();
    const home = rests[hand === hands[0] ? 0 : 1];
    const pole = home.pole.clone().lerp(new Vec3(hand.s * 0.82, -0.65, -0.5), k);
    const rest = shoulder.position.clone(), aim = turn.clone(), palm = home.turn.clone().slerp(turn, k);
    // Allow extra shoulder travel only when the seat pose would leave the fingers short.
    const travel = 0.075 + 0.065 * seatWeight;
    // Re-solve the elbow for the grip a relaxed wrist can actually reach.
    for (let pass = 0; pass < 4; pass++) {
      const point = start.clone().lerp(at.clone().sub(grip.clone().applyQuaternion(aim)), k);
      point.y += 0.125 * Math.sin(Math.PI * k);
      const local = chest.worldToLocal(point), delta = local.clone().sub(rest);
      const short = Math.max(0, delta.length() - upper - fore + 0.002);
      shoulder.position.copy(rest).addScaledVector(delta.normalize(), Math.min(travel, short) * k);
      reachArm(shoulder, elbow, upper, fore, local, pole);
      wrist.quaternion.copy(relaxed(elbow, palm, 0.31 + k * 0.01, hand));
      wrist.getWorldQuaternion(aim);
    }
    bend = down.angleTo(down.clone().applyQuaternion(wrist.quaternion));
    poseHand(hand, 0.15 + k * 0.12 + close * 0.42, 0.18 - close * 0.13);
    if (close > 0) {
      const gap = (heavy ? 0.015 : 0.014) + (1 - close) * 0.026;
      const front = at.clone().addScaledVector(forward, gap);
      const back = at.clone().addScaledVector(forward, -gap - (heavy ? 0.0015 : 0));
      if (heavy) {
        pinch(hand.f[0], front, close, false);
        pinch(hand.thumb, back, close, true);
      } else {
        closeOn(hand.f[0], front, close);
        closeOn(hand.thumb, back, close);
      }
      distance = Math.max(tip(hand.f[0]).distanceTo(at), tip(hand.thumb).distanceTo(at));
    }
  }
  return { take, brace, update, get busy() { return !!piece; }, get holding() { return !!piece && time === 1; },
    get movingHand() { return hand; }, get resting() { return hand === hands[0] ? hands[1] : hands[0]; },
    get distance() { return distance; }, get bend() { return bend; } };
}
