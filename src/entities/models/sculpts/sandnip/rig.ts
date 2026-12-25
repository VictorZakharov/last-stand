// The Sandnip's joints: the humanoid rig in its own proportions, and those of its own. Apart from its pieces, which the
// fight's server never loads (headless/swap/entities/models/form/lay.ts).
import { type Material, type Node, type Vec3Tuple } from '../../../../engine/api/index.ts';
import { buildHumanoid, joint, type Joints } from '../../rig';

/** its nippers' hinge, on the head's joint */
export const JAW_AT: Vec3Tuple = [0, 0.032, 0.085];

/** its joints: the rig's, its nippers', and its wing cases' with the wing under each */
export interface SandnipRig { j: Joints; jaw: Node; shellL: Node; shellR: Node; wingL: Node; wingR: Node }

export function sandnipRig(skin: Material): SandnipRig {
  const j = buildHumanoid({ skin }, {
    hipY: 0.5, thighL: 0.25, shinL: 0.23, thighR: 0.05, shinR: 0.035, torsoL: 0.34, chestW: 0.16, chestD: 0.13, waistW: 0.13,
    shoulderW: 0.17, upperL: 0.2, foreL: 0.21, upperR: 0.035, foreR: 0.033, handR: 0.045, neckL: 0.05, headR: 0.13,
  });
  return {
    j, jaw: joint(j.head, ...JAW_AT),
    shellL: joint(j.chest, 0.004, 0.165, -0.035), shellR: joint(j.chest, -0.004, 0.165, -0.035),
    wingL: joint(j.chest, 0.05, 0.13, -0.1), wingR: joint(j.chest, -0.05, 0.13, -0.1),
  };
}
