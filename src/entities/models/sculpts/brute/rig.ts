// The Cinder Brute's joints: the humanoid rig in its own proportions, and those of its own. Apart from its pieces, which the
// fight's server never loads (headless/swap/entities/models/form/lay.ts).
import { type Material, type Node } from '../../../../engine/api/index.ts';
import { buildHumanoid, joint, type Joints } from '../../rig';

export interface BruteRig { j: Joints; jaw: Node; /** each arm's broken chain, a joint a link */ chains: Node[][] }

export const ARM = { upperL: 0.38, foreL: 0.38 };
export function bruteRig(skin: Material): BruteRig {
  const j = buildHumanoid({ skin }, {
    hipY: 0.82, hipW: 0.26, thighL: 0.4, shinL: 0.38, thighR: 0.12, shinR: 0.1,
    torsoL: 0.62, chestW: 0.36, chestD: 0.26, waistW: 0.24, shoulderW: 0.42,
    ...ARM, upperR: 0.1, foreR: 0.11, handR: 0.14, neckL: 0.02, headR: 0.1,
  });
  // the head juts forward from between the shoulders rather than sitting on top
  j.neck.position.set(0, j.P.torsoL * 0.5 + 0.02, 0.16);
  const chains = [[j.elbowL, 1], [j.elbowR, -1]].map(([elbow, side]) => {
    const list: Node[] = [];
    let link = joint(elbow as Node, (side as number) * 0.12, -ARM.foreL + 0.05, -0.05);
    for (let i = 0; i < 4; i++) list.push(link = joint(link, 0, i === 0 ? 0 : -0.075, 0));
    return list;
  });
  return { j, jaw: joint(j.head, 0, 0.02, 0.05), chains };
}
