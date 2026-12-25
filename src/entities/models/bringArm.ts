// An arm brought the last of the way to what its hand holds: bent at the elbow and swung at the shoulder.
import { Quat, Vec3, type Node } from '../../engine/api/index.ts';

/** `joint` turned by `turn`, said in the world. */
export function turnInWorld(joint: Node, turn: Quat): void {
  const parent = joint.parent!.getWorldQuaternion(new Quat());
  joint.quaternion.premultiply(parent.clone().invert().multiply(turn).multiply(parent)).normalize();
  joint.updateMatrixWorld(true);
}

/** an elbow's bend, straight to folded (radians) */
const BENDS = [0, 2.7];

/** The turn about its hinge (its own x, on the upper arm) that brings an elbow's `grip` (from the elbow, the upper
 *  arm's frame) `far` from the shoulder, `upper` up the arm: of the two there are, the one an elbow bends to. */
function hingeTurn(elbow: Quat, grip: Vec3, upper: number, far: number): number {
  const swung = Math.hypot(grip.y, grip.z);
  if (swung < 1e-4) return 0;
  const from = Math.atan2(grip.z, grip.y);
  const along = (upper * upper + grip.lengthSq() - far * far) / (2 * upper);
  const to = Math.acos(Math.max(-1, Math.min(1, along / swung)));
  const bend = -2 * Math.atan2(elbow.x, elbow.w);
  const short = (turn: number) => Math.atan2(Math.sin(turn), Math.cos(turn));
  const turns = [short(to - from), short(-to - from)].map((turn) => {
    const kept = Math.max(BENDS[0], Math.min(BENDS[1], short(bend) - turn));
    return { turn: short(bend) - kept, past: Math.abs(short(bend) - turn - kept) };
  });
  turns.sort((a, b) => a.past - b.past || Math.abs(a.turn) - Math.abs(b.turn));
  return turns[0].turn;
}

/** His arm bent at the elbow and swung at the shoulder till what `gripOf` reads is at `to`, or as near as it reaches.
 *  The elbow turns about its hinge alone: bent in the plane of the shoulder and the grip, it broke 50 to 90° sideways. */
export function bringArm([shoulder, elbow]: Node[], gripOf: () => Vec3, to: Vec3): void {
  const at = (node: Node) => new Vec3().setFromMatrixPosition(node.matrixWorld);
  const from = at(shoulder);
  const upperArm = shoulder.getWorldQuaternion(new Quat()).invert();
  const grip = gripOf().sub(at(elbow)).applyQuaternion(upperArm);
  const turn = hingeTurn(elbow.quaternion, grip, from.distanceTo(at(elbow)), from.distanceTo(to));
  elbow.quaternion.premultiply(new Quat().setFromAxisAngle(new Vec3(1, 0, 0), turn)).normalize();
  elbow.updateMatrixWorld(true);
  const now = gripOf().sub(from).normalize();
  turnInWorld(shoulder, new Quat().setFromUnitVectors(now, to.clone().sub(from).normalize()));
}
