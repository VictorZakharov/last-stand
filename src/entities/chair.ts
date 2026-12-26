// A backed chair is approached from the aisle. One hand leads the rail,
// then both hands pull on the seat. Run the same motion backwards on exit.
import { type Node, Quat, Vec3 } from '../engine/api/index.ts';
import type { SeatSpot } from '../world/seats';
import { reachArm, type Joints } from './models/rig';
import { fitArm } from './models/armIK';
import { poseHand, type Hand } from './models/hands';
import { clampWrist } from './models/anatomy';
import { tunable } from '../core/tuning';

/** how far out and up his hands go round his thighs on their way between his lap and the seat's edges (m): straight
 *  there, a hand went 12 cm into the thigh coming up under it */
const ROUND_LEGS = tunable('chairHands', { out: 0.1, up: 0.06 });

export function beat(u: number, start: number, end: number) {
  const t = Math.max(0, Math.min(1, (u - start) / (end - start)));
  return t * t * (3 - 2 * t);
}

function aisle(s: SeatSpot) {
  return Math.sign((s.fx - s.x) * Math.cos(s.yaw) - (s.fz - s.z) * Math.sin(s.yaw));
}

export function chairFacing(s: SeatSpot, u: number) {
  return s.seat.entry?.slide ? s.yaw - aisle(s) * Math.PI / 2 * (1 - beat(u, 0.33, 0.62)) : s.yaw;
}

export function chairPose(s: SeatSpot, u: number) {
  const slide = s.seat.entry?.slide;
  if (!slide) return { down: beat(u, 0.3, 1), back: beat(u, 0, 0.85), out: 0 };
  const out = 0.265 * (beat(u, 0.14, 0.3) - beat(u, 0.77, 0.93));
  slide.position.z = -out;
  const step = 1 - 0.625 / Math.hypot(s.fx - s.x, s.fz - s.z);
  return { down: beat(u, 0.47, 0.76), back: step * beat(u, 0, 0.14) + (1 - step) * beat(u, 0.35, 0.7), out };
}

const up = new Vec3(0, 1, 0), across = new Vec3(1, 0, 0);
export function chairHands(s: SeatSpot, u: number, left: Hand, right: Hand, joints?: Joints) {
  const entry = s.seat.entry;
  if (!entry?.slide) return;
  const side = aisle(s);
  // Council chairs are approached diagonally from behind. While facing across the
  // chair, the shoulder on the table side lines up with the near end of the rail.
  const lead = s.seat.tap ? side : -side;
  const rail = beat(u, 0, 0.13) - beat(u, 0.31, 0.42);
  // (let go of as the chair comes to rest: over the last 0.07, his hands were round his thighs and back in 0.17 s, and
  // both elbows flicked out)
  const seat = beat(u, 0.55, 0.76) - beat(u, 0.86, 1);
  for (const h of [left, right]) {
    const k = seat || (h.s === lead ? rail : 0);
    if (!k) continue;
    const wrist = h.vis.parent!, elbow = wrist.parent!, shoulder = elbow.parent!, chest = shoulder.parent!;
    const round = Math.sin(Math.PI * seat);
    const aim = rail ? new Vec3(side * 0.255, entry.rail! + 0.044, -0.22)
      : new Vec3(h.s * (0.24 + ROUND_LEGS.out * round), 0.51 + ROUND_LEGS.up * round, -0.01);
    const target = chest.worldToLocal(entry.slide.localToWorld(aim));
    const arm = shoulder.quaternion.clone(), fore = elbow.quaternion.clone();
    const upper = elbow.position.length(), forearm = wrist.position.length();
    if (rail) {
      // Follow the hand down to a low rail when the arm alone falls short.
      // resetPose restores the shoulder before each frame.
      const reach = target.clone().sub(shoulder.position);
      const short = reach.length() - upper - forearm;
      if (short > 0) shoulder.position.addScaledVector(reach.normalize(), Math.min(short, 0.04) * rail);
    }
    reachArm(shoulder, elbow, upper, forearm, target, new Vec3(h.s * 0.7, -1, -0.65));
    const turn = new Quat().setFromAxisAngle(up, rail ? s.yaw - side * Math.PI / 2 : s.yaw);
    turn.multiply(new Quat().setFromAxisAngle(across, rail ? -1.38 : -1.1));
    turn.premultiply(elbow.getWorldQuaternion(new Quat()).invert());
    clampWrist(turn, h.s > 0, turn);
    shoulder.quaternion.copy(arm.slerp(shoulder.quaternion, k));
    elbow.quaternion.copy(fore.slerp(elbow.quaternion, k));
    wrist.quaternion.slerp(turn, k);
    // (opened and closed from the hand his class has: a fist's palm turned 80 degrees in the frame he let go)
    const own = new Map<Node, Quat>();
    h.vis.traverse((bone) => { own.set(bone, bone.quaternion.clone()); });
    poseHand(h, 0.18 + k * (rail ? 0.56 : 0.35), 0.14);
    // Keep the wrist on the rail while the arm blends in and out of the reach.
    if (joints && s.seat.tap) fitArm(joints, h.s > 0);
    for (const [bone, was] of own) bone.quaternion.copy(was.slerp(bone.quaternion, k));
  }
}
