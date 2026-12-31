// How high a body of two arms and two legs has its hips and its shoulders, read off its own joints: what a shot goes by to
// find a leg or a shoulder on a foe met as a column (combat/strikes.ts). The servers' bodies have no joints: theirs is
// measured as they are built (server/fight/measure.ts) and kept on the root.
import { Vec3 } from '../../engine/api/index.ts';
import type { Model } from '../../types';

/** its hips' and its shoulders' heights, shares of its own */
export type LimbHeights = [hips: number, shoulders: number];

const _at = new Vec3();

/** `model`'s, or null for a body of any other shape. */
export function limbHeights(model: Model): LimbHeights | null {
  const { root, joints, height } = model, kept = root.userData as { limbs?: LimbHeights | null };
  if (kept.limbs !== undefined) return kept.limbs;
  if (!joints?.thighL || !joints.shoulderL) return kept.limbs = null;
  root.updateWorldMatrix(true, true);
  const up = (joint: typeof joints.thighL): number => root.worldToLocal(joint.getWorldPosition(_at)).y * root.scale.y / height;
  return kept.limbs = [up(joints.thighL), up(joints.shoulderL)];
}
