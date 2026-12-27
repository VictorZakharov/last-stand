// Fit the brush to the moving bridge of the nose. Solve backwards from the bristles to
// the fist before the elbow bends, then use the same frame to close the fingers.
import { Mat4, Quat, Vec3, type Node } from '../../engine/api/index.ts';
import { fistReach, hold, poseHand, seatHeld, type Hand } from '../../entities/models/hands';
import type { Body, Doing } from './folk';

const normal = new Vec3(), axis = new Vec3(), across = new Vec3(), up = new Vec3();
const contact = new Vec3(), target = new Vec3(), reach = new Vec3();
const frame = new Mat4(), rotation = new Quat(), inverse = new Quat();
const grip = 0.016;
const inward = new Vec3();
const padOffset = new Vec3(0, -0.084, -0.038);

/** Hold the pad flat on the open left palm. Both wrists follow the same work surface. */
export function padReach(body: Body, phase: number, doing: Doing): void {
  const scale = body.root.scale.x;
  body.root.localToWorld(contact.copy(doing.left!));
  normal.set(0, 1, 0).transformDirection(body.root.matrixWorld);
  axis.set(0.4, 0, -0.9165).transformDirection(body.root.matrixWorld);
  across.crossVectors(normal, axis);
  up.copy(across).addScaledVector(normal, 0.24).normalize();
  contact.addScaledVector(axis, padOffset.y * scale).addScaledVector(normal, (0.0165 - padOffset.z) * scale);
  const lift = Math.max(0, Math.abs(2 * phase - 1) - 0.68) / 0.32;
  const sweep = 0.045 * Math.cos(phase * Math.PI * 6);
  fistReach(body.hands.R, axis, up, grip, reach);
  target.copy(contact).addScaledVector(across, sweep * scale)
    .addScaledVector(normal, (0.058 + 0.09 * lift * lift) * scale).sub(reach);
  doing.right = body.root.worldToLocal(target);
  doing.look = contact;
}

/** The back of the pad rests on the palm, its open face towards the bristles. */
export function padGrip(hand: Hand, pad: Node): void {
  poseHand(hand, 0.12, 0.13);
  hand.vis.parent!.getWorldQuaternion(inverse).invert();
  rotation.setFromRotationMatrix(frame.makeBasis(across, axis, inward.copy(normal).negate()));
  pad.quaternion.copy(inverse).multiply(rotation);
  hand.vis.quaternion.copy(pad.quaternion);
  pad.position.copy(padOffset).applyQuaternion(pad.quaternion);
}

/** The two horses have the same bridge profile (horse.ts), between the browband and noseband. */
export function brushReach(head: Node, body: Body, time: number, doing: Doing): void {
  const stroke = time * 2.4;
  const along = 0.228 - 0.052 * Math.cos(stroke);
  head.localToWorld(contact.set(0.008 * Math.sin(stroke), -0.003 - 0.85 * (along - 0.24), along));
  normal.set(0, 1, 0.85).transformDirection(head.matrixWorld);
  axis.set(0, -0.85, 1).transformDirection(head.matrixWorld);
  across.set(1, 0, 0).transformDirection(head.matrixWorld);
  up.copy(across).addScaledVector(normal, 0.8).normalize();
  const hand = body.hands.R;
  fistReach(hand, axis, up, grip, reach);
  target.copy(contact).addScaledVector(normal, 0.06 * body.root.scale.x - 0.004).sub(reach);
  doing.right = body.root.worldToLocal(target);
  doing.look = contact;
  doing.lean = 0.33 + 0.035 * Math.cos(stroke);
  doing.turn = 0.25 + 0.055 * Math.sin(stroke);
}

/** Seat the brush in the fist after the arm has reached, including the approach to the horse. */
export function brushGrip(hand: Hand, brush: Node): void {
  hand.vis.parent!.getWorldQuaternion(inverse).invert();
  rotation.setFromRotationMatrix(frame.makeBasis(across, axis, inward.copy(normal).negate()));
  brush.quaternion.copy(inverse).multiply(rotation);
  hold(hand, axis, grip, up);
  seatHeld(hand, brush, grip);
}
