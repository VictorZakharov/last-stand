// The library's tower as it's laid out, read by its walls and gallery (libraryTower.ts), its stair (libraryStair.ts)
// and its life (libraryGalleryLive.ts): its eight faces, its two doorways, its stair's turns, its floors' heights.
import { Vec3 } from '../engine/api/index.ts';
import { HOUSES } from '../data/houses';
import { LIBRARY_GALLERY, LIBRARY_TOWER } from '../data/houses/library';
import type { Arch } from './dressedStone';

export const T = LIBRARY_TOWER;
const { top } = LIBRARY_GALLERY;
/** what the tower's eight faces are named by, each cut away as the eye is past it (`faceTurn`) */
export const faceName = (k: number): string => `library tower face ${k}`;
export const SIDES = 8, STEP = (Math.PI * 2) / SIDES, FACE = 2 * T.out * Math.tan(STEP / 2);
/** which way face `k` looks out (rad about y, 0 toward the front, +z; on toward the east) */
export const faceTurn = (k: number): number => k * STEP;
/** its faces within the room: the east's whole, the arch's to the room's middle, the way out onto the gallery */
export const EAST = 2, ARCH = 3, OUT = 4;
/** those three, and how far a face goes each way along itself (m): seen through where one hides the hero */
export const WITHIN = [EAST, ARCH, OUT] as const, FACE_HALF = FACE / 2;
/** the stair: the turn its first step begins at and its last ends at (rad, from the east on toward the front and round by the
 *  west), its steps, its post's radius and how far out its rope and its walkers go (m) */
export const WINDING = { from: 0.12, to: (225 / 180) * Math.PI, steps: 15, post: 0.2, out: T.out * 0.97 };
/** the landing at its head goes on to this turn, where a rail and the closet's boards under it stand: the corner between
 *  the arch's face and the way out's. Past it the boards ended in the arch's opening, 12 cm from its jamb, and the room
 *  showed through between (#1795) */
export const LANDING = (292.5 / 180) * Math.PI;
export const RISE = top / WINDING.steps, TURN = (WINDING.to - WINDING.from) / WINDING.steps;
/** a wall's thickness (m) */
export const STONE = 0.3;
/** the arch into the stair's foot and the way out onto the gallery: half as wide, as high to its point (m), and how its
 *  curve is struck (`Arch.lean`: a little pointed, a man's height clear a step to either side of its middle) */
export const DOORWAY = { half: 0.78, high: 2.55 }, GATE = { half: 0.62, high: 2.35 }, LEAN = 1.3;

/** (x, z)'s turn round the tower's middle (rad, 0 to a whole turn, from the east on toward the front), and how far out. */
export function round(x: number, z: number): { turn: number; out: number } {
  const dx = x - T.x, dz = z - T.z, turn = Math.atan2(dz, dx);
  return { turn: turn < 0 ? turn + Math.PI * 2 : turn, out: Math.hypot(dx, dz) };
}
/** the point `out` from the tower's middle at `turn` */
export const spot = (turn: number, out: number, y = 0): Vec3 => new Vec3(T.x + Math.cos(turn) * out, y, T.z + Math.sin(turn) * out);
/** how far out the tower's wall is at `turn` (m): its faces are flat, its corners further out than their middles */
export const wallAt = (turn: number): number => T.out / Math.cos(turn - Math.round(turn / STEP) * STEP);
/** whether (x, z) is within the tower's faces, or nearer than `near` to one from outside (m) */
export function inTower(x: number, z: number, near = 0): boolean {
  for (let k = 0; k < SIDES; k++) {
    if ((x - T.x) * Math.sin(faceTurn(k)) + (z - T.z) * Math.cos(faceTurn(k)) > T.out + near) return false;
  }
  return true;
}

/** The height of the floor at (x, z): the gallery's (`up`) or the room's under it, the winding stair's steps on both. */
export function libraryFloorAt(x: number, z: number, up: boolean): number {
  if (!inTower(x, z)) return up ? top : 0;
  const { turn } = round(x, z);
  // (the closet under the landing is shut: no one stands in it)
  if (turn > WINDING.to && turn < LANDING) return top;
  if (turn < WINDING.from || turn > WINDING.to) return up && turn > Math.PI ? top : 0;
  return Math.min(top, libraryStepAt(turn));
}
/** how high the stair's step at `turn` round the tower is (m) */
export const libraryStepAt = (turn: number): number => (Math.floor((turn - WINDING.from) / TURN) + 1) * RISE;

/** the middle of the way out onto the gallery (x): its face's part within the room */
export const gateX = (): number => (-HOUSES.library.half[0] + 0.06 + T.x + FACE / 2) / 2;
/** a doorway `half` wide and `high` to its point, its foot at `foot` */
export const doorArch = ({ half, high }: { half: number; high: number }, foot = 0): Arch =>
  ({ half, spring: foot + high - half * Math.sqrt(2 * LEAN - 1), lean: LEAN });
/** how high the middle of the rose window at the gallery's west end is (m) */
export const ROSE = 4.85;
