// The Voidling's joints: the humanoid rig in its own proportions, and those of its own. Apart from its pieces, which the
// fight's server never loads (headless/swap/entities/models/form/lay.ts).
import { type Material, type Node, type Vec3Tuple } from '../../../../engine/api/index.ts';
import { buildHumanoid, joint, type Joints } from '../../rig';

/** the jaw's hinge on the head's joint */
export const JAW_AT: Vec3Tuple = [0, 0.045, -0.022];

/** its joints: the rig's, its jaw's, its wings' and its tail's, from its root */
export interface ImpRig { j: Joints; jaw: Node; wingL: Node; wingR: Node; tail: Node[] }

export function impRig(skin: Material): ImpRig {
  const j = buildHumanoid({ skin }, {
    hipY: 0.52, thighL: 0.26, shinL: 0.24, thighR: 0.06, shinR: 0.045, torsoL: 0.34, chestW: 0.15, chestD: 0.12, waistW: 0.11,
    shoulderW: 0.16, upperL: 0.2, foreL: 0.2, upperR: 0.04, foreR: 0.033, handR: 0.045, neckL: 0.09, headR: 0.13,
  });
  const tail = [joint(j.hips, 0, 0, -0.07)];
  while (tail.length < 7) tail.push(joint(tail[tail.length - 1], 0, 0, -0.1));
  return {
    j, jaw: joint(j.head, ...JAW_AT), wingL: joint(j.chest, 0.06, 0.14, -0.09), wingR: joint(j.chest, -0.06, 0.14, -0.09), tail,
  };
}
