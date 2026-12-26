// Fit the brush to the moving bridge of the nose. Solve backwards from the bristles to
// the fist before the elbow bends, then use the same frame to close the fingers.
import { Mat4, Quat, Vec3, type Node } from '../../engine/api/index.ts';
import { fistReach, hold, seatHeld, type Hand } from '../../entities/models/hands';
import type { Body, Doing } from './folk';

const normal = new Vec3(), axis = new Vec3(), across = new Vec3(), up = new Vec3();
const contact = new Vec3(), target = new Vec3(), reach = new Vec3();
const frame = new Mat4(), rotation = new Quat(), inverse = new Quat();
const grip = 0.016;
const inward = new Vec3();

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
