// The joints of the Trials' two guardians, the Deepstone Guardian and the Stone Sentinel (one build at two sizes): the
// humanoid rig in their proportions, and a joint for each part that moves of its own: the shutters over the lantern,
// the tassets and tabards, the lanterns at its belt, the stone a Sentinel hurls. What the fight and the lab read is
// here: the joints' names, places and lengths stay.
import type { Material, Node } from '../../../../../engine/api/index.ts';
import { buildHumanoid, joint, type Joints } from '../../../rig';

export type Guardian = 'deepstone' | 'sentinel';

/** where the Guardian's belt lanterns hang from (rig units, its left; mirrored for its right): outside its tassets'
 *  backs, inside its arms' swing, and how far they swing with its walk (rad) */
export const LANTERN_HANG = { x: 0.355, y: -0.02, z: -0.11, swing: 0.22, size: 1.35 };
/** how far before and behind the hips its tabards hang (rig units) */
export const TABARD_OFF = { front: 0.255, back: 0.235 };
/** how wide the front tabard is (rig units): between the thighs, whose plates' fronts stand 0.12 out at its middle;
 *  at 0.27 it lay over both thighs, and a raised thigh came through it */
export const FRONT_WIDE = 0.15;
export const BACK_WIDE = 0.27 * 1.05;
/** how long its tabards are, before and behind */
export const TABARDS: Record<Guardian, { front: number; back: number }> = {
  deepstone: { front: 0.21, back: 0.41 }, sentinel: { front: 0.44, back: 0.36 },
};
/** the middle of the lantern in its chest */
export const LANTERN = { y: 0.14, z: 0.3 };

export interface GuardianRig {
  j: Joints;
  tassets: [Node, Node];
  front: Node;
  back: Node;
  /** the lantern's two shutters, its left and its right */
  shutters: [Node, Node];
  /** the lanterns at the Guardian's belt */
  lanterns: Node[];
  /** the stone in a Sentinel's fist */
  held: Node | null;
}

export function guardianRig(kind: Guardian, skin: Material): GuardianRig {
  const j = buildHumanoid({ skin }, {
    hipY: 0.9, hipW: 0.2, torsoL: 0.6, chestW: 0.3, chestD: 0.24, waistW: 0.18, shoulderW: 0.38,
    upperL: 0.34, foreL: 0.34, neckL: 0.05, headR: 0.1,
  });
  /** (named for the lab, which reads the legs through them: `trialWalkClip.ts`) */
  const named = (name: string, x: number, y: number, z: number): Node => {
    const at = joint(j.hips, x, y, z);
    at.name = name;
    return at;
  };
  const deepstone = kind === 'deepstone';
  return {
    j,
    tassets: [named('tassetL', 0.13, -0.04, 0.02), named('tassetR', -0.13, -0.04, 0.02)],
    // (hung off the belt's face, clear of the thighs' plates: at 0.215 the front one lay on them stood still, and a
    // raised thigh came through its top, round 18)
    front: named('tabardFront', 0, -0.04, TABARD_OFF.front),
    back: named('tabardBack', 0, -0.04, -TABARD_OFF.back),
    shutters: [joint(j.chest, 0.004, LANTERN.y, LANTERN.z), joint(j.chest, -0.004, LANTERN.y, LANTERN.z)],
    lanterns: deepstone ? [1, -1].map((side) => {
      const hang = joint(j.hips, side * LANTERN_HANG.x, LANTERN_HANG.y, LANTERN_HANG.z);
      hang.scale.setScalar(LANTERN_HANG.size);
      return hang;
    }) : [],
    held: deepstone ? null : joint(j.handR, 0, -0.17, 0.05),
  };
}
