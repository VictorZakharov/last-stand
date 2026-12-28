// Highwarden's ground asked about, a blade of grass at a time (some 100,000 times as the place opens): whether a spot is
// inside an outline and how far in, and whether something stands on it. Every outline's sides and every circle are kept as
// plain numbers: asked of the lists themselves they were 3 s of the ward's opening.
import type { Obstacle } from '../../types.ts';

/** a line over the ground, its spots in turn; shut, its last spot leads to its first */
export type Line = readonly (readonly [number, number])[];

/** an outline's sides, four numbers each (its start and its end), and the box round them */
interface Sides { ends: Float64Array; x0: number; x1: number; z0: number; z1: number }

/** what an outline's box is let out by (m), as a crossing on its edge is worked out to the last bit alone */
const SLACK = 1e-6;

const KEPT = new WeakMap<Line, Sides>();

/** `outline`'s sides, taken once. */
function sidesOf(outline: Line): Sides {
  let sides = KEPT.get(outline);
  if (sides) return sides;
  const ends = new Float64Array(outline.length * 4);
  sides = { ends, x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity };
  for (let k = 0; k < outline.length; k++) {
    const [ax, az] = outline[k];
    const [bx, bz] = outline[(k + 1) % outline.length];
    ends.set([ax, az, bx, bz], k * 4);
    sides.x0 = Math.min(sides.x0, ax - SLACK);
    sides.x1 = Math.max(sides.x1, ax + SLACK);
    sides.z0 = Math.min(sides.z0, az - SLACK);
    sides.z1 = Math.max(sides.z1, az + SLACK);
  }
  KEPT.set(outline, sides);
  return sides;
}

/** Whether (x, z) is inside `outline`. */
export function within(outline: Line, x: number, z: number): boolean {
  const { ends, x0, x1, z0, z1 } = sidesOf(outline);
  if (x < x0 || x > x1 || z < z0 || z > z1) return false;
  let inside = false;
  for (let k = 0; k < ends.length; k += 4) {
    const az = ends[k + 1], bz = ends[k + 3];
    if (az > z === bz > z) continue;
    const ax = ends[k];
    if (x < ((ends[k + 2] - ax) * (z - az)) / (bz - az) + ax) inside = !inside;
  }
  return inside;
}

/** How far inside `outline` (x, z) is (m), or less than 0 outside it. */
export function depthIn(outline: Line, x: number, z: number): number {
  const { ends } = sidesOf(outline);
  let near = Infinity;
  for (let k = 0; k < ends.length; k += 4) {
    const ax = ends[k], az = ends[k + 1];
    const dx = ends[k + 2] - ax, dz = ends[k + 3] - az;
    const along = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    const offX = x - ax - dx * along, offZ = z - az - dz * along;
    near = Math.min(near, offX * offX + offZ * offZ);
  }
  return within(outline, x, z) ? Math.sqrt(near) : -Math.sqrt(near);
}

/** What stands on a piece of ground, as it stood when this was made. */
export interface Standing {
  /** whether something stands within `past` of (x, z) (m) */
  on(x: number, z: number, past: number): boolean;
  /** how far the nearest thing's side is from (x, z) (m), less than 0 under it */
  nearest(x: number, z: number): number;
}

// A spot in a cell can only be within HALO of a circle if that circle's expanded box meets the cell.
// Beyond the halo the full list still gives the exact nearest distance, including on empty ground.
const CELL = 3, HALO = 2;
const cell = (v: number): number => Math.floor(v / CELL);
function closest(circles: readonly number[], x: number, z: number): number {
  let least = Infinity;
  for (let k = 0; k < circles.length; k += 3) {
    const dx = x - circles[k], dz = z - circles[k + 1];
    least = Math.min(least, Math.sqrt(dx * dx + dz * dz) - circles[k + 2]);
  }
  return least;
}

/** `obstacles` asked about a spot at a time. */
export function standingOn(obstacles: readonly Obstacle[]): Standing {
  const all: number[] = [];
  const rows = new Map<number, Map<number, number[]>>();
  for (const { x, z, r } of obstacles) {
    all.push(x, z, r);
    const reach = Math.max(0, r + HALO) + SLACK;
    for (let i = cell(z - reach); i <= cell(z + reach); i++) {
      let row = rows.get(i);
      if (!row) rows.set(i, row = new Map());
      for (let j = cell(x - reach); j <= cell(x + reach); j++) {
        let bucket = row.get(j);
        if (!bucket) row.set(j, bucket = []);
        bucket.push(x, z, r);
      }
    }
  }
  const empty: number[] = [];
  const nearby = (x: number, z: number) => rows.get(cell(z))?.get(cell(x)) ?? empty;
  return {
    on(x, z, past) {
      const circles = past <= HALO ? nearby(x, z) : all;
      for (let k = 0; k < circles.length; k += 3) {
        const dx = x - circles[k], dz = z - circles[k + 1], reach = circles[k + 2] + past;
        if (reach > 0 && dx * dx + dz * dz < reach * reach) return true;
      }
      return false;
    },
    nearest(x, z) {
      const near = closest(nearby(x, z), x, z);
      return near <= HALO ? near : closest(all, x, z);
    },
  };
}
