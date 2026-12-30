// The ladder from the Hall of Heroes up into its attic: one ladder, drawn in the hall and again in the attic (its last
// rungs coming up through the hatch), climbed rung by rung (entities/climbPose.ts, game/ladderClimb.ts). It leans away
// from the front wall, so whoever climbs it has the wall at his back and steps off into the attic's length.
// (Numbers of its own, not village.ts's: that file reads every place and house, and these are two of them. The lab's
// `attic` holds them to the hall's.)
import type { Ladder } from '../entities/climbPose';

/** a rung's half height (m): what a hand closes round */
export const RUNG = 0.02;

/** the hall's boards over the square and the attic's over the hall's (m: village.ts `TERRACE.high`, `HALL.wallHigh`),
 *  and where the attic's own middle stands in the hall's frame (z) */
export const HALL_FLOOR = 1.6, ATTIC_FLOOR = 6.47, ATTIC_MIDDLE = -21.2;

const lean = 0.14;
/** the ladder in the hall: `top` along its rails where the attic's boards are, on the rungs' own spacing */
export const HALL_LADDER: Ladder = {
  x: 1.15, y: HALL_FLOOR, z: -16.2, facing: Math.PI, lean,
  rung: 0.33, first: ATTIC_FLOOR / Math.cos(lean) - 19 * 0.33, top: ATTIC_FLOOR / Math.cos(lean), rail: 0.3, over: 0.95,
};

/** where the ladder's rungs pass the attic's boards, in the attic's own frame (z): the hatch's far edge, and the
 *  hatch: its half width, and how far back over the climber it opens (m) */
export const HATCH = {
  x: HALL_LADDER.x, z: HALL_LADDER.z - ATTIC_MIDDLE - Math.tan(lean) * ATTIC_FLOOR, half: 0.52, back: 1.12,
};
