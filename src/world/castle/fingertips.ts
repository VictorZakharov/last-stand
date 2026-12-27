// A small object held by the pads of the index finger and thumb.
import { Quat, Vec3 } from '../../engine/api/index.ts';
import { poseHand, type Digit, type Hand } from '../../entities/models/hands';
import { clamp } from '../../util';
import { palm } from './handwork';

export const grip = new Vec3(-0.036, -0.104, -0.067);
const up = new Vec3(0, 1, 0);
const arc = new Quat(), way = new Vec3(), aim = new Vec3();

// Bend the last two joints equally to span the distance from the root to the head.
// Swing the bent digit as a whole, retaining the thumb's opposition.
function gather(digit: Digit, side: number, amount: number, sideOfHand: number, target?: Vec3): void {
  const [root, middle, end] = digit.j;
  const [a, b, c] = digit.len;
  if (target) aim.copy(target).sub(root.position);
  else {
    aim.set(grip.x * sideOfHand, grip.y, grip.z).sub(root.position);
    aim.y += side * (digit.r + 0.004);
  }
  const m = b * (a + c), n = (a - c) ** 2 + b * b - aim.lengthSq();
  const bend = Math.acos(clamp((Math.sqrt(Math.max(0, m * m - 4 * a * c * n)) - m) / (4 * a * c), -1, 1));
  middle.rotation.x += (bend - middle.rotation.x) * amount;
  end.rotation.x += (bend - end.rotation.x) * amount;
  way.set(0, -c, 0).applyQuaternion(end.quaternion).y -= b;
  way.applyQuaternion(middle.quaternion).y -= a;
  arc.setFromUnitVectors(way.applyQuaternion(root.quaternion).normalize(), aim.normalize());
  root.quaternion.slerp(arc.multiply(root.quaternion), amount);
}

export function fingertips(hand: Hand, forward: Vec3, amount: number, normal = up): void {
  poseHand(hand, 0.31 + amount * 0.79, 0.13);
  gather(hand.f[0], -1, amount, hand.s);
  gather(hand.thumb, 1, amount, hand.s);
  palm(hand, forward, normal, 1);
}

/** Place one fingertip against a shaft in the hand's local frame. */
export function touchShaft(digit: Digit, target: Vec3, weight: number): void {
  gather(digit, 0, weight, 1, target);
}
