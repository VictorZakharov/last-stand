// The Thornling's joints: the humanoid rig in its own proportions, and those of its own. Apart from its pieces, which the
// fight's server never loads (headless/swap/entities/models/form/lay.ts).
import { type Material, type Node, type Vec3Tuple } from '../../../../engine/api/index.ts';
import { buildHumanoid, joint, type Joints } from '../../rig';

export const JAW_AT: Vec3Tuple = [0, 0.06, 0.02];
export const CROWN_AT: Vec3Tuple = [0, 0.2, -0.01];

export interface ThornlingRig { j: Joints; jaw: Node; crown: Node; tail: Node[] }

export function thornlingRig(skin: Material): ThornlingRig {
  const j = buildHumanoid({ skin }, {
    hipY: 0.55, thighL: 0.28, shinL: 0.27, thighR: 0.045, shinR: 0.035, torsoL: 0.36, chestW: 0.12, chestD: 0.1, waistW: 0.075,
    shoulderW: 0.14, upperL: 0.26, foreL: 0.27, upperR: 0.035, foreR: 0.028, handR: 0.035, neckL: 0.06, headR: 0.11,
  });
  const tail = [joint(j.hips, 0, 0, -0.06)];
  while (tail.length < 5) tail.push(joint(tail[tail.length - 1], 0, 0, -0.075));
  return { j, jaw: joint(j.head, ...JAW_AT), crown: joint(j.head, ...CROWN_AT), tail };
}
