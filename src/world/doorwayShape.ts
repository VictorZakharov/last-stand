// A doorway into a building as data (`Doorway`), what the doorways' cull reads of each (`doorways.ts`): the hall of
// heroes' is `hallPortal.ts`.
import type { Box3, Vec3 } from '../engine/api/index.ts';
import type { Behind } from './behindWalls';

/**
 * A doorway into a building whose walls and roof hide what's beyond them but for what it shows. Its opening stands
 * upright, `half` either way of `sill` along the wall and `high` up from it, the wall's outer face through `sill`;
 * `out` points out of the building, level (a unit vector).
 */
export interface Doorway {
  /** its name, for the lab */
  name: string;
  /** the middle of the opening's foot, in the wall's outer face (m) */
  sill: Vec3;
  /** the way out through it, level and of unit length */
  out: Vec3;
  /** how far either side of its middle the opening reaches, and how high (m) */
  half: number;
  high: number;
  /** the wall's thickness at the doorway (m): an eye in the opening, through the wall, counts as inside */
  depth: number;
  /** the building whole, its walls and roof with it: a part meeting it is never culled from inside (what's merged
   *  spans the village) */
  box: Box3;
  /** between its walls' inner faces, as an eye inside it is told (its height not read) */
  room: Box3;
  /** what lies wholly in this is seen from outside through the doorway alone */
  inside: Box3;
  /** whether its walls and roof are drawn whole now (cut away over the hero, or thinned to a ghost, what's beyond them
   *  shows, and nothing may be culled by the doorway) */
  whole(): boolean;
  /** what its walls and roof stand as now, said for the lab where they aren't whole */
  wallsSaid?(): string;
  /** its other openings, each seen through as the doorway is (the hall's windows: from play, "make hall windows
   *  semi transparent, so they actually show what's outside behind them") */
  windows?: readonly Opening[];
  /** what its walls hide behind them, seen from outside (`behindWalls.ts`: the Trials' ruins behind the hall) */
  behind?: Behind;
}

/** An opening in a building's wall other than its doorway: the middle of its foot in the wall's outer face, the way
 *  out through it (level, of unit length), how far either side of its middle it reaches and how high (m), and the
 *  wall's thickness there, where what it hides of a view from aside is reckoned with. */
export interface Opening { sill: Vec3; out: Vec3; half: number; high: number; thick?: number }
