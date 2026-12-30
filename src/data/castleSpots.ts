// Where a click on Highwarden's large map sends him (world/castle/map/sheet.ts): the spot of the castle that's seen under it, with the
// keep's roof on or one of its floors laid open. Pure, so tools/castle/test/castleSpots.test.ts reads it with no game.
import type { Destination } from './doorWays.ts';
import { GARDEN_LINE } from './castleGarden.ts';
import { HALL, UPPER } from './castleKeep.ts';
import { ALOFT_FROM, insideRing, KEEP, KEEP_ROOF, walkAt, type Spot } from './castlePlan.ts';
import { roofAt } from './castleRoof.ts';

/** A level of the keep: the roof seen from over it, or the floor laid open. */
export type KeepLevel = 'roof' | 'second' | 'first' | 'ground' | 'cellars';

/** Whether (x, z) lies inside the outline `points`. */
function inOutline(points: readonly Spot[], x: number, z: number): boolean {
  let inside = false;
  for (let nth = 0, before = points.length - 1; nth < points.length; before = nth++) {
    const [oneX, oneZ] = points[nth], [otherX, otherZ] = points[before];
    if ((oneZ > z) !== (otherZ > z) && x < ((otherX - oneX) * (z - oneZ)) / (otherZ - oneZ) + oneX) inside = !inside;
  }
  return inside;
}

/** Whether (x, z) from the keep's middle is over it: its walls or a turret. */
const overKeep = (x: number, z: number): boolean => (Math.abs(x) <= KEEP.half && Math.abs(z) <= KEEP.deep)
  || Math.hypot(Math.abs(x) - KEEP.turret.x, Math.abs(z) - KEEP.turret.z) <= KEEP.turret.r;

/** Whether the hall is looked down into there from its galleries. */
const overHall = (x: number, z: number): boolean =>
  z < UPPER.north ? Math.abs(x) < HALL.half : z < UPPER.bridge[0] && Math.abs(x) < UPPER.edge;

/** The keep's floor `level` at (x, z) from its middle, in the metres of the place it's in. */
function onFloor(level: Exclude<KeepLevel, 'roof'>, x: number, z: number): Destination {
  if (level === 'second') return { room: 'castleHigh', x, z, floor: 0 };
  if (level === 'cellars') return { room: 'castleCellars', x, z, floor: 0 };
  return { room: 'castleKeep', x, z, floor: level === 'first' && !overHall(x, z) ? UPPER.top : 0 };
}

/** The keep's roof at (left, out) from its middle, in the ward's metres. A coned turret is none of what he walks up there: the walk's
 *  corner by it is, to come as near as it goes. (Its own spot was on no roof, so he was sent for it out into the ward.) */
function roofSpot(left: number, out: number): Destination {
  const held = roofAt(KEEP.x + left, KEEP.z + out) === null;
  const x = KEEP.x + (held ? within(left, KEEP.half) : left), z = KEEP.z + (held ? within(out, KEEP.deep) : out);
  return { room: 'castle', x, z, floor: roofAt(x, z) ?? KEEP_ROOF };
}
const within = (at: number, most: number): number => Math.min(most, Math.max(-most, at));

/** The spot at (x, z) of the ward with the keep's `level` shown: the walls' walk where that's what is seen there, the keep's own
 *  floor, or the ground. Null outside the walls. */
export function castleSpot(level: KeepLevel, x: number, z: number): Destination | null {
  const [left, out] = [x - KEEP.x, z - KEEP.z];
  if (overKeep(left, out)) return level === 'roof' ? roofSpot(left, out) : onFloor(level, left, out);
  const walk = walkAt(x, z);
  if (walk !== null && walk > ALOFT_FROM) return { room: 'castle', x, z, floor: walk };
  return insideRing(x, z) || inOutline(GARDEN_LINE, x, z) ? { room: 'castle', x, z, floor: 0 } : null;
}
