// The Dunestinger's joints: the humanoid rig in its own proportions, and those of its own. Apart from its pieces, which the
// fight's server never loads (headless/swap/entities/models/form/lay.ts).
import { type Material, type Node } from '../../../../engine/api/index.ts';
import { buildHumanoid, joint, type Joints } from '../../rig';

/** its joints: the rig's, its nippers' (`jaw`), each pincer's moving finger, its tail's links from its root with its
 *  sting at the last's end, and its two pairs of small legs */
export interface StingerRig { j: Joints; jaw: Node; pincerL: Node; pincerR: Node; tail: Node[]; sting: Node; small: Node[] }

/** how long each link of its tail is (m) */
export const LINKS = [0.24, 0.24, 0.235, 0.225, 0.215, 0.205, 0.2];

export function dunestingerRig(skin: Material): StingerRig {
  const j = buildHumanoid({ skin }, {
    hipY: 0.84, hipW: 0.27, thighL: 0.4, shinL: 0.39, thighR: 0.12, shinR: 0.1, torsoL: 0.62, chestW: 0.36, chestD: 0.26, waistW: 0.24,
    shoulderW: 0.42, upperL: 0.36, foreL: 0.34, upperR: 0.1, foreR: 0.11, handR: 0.14, neckL: 0.02, headR: 0.1,
  });
  // the head juts forward from between the shoulders rather than sitting on top
  j.neck.position.set(0, j.P.torsoL * 0.5 - 0.01, 0.17);
  const tail = [joint(j.hips, 0, 0.09, -0.2)];
  while (tail.length < LINKS.length) tail.push(joint(tail[tail.length - 1], 0, 0, -LINKS[tail.length - 1]));
  return {
    j, jaw: joint(j.head, 0, 0.0, 0.17), pincerL: joint(j.handL, -0.075, -0.25, 0.01), pincerR: joint(j.handR, 0.075, -0.25, 0.01),
    tail, sting: joint(tail[tail.length - 1], 0, 0.14, -LINKS[LINKS.length - 1] - 0.24),
    small: [[1, 0.12], [-1, 0.12], [1, -0.1], [-1, -0.1]].map(([side, z]) => joint(j.hips, side * 0.2, 0.1, z)),
  };
}
