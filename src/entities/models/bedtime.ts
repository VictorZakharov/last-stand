import type { Material, Node } from '../../engine/api/index.ts';
import { roundedBox, sphere } from '../../engine/api/shapes/index.ts';
import { part, resetPose, type Joints } from './rig';

export function quilt(root: Node, wool: Material, linen: Material) {
  const cover = part(roundedBox(0.889, 0.318, 1.48, 6, 0.166), wool, root);
  cover.visible = false;
  // Drape over both edges of the mattress and fold the lined top back below the chin.
  for (const s of [-1, 1]) {
    part(roundedBox(0.14, 0.302, 1.44, 4, 0.062), wool, cover, s * 0.411, -0.11, 0);
  }
  part(roundedBox(0.849, 0.113, 0.203, 5, 0.054), linen, cover, 0, 0.123, -0.58);
  for (let i = -3; i <= 3; i++) {
    part(sphere(1, 12, 8).scale(0.062, 0.013, 0.54), wool, cover, i * 0.093, 0.151, 0.063);
  }
  return cover;
}

/** The feet are the rig origin. Lay the back down with the face turned towards the aisle. */
export function asleepPose(j: Joints, cover: Node, time: number) {
  resetPose(j);
  const side = j.root.position.x < 0 ? 1 : -1;
  const phase = time * (j.root.scale.x < 0.8 ? 1.54 : 1.19) + j.root.position.x;
  const breath = 0.007 * Math.sin(phase) - 0.001 * Math.sin(phase * 2);
  j.body.rotation.x = -Math.PI / 2;
  j.head.rotation.y = side * (0.46 + 0.018 * Math.sin(phase * 0.29));
  j.head.rotation.x = 0.12 - 0.55 * breath;
  j.chest.rotation.x = -0.027 + breath;
  j.elbowL.rotation.x = -0.17;
  j.elbowR.rotation.x = -0.14;
  j.shoulderR.rotation.z = -0.13;
  cover.visible = true;
  // Negative Z is the pillow. Lift the fold with the chest, leaving the hem at the feet.
  cover.position.set(0, 0.069 + breath * 0.5, -0.626);
  cover.rotation.x = breath / 1.48;
}
