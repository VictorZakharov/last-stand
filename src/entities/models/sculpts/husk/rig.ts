// The Hollow Husk's joints: the humanoid rig in its own proportions, and those of its own. Apart from its pieces, which the
// fight's server never loads (headless/swap/entities/models/form/lay.ts).
import { type Material, type Node, type Vec3Tuple } from '../../../../engine/api/index.ts';
import { buildHumanoid, joint, type Joints } from '../../rig';

/** where the face (laid round its mouth, a man's in metres) sits on the head's joint, and how large */
export const FACE_AT: Vec3Tuple = [0, 0.046, 0.004];
export const FACE_SIZE = 1.26;
export const onHead = ([x, y, z]: Vec3Tuple): Vec3Tuple => [FACE_AT[0] + x * FACE_SIZE, FACE_AT[1] + y * FACE_SIZE, FACE_AT[2] + z * FACE_SIZE];
/** the jaw's hinge, in the face's own space, and on the head's joint */
export const HINGE: Vec3Tuple = [0, 0.032, -0.02];
const JAW_AT: Vec3Tuple = onHead(HINGE);

/** its joints: the rig's, its jaw's, the chain's links, and those its cloth sways on (`strips`: the shroud's three from
 *  its right to its left, the loincloth's two) */
export interface HuskRig { j: Joints; jaw: Node; chain: Node[]; strips: Node[] }

/** how high the rope lies on the hips' joint, and how wide, how far ahead and behind it reaches (m) */
export const ROPE = { y: 0.036, wide: 0.158, ahead: 0.098, behind: 0.112 };

export function huskRig(skin: Material): HuskRig {
  const j = buildHumanoid({ skin }, {
    hipY: 0.98, thighR: 0.07, shinR: 0.055, chestW: 0.19, chestD: 0.12, waistW: 0.12,
    upperL: 0.36, foreL: 0.34, upperR: 0.045, foreR: 0.038, handR: 0.06, headR: 0.11,
  });
  const chain: Node[] = [joint(j.elbowL, 0, -j.P.foreL + 0.035, -0.058)];
  for (let i = 1; i < 4; i++) chain.push(joint(chain[i - 1], 0, -0.055, 0));
  const strips = [-0.11, 0, 0.11].map((x) => joint(j.chest, x, 0.06, -0.13));
  strips.push(joint(j.hips, 0, ROPE.y, ROPE.ahead), joint(j.hips, 0, ROPE.y, -ROPE.behind));
  return { j, jaw: joint(j.head, ...JAW_AT), chain, strips };
}
