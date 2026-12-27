// A man's own hand closed round something as the hand he was built with closes round it (`wrapRound`): his fingers are
// other lengths from other knuckles, so his thumb went 17 mm into a jar the rig's lay on, and his little finger stood
// 5 mm off it.
import { Mat4, type Node, Vec3 } from '../../../engine/api/index.ts';
import { roundSeat, wrapRound, type HandJoints, type Round } from '../hands';
import type { DressedBody } from './dressed';

/** the most a digit is turned at its root, by what steps it's tried (rad), and how near his skin is to lie (m) */
const TURN = { most: 0.8, step: 0.02, on: 0.0008 };

/** How far each digit of `hand` (its thumb first) turns at its root (rad), past how it wraps round `round`, for the skin
 *  of `body`'s own (`arm`: 0 his left) to lie on it. `hand` is left wrapped so, on its joint `joint`. */
export function digitsOnRound(body: DressedBody, arm: 0 | 1, hand: HandJoints, joint: Node, round: Round): number[] {
  wrapRound(hand, round);
  const roots = [hand.thumb, ...hand.f].map(({ j }) => j[0]), wrapped = roots.map(({ rotation }) => rotation.x);
  const seat = roundSeat(hand, round, new Vec3()), k = hand.vis.scale.x, toJoint = new Mat4(), onBone = new Mat4(), point = new Vec3();
  const best = roots.map(() => ({ turn: 0, off: Infinity }));
  for (let step = 0; step <= 2 * Math.round(TURN.most / TURN.step); step++) {
    // (0, then a step either way and on: the first that lies on it is the least turned)
    const turn = TURN.step * Math.ceil(step / 2) * (step % 2 ? 1 : -1);
    for (const [n, root] of roots.entries()) root.rotation.x = wrapped[n] + turn;
    const deepest = roots.map(() => -Infinity);
    const skin = body.skinOfHand(arm);
    toJoint.copy(joint.matrixWorld).invert();
    for (const { bone, at, digit } of skin) {
      if (!digit) continue;
      onBone.multiplyMatrices(toJoint, bone.matrixWorld);
      for (const p of at) {
        point.copy(p).applyMatrix4(onBone);
        deepest[digit - 1] = Math.max(deepest[digit - 1], round.radiusAt(point.x / k) - Math.hypot(point.y - seat.y, point.z - seat.z));
      }
    }
    for (const [n, into] of deepest.entries()) if (best[n].off > TURN.on && Math.abs(into) < best[n].off) best[n] = { turn, off: Math.abs(into) };
  }
  for (const [n, root] of roots.entries()) root.rotation.x = wrapped[n] + best[n].turn;
  return best.map(({ turn }) => turn);
}
