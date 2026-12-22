// The Sporecaller's joints: the humanoid rig in its own proportions, and those of its own. Apart from its pieces, which the
// fight's server never loads (headless/swap/entities/models/form/lay.ts).
import { type Material, type Node } from '../../../../engine/api/index.ts';
import { buildHumanoid, joint, type Joints } from '../../rig';

export const TIP = 1.12;

export interface SporecallerRig { j: Joints; skirt: Node; cap: Node; staff: Node; tip: Node; podMesh: Node }

export function sporecallerRig(skin: Material): SporecallerRig {
  const j = buildHumanoid({ skin }, {
    hipY: 0.72, thighL: 0.36, shinL: 0.34, chestW: 0.17, chestD: 0.13, waistW: 0.15, torsoL: 0.46,
    upperR: 0.05, foreR: 0.045, headR: 0.1, neckL: 0.12,
  });
  const staff = joint(j.handR, 0, -0.06, 0.02);
  const tip = joint(staff, 0, TIP, 0);
  return { j, skirt: joint(j.hips, 0, 0.06, 0), cap: joint(j.head, 0, 0.1, -0.01), staff, tip, podMesh: joint(tip) };
}
