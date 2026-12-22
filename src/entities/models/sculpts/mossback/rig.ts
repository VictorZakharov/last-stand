// The Mossback's joints: the humanoid rig in its own proportions, and those of its own. Apart from its pieces, which the
// fight's server never loads (headless/swap/entities/models/form/lay.ts).
import { type Material, type Node, type Vec3Tuple } from '../../../../engine/api/index.ts';
import { buildHumanoid, joint, type Joints } from '../../rig';

/** the jaw's hinge on the head's joint, and its eyes */
export const JAW_AT: Vec3Tuple = [0, 0, 0.02];

export interface MossbackRig { j: Joints; jaw: Node }

export function mossbackRig(skin: Material): MossbackRig {
  const j = buildHumanoid({ skin }, {
    hipY: 0.78, hipW: 0.24, thighL: 0.36, shinL: 0.36, thighR: 0.1, shinR: 0.085,
    torsoL: 0.58, chestW: 0.3, chestD: 0.22, waistW: 0.2, shoulderW: 0.34,
    upperL: 0.4, foreL: 0.42, upperR: 0.09, foreR: 0.09, handR: 0.11, neckL: 0.02, headR: 0.12,
  });
  // the head juts forward from under the hump
  j.neck.position.set(0, j.P.torsoL * 0.42, 0.18);
  return { j, jaw: joint(j.head, ...JAW_AT) };
}
