// What each watchtower looks out on (data/watchtowers.ts), past the palisade: the wood is left open before it, and
// something of its own stands out there (world/places/vistas.ts). From Victor's review of the towers, of a platform
// with trees on every side: "can't see anything".
import type { Spot } from './village';
import { TOWERS, type Tower, type TowerId } from './watchtowers';

/** the sight a tower keeps open: half its width (rad), how near its middle a trunk is left out all round, and how far
 *  out it runs (m) */
export const SIGHT = { half: 0.72, near: 5, far: 60 } as const;

/** What stands out before each tower, and how far from it (m). */
export type Vista = 'arches' | 'keep' | 'lake' | 'mill';
export const VISTAS: Record<TowerId, { what: Vista; out: number }> = {
  eastWatch: { what: 'lake', out: 44 },
  northWatch: { what: 'keep', out: 46 },
  southWatch: { what: 'mill', out: 42 },
  westWatch: { what: 'arches', out: 46 },
};

/** The village's own trees that stand in each (x, z in its frame, m, and how high). */
export const VISTA_TREES: Record<Vista, readonly [x: number, z: number, high: number][]> = {
  arches: [[-19, -8, 11], [-24, 1, 9], [21, 6, 9], [26, -6, 12], [2, -26, 9]],
  keep: [[-14, 1, 9], [-19, -5, 12], [18, -5, 10], [23, 3, 8]],
  lake: [[-24, -15, 11], [-29, -4, 9], [25, -14, 10], [30, -2, 12]],
  mill: [[-14, -8, 10], [-20, -3, 8], [17, -9, 11], [24, -2, 9]],
};

/** A place (x, z) of what `tower` looks out on, in the village's frame. */
export function inVista(tower: Tower, [x, z]: readonly [number, number]): Spot {
  const { out } = VISTAS[tower.id], c = Math.cos(tower.turn), s = Math.sin(tower.turn);
  return [tower.x - s * out + x * c + z * s, tower.z - c * out - x * s + z * c];
}

/** Whether a tree at (x, z) would stand in what a watchtower looks out on. */
export function inSight(x: number, z: number): boolean {
  return TOWERS.some((tower) => {
    const dx = x - tower.x, dz = z - tower.z, far = Math.hypot(dx, dz);
    if (far < SIGHT.near) return true;
    // (it looks out the way its ladder doesn't face)
    const ahead = -(dx * Math.sin(tower.turn) + dz * Math.cos(tower.turn)) / far;
    return far < SIGHT.far && ahead > Math.cos(SIGHT.half);
  });
}
