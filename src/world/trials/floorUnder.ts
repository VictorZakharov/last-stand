// The island's floor as drawn, looked up under a point (round 19: rocks "properly placed, on the floor"): its skin and
// the flagstones over it, their triangles on a grid, so the loose rock laid on it (world/houses/trials.ts) is set down
// onto the floor where each piece's foot really is, its lip, its crevices and its rim, never at a flat height that left
// some standing in the air and others hanging out over the drop. `lab trialrocks` reads the rock against the same
// floor, its own way.
import type { Geometry, Mesh } from '../../engine/api/index.ts';

/** the grid's cell (m) */
const CELL = 0.5;
/** a piece's foot: its points within this of its lowest (m) */
const FOOT = 0.05;
/** how far a piece's foot is sunk under the floor where it stands highest over it (m) */
const SINK = 0.02;
/** the most of a foot that may stand over no floor (a share of its points) before the piece is left out */
const OVER_DROP = 0.2;
/** how much of a piece must show over the floor under its middle (m) */
const SHOWS = 0.05;

/** The floor's triangles, each its three corners, and each cell's triangles. */
export interface FloorUnder { points: Float32Array; cells: Map<string, number[]> }

/** A cell's key. */
const cellKey = (i: number, j: number): string => `${i},${j}`;

/** The triangles of `mesh` in its parent's space, as a flat array of corners. */
function trianglesOf(mesh: Mesh): Float32Array {
  const geometry = mesh.geometry as Geometry, position = geometry.attributes.position;
  const index = geometry.index?.array as ArrayLike<number> | undefined;
  const count = index ? index.length : position.count, at = mesh.position;
  const out = new Float32Array(count * 3);
  for (let k = 0; k < count; k++) {
    const i = index ? index[k] : k;
    out[k * 3] = position.getX(i) + at.x;
    out[k * 3 + 1] = position.getY(i) + at.y;
    out[k * 3 + 2] = position.getZ(i) + at.z;
  }
  return out;
}

/** The floor made of `meshes` (the island's skin, the flagstones). */
export function floorOf(meshes: Mesh[]): FloorUnder {
  const parts = meshes.map(trianglesOf), points = new Float32Array(parts.reduce((n, part) => n + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    points.set(part, offset);
    offset += part.length;
  }
  const cells = new Map<string, number[]>();
  for (let t = 0; t < points.length; t += 9) {
    const x0 = Math.min(points[t], points[t + 3], points[t + 6]), x1 = Math.max(points[t], points[t + 3], points[t + 6]);
    const z0 = Math.min(points[t + 2], points[t + 5], points[t + 8]);
    const z1 = Math.max(points[t + 2], points[t + 5], points[t + 8]);
    for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) {
      for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) {
        const key = cellKey(i, j), list = cells.get(key);
        if (list) list.push(t);
        else cells.set(key, [t]);
      }
    }
  }
  return { points, cells };
}

/** The height of the triangle at `t` over (x, z), or null outside it. */
function heightIn(p: Float32Array, t: number, x: number, z: number): number | null {
  const ax = p[t], az = p[t + 2], bx = p[t + 3], bz = p[t + 5], cx = p[t + 6], cz = p[t + 8];
  const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
  if (Math.abs(d) < 1e-9) return null;
  const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d, v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d;
  if (u < -1e-6 || v < -1e-6 || 1 - u - v < -1e-6) return null;
  return u * p[t + 1] + v * p[t + 4] + (1 - u - v) * p[t + 7];
}

/** The floor's highest point under (x, z) (m), or null over no floor (the drop, a crevice). */
export function floorAt(floor: FloorUnder, x: number, z: number): number | null {
  let best: number | null = null;
  for (const t of floor.cells.get(cellKey(Math.floor(x / CELL), Math.floor(z / CELL))) ?? []) {
    const y = heightIn(floor.points, t, x, z);
    if (y !== null && (best === null || y > best)) best = y;
  }
  return best;
}

/** `g` (a piece of rock laid at the floor's height of 0) set down onto `floor`: raised or lowered till its foot stands
 *  nowhere over the floor, sunk `SINK` under it where it stood highest; null where its foot stands out over the drop
 *  or a crevice, or the floor would swallow it (it's left out). `keep` keeps it whatever (a stalagmite set among the
 *  others, a body kept off it), set down alone. */
export function setDown(floor: FloorUnder, g: Geometry, keep = false): Geometry | null {
  const p = g.attributes.position.array as Float32Array;
  let lowest = Infinity, top = -Infinity, sx = 0, sz = 0;
  for (let i = 0; i < p.length; i += 3) {
    lowest = Math.min(lowest, p[i + 1]);
    top = Math.max(top, p[i + 1]);
    sx += p[i];
    sz += p[i + 2];
  }
  let foot = 0, none = 0, highest = -Infinity;
  for (let i = 0; i < p.length; i += 3) {
    if (p[i + 1] > lowest + FOOT) continue;
    foot++;
    const under = floorAt(floor, p[i], p[i + 2]);
    if (under === null) none++;
    else highest = Math.max(highest, p[i + 1] - under);
  }
  if (!keep && none > foot * OVER_DROP) return null;
  if (highest === -Infinity) return keep ? g : null;
  const dy = -highest - SINK, middle = floorAt(floor, (sx * 3) / p.length, (sz * 3) / p.length);
  if (!keep && middle !== null && top + dy - middle < SHOWS) return null;
  return g.translate(0, dy, 0);
}
