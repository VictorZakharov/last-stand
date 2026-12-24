// The Linenbound's joints: the humanoid rig in its own proportions, and those of its own. Apart from its pieces, which the
// fight's server never loads (headless/swap/entities/models/form/lay.ts).
import { type Material, type Node } from '../../../../engine/api/index.ts';
import { buildHumanoid, joint, type Joints } from '../../rig';

/** its joints: the rig's, those its loose linen sways on (`strips`: its head's, its left and right wrists',
 *  its back's), and its apron's */
export interface LinenRig { j: Joints; strips: Node[]; apron: Node }

export function linenboundRig(skin: Material): LinenRig {
  const j = buildHumanoid({ skin }, {
    hipY: 0.94, thighL: 0.43, shinL: 0.42, thighR: 0.08, shinR: 0.06, torsoL: 0.52, chestW: 0.2, chestD: 0.13, waistW: 0.14,
    shoulderW: 0.23, upperL: 0.31, foreL: 0.3, upperR: 0.05, foreR: 0.045, handR: 0.06, neckL: 0.045, headR: 0.12,
  });
  return {
    j,
    strips: [
      joint(j.head, 0.045, 0.1, -0.115), joint(j.elbowL, 0, -0.26, -0.035), joint(j.elbowR, 0, -0.24, -0.035), joint(j.chest, -0.07, 0.1, -0.13),
    ],
    apron: joint(j.hips, 0, 0.03, 0.128),
  };
}
