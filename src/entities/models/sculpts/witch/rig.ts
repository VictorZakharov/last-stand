// The Rift Witch's joints: the humanoid rig in its own proportions, and those of its own. Apart from its pieces, which the
// fight's server never loads (headless/swap/entities/models/form/lay.ts).
import { type Material, type Node, type Vec3Tuple } from '../../../../engine/api/index.ts';
import { buildHumanoid, joint, type Joints } from '../../rig';

export const ORB_AT: Vec3Tuple = [0, 0.135, 0.155];

export interface WitchRig {
  j: Joints; skirt: Node; ribbons: Node[]; orb: Node; orbCore: Node; ringA: Node; ringB: Node;
}

export function witchRig(skin: Material): WitchRig {
  const j = buildHumanoid({ skin }, {
    hipY: 1.05, chestW: 0.17, chestD: 0.12, waistW: 0.12, upperR: 0.045, foreR: 0.04, headR: 0.11,
  });
  const orb = joint(j.chest, 0, 0.0, 0.38);
  return {
    j, skirt: joint(j.hips, 0, 0.08, 0), ribbons: [0.07, -0.06, 0].map((x) => joint(j.hips, x, 0.05, -0.14)),
    // (the orb shows between her open hands, a little before where her bolts are counted from)
    orb, orbCore: joint(orb, ...ORB_AT), ringA: joint(orb, ...ORB_AT), ringB: joint(orb, ...ORB_AT),
  };
}
