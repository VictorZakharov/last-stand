// Where a hero can walk in a house's room, from where he comes in at its
// door: the room's floor in cells of 5 cm, a cell
// free where a hero's circle (`HERO_R`) stands inside the walls and off every obstacle's circle, filled out from the
// door's cell (eight ways round each). A place is reachable when its cell was filled; its way there is the fill's own,
// cell by cell back to the door. Pure numbers on the room's data and
// obstacles, read by `lab decor` (every curio's buying
// place in Odo's shop, the records' round table): standing clear of the obstacles alone said nothing of a place walled
// off behind them (from play, Kenneth's: "the hero can't get round the right back table to reach the item behind it").
import { ENTER_IN } from '../../../src/data/houses';
import type { Obstacle } from '../../../src/types';

/** a hero's body's radius on the floor (m), as the shop's buying places are kept clear by */
export const HERO_R = 0.25;
/** the fill's cell (m) */
const CELL = 0.05;
/** the eight steps round a cell */
const STEPS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const;

/** A room's floor filled from its door. */
export interface Walked {
  /** whether a hero standing at (x, z) got there from the door */
  reaches(x: number, z: number): boolean;
  /** the way from the door to (x, z), a point a cell; none when it can't be reached */
  wayTo(x: number, z: number): [number, number][] | null;
  /** the share of the room's floor a hero's middle can reach */
  share: number;
}

/** The room `half` wide and deep (its middle at the origin, its door in the front wall, +z) filled from the door's
 *  inside (`ENTER_IN` in from the front wall) past `obstacles`. */
export function walkFromDoor(half: readonly [number, number], obstacles: readonly Obstacle[]): Walked {
  const [hx, hz] = half;
  const nx = Math.ceil(hx * 2 / CELL), nz = Math.ceil(hz * 2 / CELL);
  const xOf = (i: number) => -hx + (i + 0.5) * CELL, zOf = (j: number) => -hz + (j + 0.5) * CELL;
  const iOf = (x: number) => Math.min(nx - 1, Math.max(0, Math.floor((x + hx) / CELL)));
  const jOf = (z: number) => Math.min(nz - 1, Math.max(0, Math.floor((z + hz) / CELL)));
  const free = (i: number, j: number): boolean => {
    const x = xOf(i), z = zOf(j);
    if (Math.abs(x) > hx - HERO_R || Math.abs(z) > hz - HERO_R) return false;
    return !obstacles.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + HERO_R);
  };
  // (each cell's step back toward the door: -1 not reached, the door's cell its own)
  const from = new Int32Array(nx * nz).fill(-1);
  const door = iOf(0) + jOf(hz - ENTER_IN) * nx;
  const queue = [door];
  from[door] = door;
  let filled = 0, open = 0;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) if (free(i, j)) open++;
  while (queue.length) {
    const at = queue.shift()!;
    filled++;
    const i = at % nx, j = (at / nx) | 0;
    for (const [di, dj] of STEPS) {
      const ni = i + di, nj = j + dj;
      if (ni < 0 || nj < 0 || ni >= nx || nj >= nz) continue;
      const next = ni + nj * nx;
      // (a diagonal step only where both cells beside it are free: never between two circles' corners)
      if (from[next] >= 0 || !free(ni, nj) || (di && dj && (!free(i + di, j) || !free(i, j + dj)))) continue;
      from[next] = at;
      queue.push(next);
    }
  }
  const cellOf = (x: number, z: number) => iOf(x) + jOf(z) * nx;
  return {
    reaches: (x, z) => from[cellOf(x, z)] >= 0,
    wayTo: (x, z) => {
      let at = cellOf(x, z);
      if (from[at] < 0) return null;
      const way: [number, number][] = [];
      while (from[at] !== at) {
        way.push([xOf(at % nx), zOf((at / nx) | 0)]);
        at = from[at];
      }
      way.push([xOf(at % nx), zOf((at / nx) | 0)]);
      return way.reverse();
    },
    share: open ? filled / open : 0,
  };
}
