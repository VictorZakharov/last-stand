// Blend the fingers as well as the palm when changing from a free hand
// to a surface. Otherwise the fingertips curl to the distant plane at once.
import type { Vec3 } from '../../engine/api/index.ts';
import type { Hand } from '../../entities/models/hands';
import { restOn } from './handwork';

export function kitchenHand(hand: Hand) {
  const joints = [hand.vis, ...hand.thumb.j, ...hand.f.flatMap(f => f.j)];
  const before = joints.map(joint => joint.quaternion.clone());
  return (direction: Vec3, surface: { at: Vec3; normal: Vec3 }, weight: number) => {
    if (weight <= 0) return;
    if (weight >= 1) return restOn(hand, direction, surface);
    for (let i = 0; i < joints.length; i++) before[i].copy(joints[i].quaternion);
    restOn(hand, direction, surface);
    for (let i = 0; i < joints.length; i++) joints[i].quaternion.slerp(before[i], 1 - weight);
  };
}
