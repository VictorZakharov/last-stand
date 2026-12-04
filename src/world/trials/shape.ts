// The stone chamber's shape (world/houses/trials.ts builds it; data/houses/trials.ts its size and the stone's place):
// an island of rock standing in a great cavern, its edge broken into crevices and dropping sheer to dark water far
// below, the cavern's walls far off and broken, its roof lost high in the dark. Only the front of the island meets the
// cavern's rock, where the way up comes down. Pure numbers and the functions that read them, so the cavern, the floor,
// the guard round the edge and the lab read one shape. Angles are about y in the chamber's frame: 0 faces +z (the way
// up), π/2 +x.
import { valueNoise3 } from '../../core/patterns';
import { HOUSES } from '../../data/houses';
import { STONE } from '../../data/houses/trials';

/** the island's half reach along z (its front, the way up's foot, at +z) */
export const FRONT_Z = HOUSES.trials.half[1];
/** how far the island reaches round its back and sides (m), and at its front where it runs under the cavern's rock;
 *  how far round the front the rock meets it (rad either side of +z) and over how much more it eases out */
export const ISLAND = { far: 14.6, front: 17.6, frontHalf: 0.55, ease: 0.32 };
/** how far down the water lies (m under the floor), how high the roof stands over the middle (m), and how far up the
 *  cavern's walls rise before they lean in to it */
export const DROP = 58, ROOF = 46, WALLS_TO = 31;
/** the cleft in the roof over the stone that the shaft of light comes down through: how far round it opens (m) and
 *  how far up into the rock it runs over the roof (m), the light's crack at its head */
export const OPENING = { round: 3.4, rise: 12 };
/** the cavern's rock: how far it stands at the front (the way up's face) and round the rest (m, before its lumps) */
export const CAVERN = { front: 16.7, far: 47 };
/** the way up: its mouth's half width (rad round the middle, at the front), how high it is (m), how deep it runs in */
export const WAY = { half: 0.15, high: 4.6, deep: 4.2 };
/** the crevices cut into the island's edge: each its way (rad), its half width there (rad) and how far in it cuts (m) */
const CREVICES: readonly (readonly [number, number, number])[] = [
  [1.95, 0.075, 4.6], [-2.35, 0.09, 5.2], [3.02, 0.06, 3.6], [-1.25, 0.05, 2.8], [1.05, 0.045, 2.4],
];
/** how far in from the edge a body is kept (m): the drop stays plain beside him and he can't step off it */
export const GUARD_IN = 0.8;
/** the nearest the front's guard lets him come to the way up's face (m short of `FRONT_Z`) */
const FRONT_KEEP = 0.35;

/** `a` brought into (-π, π] */
export const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
/** 0 below `from`, 1 above `to`, eased between */
export const ease = (from: number, to: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/** How much of the front the way `a` is (1 where the cavern's rock meets the island, 0 round its open sides). */
export function frontOf(a: number): number {
  const d = Math.abs(wrap(a));
  return 1 - ease(ISLAND.frontHalf, ISLAND.frontHalf + ISLAND.ease, d);
}

/** How far the island's floor reaches the way `a` (m): its broken rim, the crevices cut into it. */
export function islandReach(a: number): number {
  const c = Math.cos(a), s = Math.sin(a);
  const lumps = valueNoise3(c * 1.7, s * 1.7, 0.3, 211) - 0.5, chips = valueNoise3(c * 6, s * 6, 1.7, 212) - 0.5;
  let r = ISLAND.far * (1 + 0.16 * lumps) + 0.7 * chips;
  for (const [at, half, deep] of CREVICES) {
    const d = Math.abs(wrap(a - at));
    if (d < half) r -= deep * (1 - (d / half) ** 2) ** 1.4;
  }
  const front = frontOf(a);
  return r * (1 - front) + ISLAND.front * front;
}

/** How far out a body may go the way `a` (m): short of the rim by `GUARD_IN`, and short of the way up's face. */
export function guardReach(a: number): number {
  // (the rim's nearest over a little way either side: a crevice is kept off whole, its sides no sharp notch to walk into)
  let near = Infinity;
  for (let k = -3; k <= 3; k++) near = Math.min(near, islandReach(a + k * 0.03));
  const rim = near - GUARD_IN, c = Math.cos(a);
  return c > 0.05 ? Math.min(rim, (FRONT_Z - FRONT_KEEP) / c) : rim;
}

/** How far the cavern's rock stands the way `a` at its foot (m), before its lumps. */
export function cavernReach(a: number): number {
  const d = Math.abs(wrap(a)), open = ease(0.42, 1.3, d);
  return CAVERN.front + (CAVERN.far - CAVERN.front) * open;
}

/** Whether (x, z) is where the island keeps its floor clear: the stone's pedestal and the way in from the way up. */
export function keptClear(x: number, z: number, room: number): boolean {
  return Math.hypot(x - STONE.x, z - STONE.z) < 3.2 + room || (z > STONE.z + 2 && Math.abs(x) < 2.6 + room);
}
