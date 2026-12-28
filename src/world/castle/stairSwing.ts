// The ordinary walk swings the shoulders against the thighs on level
// ground. Raising both knees to clear a riser changes that relationship.
import { Vec3 } from '../../engine/api/index.ts';
import type { Joints } from '../../entities/models/rig';
import { clamp, smooth } from '../../util';

const foot = new Vec3(), right = new Vec3();

/** Follow the actual boot leading on the stair. Vary the bend a little
 * more on the forward stroke and relax the arms when yielding to a visitor.
 * Any occupied arm is subsequently placed by its normal grip solver. */
export function stairSwing(j: Joints, share: number, speed: number, apron = false) {
  if (share <= 0) return;
  const { root } = j;
  const stride = j.ankleL.getWorldPosition(foot).sub(j.ankleR.getWorldPosition(right));
  const ahead = stride.x * Math.sin(root.rotation.y) + stride.z * Math.cos(root.rotation.y);
  const walk = smooth(clamp(speed / 0.55, 0, 1));
  const through = Math.sin(clamp(ahead / 0.46, -1, 1) * Math.PI / 2) * walk;
  for (const side of [1, -1]) {
    const shoulder = side > 0 ? j.shoulderL : j.shoulderR;
    const elbow = side > 0 ? j.elbowL : j.elbowR;
    const swing = side * through;
    const reach = swing * (apron ? 0.155 : 0.207);
    const bend = (apron ? 0.54 : 0.28) + 0.09 * walk + 0.165 * Math.max(0, -swing);
    shoulder.rotation.x += (reach - shoulder.rotation.x) * share;
    shoulder.rotation.z += side * (apron ? 0.038 : 0.098) * share;
    elbow.rotation.x += (-bend - elbow.rotation.x) * share;
  }
}
