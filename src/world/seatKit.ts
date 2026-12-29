// What a seat is, how each kind is made (a log's or a bench's along its length, a stone's, a stool's, a chair's, a
// fire's floor) and where its top stands as drawn, apart from world/seats.ts, which finds the seats pointed at and
// sat on as the game runs (the players, the arena). A room's builder loads this, and a worker may build a room
// (#1506): it names nothing of the page.
import { type Hit, type Node, Raycaster, Vec3 } from '../engine/api/index.ts';
import type { Obstacle } from '../types';
import type { OutlineTarget } from '../ui/overlay/outline';
import { groundHeight } from './ground';

/** how far off a bed's edge he stands to lie down on it (m) */
export const SLEEPER_FOOT = 0.46;

/** A seat: the line a body sits along (a stone's a point, both ends the same), how far off that line it sits, the
 *  circles that keep bodies off it and what is drawn of it (its top, where a body sits, is met from above); a fire's
 *  (`ground`) is sat round on the floor, facing it. */
export interface Seat {
  ax: number; az: number; bx: number; bz: number;
  sit: number;
  circles: Obstacle[];
  meshes: Node[];
  /** what's outlined as the cursor points at it, and what the cursor's ray meets of it (`seatPointed`) */
  outline: OutlineTarget[];
  ground?: boolean;
  /** Can be used directly by tapping or clicking the seat. */
  tap?: boolean;
  /** Pull the stool out to play. Its cushion is still under the keyboard at approach. */
  piano?: boolean;
  /** Height of a padded seat above its floor and the usable span between bolsters. */
  cushion?: { height: number; left: number; right: number };
  /** Quilt height above the floor. The headboard is at local +X. */
  bed?: number;
  /** a bed's: how far its long side stands out from its line (m), for the gear he leans on it (its circles' own reach unless
   *  given: a row of small circles round a narrow bed says nothing of its side, and a wand leaned there hung over his shins) */
  side?: number;
  /** A movable stool belongs to its own floor, even directly above another seat. */
  floor?: number;
  /** Index of a permanent Wordwatch chair. Extra chairs are assigned at the table. */
  wordwatch?: number;
  /** Follow the floor route all the way to a movable stool's marked approach. */
  stool?: boolean;
  /** how near its circles a hero comes to sit (m: `SEAT.near` unless given; an armchair's one circle round its arms
   *  and back stood his feet 0.7 m out from its cushion) */
  near?: number;
  /** how far from its circles he may stand for it to be pointed at, outlined and sat on by E (m, to his middle:
   *  `SIT.reach` from where the cursor meets it unless given; the library's armchair is sat in from beside it alone,
   *  from Kenneth: its "E Sit" showed from the rug 1.5 to 2 m off) */
  reach?: number;
  /** a chair's: the one way a body sat on it faces (a unit vector on the floor), whichever side he comes from */
  faces?: { x: number; z: number };
  /** a bed's: the one side it's got into from, 1 the way it `faces` and -1 the other, where its other side is against a
   *  partition (he was sent at the partition from the room behind it); the side he comes from unless given */
  into?: 1 | -1;
  /** how far out from its line his feet stand to sit (m: past its circles by `nearOf` unless given): a stool at a
   *  table, the table one of its circles, sat on with his feet at the table's edge */
  feet?: number;
  /** Come to the open side, draw the chair out, sit and pull in. */
  entry?: { x: number; z: number; slide?: Node; rail?: number; knobs?: Knobs; via?: readonly [number, number] };
  reserved?: boolean;
}

/** The knobs on the posts of a chair's back: how far out from its middle, and how high over its rail (m). */
export interface Knobs {
  across: number;
  high: number;
}

/** Whether a seat is a stool or a chair, sat on at one spot (a bench's or a log's runs along it). */
export const onOneSpot = (s: Seat): boolean => s.ax === s.bx && s.az === s.bz;

/** A seat's own circles on the floor, without its table's: a stool at a table has the table as one of its circles too,
 *  to be sat on with his feet at the table's edge. */
export const ownCircles = (s: Seat): Obstacle[] => (onOneSpot(s)
  ? s.circles.filter((o) => Math.hypot(o.x - s.ax, o.z - s.az) < OWN_NEAR) : s.circles);
/** how near a stool's spot its own circle's middle is (m) */
const OWN_NEAR = 0.1;

/** How near a seat's circles a hero comes to sit (m). */
export const nearOf = (s: Seat): number => s.near ?? SEAT.near;

/** Where on a seat a hero sits: his hips come down over (`x`, `z`), his feet stay where he stood to sit (`fx`, `fz`),
 *  he faces `yaw` (away from it), his hips' pivot `hip` over the floor and his feet `foot` ahead of it (m). */
export interface SeatSpot { seat: Seat; x: number; z: number; fx: number; fz: number; yaw: number; hip: number; foot: number }

/** A seat's circles a hero is let nearer than his radius (`resolveProps`): walking up to sit and leaving it after. */
export interface Relaxed { circles: readonly Obstacle[]; r: number }

export const SEAT = {
  /** the tops a body sits on (m): lower is a step, higher a ledge */
  low: 0.45, high: 0.95,
  /** the hips' pivot over the seat's top (m): the thighs' and the seat of the clothes' depth under it */
  hipOver: 0.11,
  /** how near the seat's circles a hero comes to sit (m, his body's own depth): at his radius he stood a metre off */
  near: 0.25,
  /** sat on the floor by a fire: the hips' pivot over the floor, and the feet ahead of it, the knees up (m) */
  // (`further`: how much further from a fire he sits with a two-hander to lay by him, its blade out of the flames,
  // and `nearer` with one-handers, held before him into them as he got up)
  ground: { hip: 0.13, foot: 0.62, further: 0.8, nearer: 0.35 },
  /** where a sat body is, out from the seat's line (m): on a seat, his legs past where he sits; on the floor, his
   *  feet before where they stand and his back behind his hips */
  body: { legs: 0.6, feet: 0.15, back: 0.35 },
};

const _ray = new Raycaster(), _from = new Vec3(), _down = new Vec3(0, -1, 0);
const _hits: Hit[] = [];

/** A log's or a column's seat: along its middle `half` either way of (`x`, `z`) on its axis turned `yaw`. */
export function lengthSeat(x: number, z: number, yaw: number, half: number, sit: number, circles: Obstacle[],
  meshes: Node[], outline: OutlineTarget[] = meshes.map((root) => ({ root }))): Seat {
  const ux = Math.cos(yaw) * half, uz = -Math.sin(yaw) * half;
  return { ax: x - ux, az: z - uz, bx: x + ux, bz: z + uz, sit, circles, meshes, outline };
}

/** A stone's seat: its rim `sit` from its middle. */
export function stoneSeat(o: Obstacle, sit: number, meshes: Node[], outline: OutlineTarget[]): Seat {
  return { ax: o.x, az: o.z, bx: o.x, bz: o.z, sit, circles: [o], meshes, outline };
}

/** A stool's seat: its top's middle, `r` round, its circle its own (a room's stools are walked past as they stand,
 *  none among its obstacles). */
export function stoolSeat(x: number, z: number, r: number, meshes: Node[], outline: OutlineTarget[]): Seat {
  const o: Obstacle = { x, z, r, h: 0.5 };
  return { ax: x, az: z, bx: x, bz: z, sit: 0.03, circles: [o], meshes, outline };
}

/** A chair's seat: sat on facing `yaw` alone, its hips `sit` ahead of its circle's middle, a hero coming `near` its
 *  circle to sit, and pointed at from within `reach` of it alone if given (`Seat.reach`). */
export function chairSeat(o: Obstacle, yaw: number, sit: number, near: number, meshes: Node[],
  outline: OutlineTarget[], reach?: number): Seat {
  const faces = { x: Math.sin(yaw), z: Math.cos(yaw) };
  return { ax: o.x, az: o.z, bx: o.x, bz: o.z, sit, circles: [o], meshes, outline, near, faces, reach };
}

/** how much further from a fire's stones than from a seat he keeps his feet (m): as near, an axe held as he always
 *  holds it was in the flames as he stood up */
const FIRE_CLEAR = 0.25;

/** A fire's seat: the floor round it, his feet a step off its stones (from the owner: "it should be
 *  also possible to sit near fire after idle... just on the ground"). */
export function fireSeat(o: Obstacle, outline: OutlineTarget[]): Seat {
  const sit = o.r + SEAT.near + FIRE_CLEAR + SEAT.ground.foot;
  return { ax: o.x, az: o.z, bx: o.x, bz: o.z, sit, circles: [o], meshes: [], outline, ground: true };
}

/** The seat's top over (`x`, `z`) as drawn (m), or -Infinity where none of it is (a fire's, the floor). */
export function seatTopAt(s: Seat, x: number, z: number): number {
  if (s.ground) return groundHeight(x, z);
  if (s.cushion) return (s.floor ?? 0) + s.cushion.height;
  return topOf(s.meshes, false, s.floor ?? 0, x, z);
}

/** The top of all that's drawn of the seat there: a log's moss and the ledges out of its side too, which he doesn't sit
 *  on but his gear leans against. */
export function drawnTopAt(s: Seat, x: number, z: number): number {
  const whole = s.outline.filter(({ instance }) => instance === undefined).map(({ root }) => root);
  return Math.max(seatTopAt(s, x, z), topOf(whole, true, s.floor ?? 0, x, z));
}

/** The highest of `nodes` over (`x`, `z`), what hangs from them too if `under`, in a room whose floor is at `floor`. */
function topOf(nodes: readonly Node[], under: boolean, floor: number, x: number, z: number): number {
  _ray.set(_from.set(x, 3 + floor, z), _down);
  _ray.far = 3;
  let top = -Infinity;
  for (const node of nodes) {
    node.updateWorldMatrix(true, false);
    _hits.length = 0;
    _ray.intersectObject(node, under, _hits);
    for (const hit of _hits) top = Math.max(top, hit.point.y);
  }
  return top;
}
