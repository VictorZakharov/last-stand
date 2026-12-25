// The Dust Djinn's joints: the humanoid rig in its own proportions, and those of its own. Apart from its pieces, which the
// fight's server never loads (headless/swap/entities/models/form/lay.ts).
import { type Material, type Node, type Vec3Tuple } from '../../../../engine/api/index.ts';
import { buildHumanoid, joint, type Joints } from '../../rig';

/** where the ball of sand shows between its hands, on the orb's joint (its bolts leave from the joint) */
export const ORB_AT: Vec3Tuple = [0, 0.11, 0.13];

/** its joints: the rig's (no leg shows), the whirl it stands on with the ribbons of sand round it, its crest's,
 *  and the sand it holds */
export interface DjinnRig { j: Joints; whirl: Node; gusts: Node[]; crest: Node; orb: Node; orbCore: Node; ring: Node }

export function dustdjinnRig(skin: Material): DjinnRig {
  const j = buildHumanoid({ skin }, {
    hipY: 1.06, chestW: 0.21, chestD: 0.14, waistW: 0.13, shoulderW: 0.255, upperL: 0.3, foreL: 0.27, upperR: 0.055, foreR: 0.05, neckL: 0.07, headR: 0.12,
  });
  const orb = joint(j.chest, 0, 0, 0.38);
  return {
    j, whirl: joint(j.hips, 0, 0.02, 0), gusts: [0, 1].map(() => joint(j.hips, 0, 0.02, 0)),
    crest: joint(j.head, 0, 0.225, -0.015), orb, orbCore: joint(orb, ...ORB_AT), ring: joint(orb, ...ORB_AT),
  };
}
