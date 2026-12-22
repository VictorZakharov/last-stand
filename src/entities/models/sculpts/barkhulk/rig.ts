// The Barkhide Hulk's joints: the humanoid rig in its own proportions, and those of its own. Apart from its pieces, which the
// fight's server never loads (headless/swap/entities/models/form/lay.ts).
import { type Material } from '../../../../engine/api/index.ts';
import { buildHumanoid, type Joints } from '../../rig';

export interface BarkhulkRig { j: Joints }

export function barkhulkRig(skin: Material): BarkhulkRig {
  const j = buildHumanoid({ skin }, {
    hipY: 0.82, hipW: 0.26, thighL: 0.4, shinL: 0.38, thighR: 0.13, shinR: 0.11,
    torsoL: 0.64, chestW: 0.34, chestD: 0.26, waistW: 0.22, shoulderW: 0.42,
    upperL: 0.4, foreL: 0.42, upperR: 0.1, foreR: 0.12, handR: 0.13, neckL: 0.02, headR: 0.1,
  });
  j.neck.position.set(0, j.P.torsoL * 0.62, 0.2);
  return { j };
}
