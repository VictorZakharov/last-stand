// The quill rests on the middle finger, pinched between thumb and forefinger.
import { Mat4, Quat, Vec3, type Node } from '../../engine/api/index.ts';
import { poseHand } from '../../entities/models/hands';
import { touchShaft } from './fingertips';
import type { Body } from './folk';

const holdAt = 0.078; // along the shaft from its origin, the nib is at 0.16
const seat = new Vec3(0.036, -0.107, -0.064);
const up = new Vec3(0, 1, 0);

export class Quill {
  private readonly x = new Vec3();
  private readonly y = new Vec3();
  private readonly z = new Vec3();
  private readonly frame = new Mat4();
  private readonly rotation = new Quat();
  private readonly inverse = new Quat();
  private readonly shaft = new Vec3();
  private readonly pinch = new Vec3();
  private readonly at = new Vec3();

  /** Both desks face north. Take the same grip along when turning away. */
  private orient(): void {
    const { x, y, z, rotation, frame } = this;
    y.set(0.39, 0.24, 1).normalize();
    x.crossVectors(y, z.set(0.78, 0.76, -0.41)).normalize();
    z.crossVectors(x, y);
    rotation.setFromRotationMatrix(frame.makeBasis(x, y, z));
  }

  carry(body: Body, inspect: number): void {
    this.orient();
    this.rotation.premultiply(this.inverse.setFromAxisAngle(this.x.set(1, 0, 0), inspect * 0.76));
    this.rotation.premultiply(this.inverse.setFromAxisAngle(up, body.root.rotation.y - Math.PI));
  }

  /** Tilt the hand onto the little-finger edge with the thumb uppermost. */
  reach(body: Body, nib: Vec3, axis: Vec3, wrist: Vec3, along = holdAt, turn = 0): void {
    this.orient();
    const { at, rotation } = this;
    if (turn) rotation.premultiply(this.inverse.setFromAxisAngle(up, turn));
    const scale = body.root.scale.y;
    wrist.copy(nib).addScaledVector(axis, -(0.16 - along) * scale)
      .addScaledVector(at.copy(seat).applyQuaternion(rotation), -scale * body.hands.R.vis.scale.x);
  }

  pose(body: Body, pen: Node | undefined, axis: Vec3, amount: number, along = holdAt): void {
    const hand = body.hands.R;
    const { shaft, pinch, at, inverse, rotation } = this;
    poseHand(hand, 0.57 + 0.22 * amount, 0.12);
    body.j.handR.getWorldQuaternion(inverse).invert();
    hand.vis.quaternion.slerp(inverse.multiply(rotation), amount);
    shaft.copy(axis).applyQuaternion(inverse.copy(rotation).invert());
    pinch.set(0, 1, 0).projectOnPlane(shaft).normalize();
    const radius = 0.0035 / hand.vis.scale.x;
    touchShaft(hand.f[0], at.copy(seat).addScaledVector(pinch, -hand.f[0].r - radius), amount);
    touchShaft(hand.thumb, at.copy(seat).addScaledVector(pinch, hand.thumb.r + radius), amount);
    pinch.crossVectors(shaft, pinch).normalize();
    if (pinch.x > 0) pinch.negate();
    touchShaft(hand.f[1], at.copy(seat).addScaledVector(shaft, 0.014)
      .addScaledVector(pinch, hand.f[1].r + radius), amount);
    if (!pen) return;
    pen.quaternion.setFromUnitVectors(up, axis);
    hand.vis.localToWorld(pen.position.copy(seat)).addScaledVector(axis, -along * body.root.scale.y);
    if (pen.parent === body.j.handR) {
      pen.parent.worldToLocal(pen.position);
      pen.quaternion.premultiply(pen.parent.getWorldQuaternion(inverse).invert());
    }
  }
}
