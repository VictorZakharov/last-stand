// The holes in a foe's skin: a net of its body (src/entities/models/form/pieces.ts) is closed everywhere but where its
// box cuts it, so any other open edge is a hole the backdrop shows through. (Marks on a skin that read as holes and
// aren't counted here are its noise: a bump smaller than the net's cell, meshed as a triangle or two.)
import type { Box3 } from '../../src/engine/api/index.ts';

/** a hole in a surface: where it is (m, the root's space at rest) and how long its edge is (m) */
export interface Hole { at: [number, number, number]; edge: number }

/** how near a side of its box a net is cut by it (cells) */
const CUT = 2.5;

/** The holes in the surface of `corners` (three a triangle, each a vertex of `positions`), which `box` cuts, its grid
 *  `cell` fine. */
export function holesIn(corners: ArrayLike<number>, positions: ArrayLike<number>, box: Box3, cell: number): Hole[] {
  const next = openEdges(welded(corners, positions));
  const holes: Hole[] = [];
  const seen = new Set<number>();
  for (const start of next.keys()) {
    const loop: number[] = [];
    for (let at: number | undefined = start; at !== undefined && !seen.has(at); at = next.get(at)) {
      seen.add(at);
      loop.push(at);
    }
    if (loop.length < 3) continue;
    const points = loop.map((vertex) => [0, 1, 2].map((axis) => positions[vertex * 3 + axis]) as Hole['at']);
    if (points.every((point) => byItsBox(point, box, CUT * cell))) continue;
    const mean = [0, 1, 2].map((axis) => points.reduce((sum, point) => sum + point[axis], 0) / points.length);
    const edge = points.reduce((sum, point, k) => sum + apart(point, points[(k + 1) % points.length]), 0);
    holes.push({ at: mean as Hole['at'], edge });
  }
  return holes.sort((a, b) => b.edge - a.edge);
}

/** `corners` with those in one place one vertex: a ridge drawn as an edge has its corners twice (form/creased.ts). */
function welded(corners: ArrayLike<number>, positions: ArrayLike<number>): number[] {
  const first = new Map<string, number>();
  return Array.from(corners, (vertex) => {
    const at = [0, 1, 2].map((axis) => positions[vertex * 3 + axis]).join();
    if (!first.has(at)) first.set(at, vertex);
    return first.get(at)!;
  });
}

/** Each open edge of a surface, from its first vertex to its second: an edge only one triangle has, whichever way round
 *  (a triangle turned to face out, `facingOut` in form/solid.ts, runs its edges the way its neighbours do). */
function openEdges(corners: ArrayLike<number>): Map<number, number> {
  const sharing = new Map<string, number>();
  const nameOf = (from: number, to: number): string => `${Math.min(from, to)} ${Math.max(from, to)}`;
  const each = (told: (from: number, to: number) => void): void => {
    for (let k = 0; k + 2 < corners.length; k += 3) {
      told(corners[k], corners[k + 1]);
      told(corners[k + 1], corners[k + 2]);
      told(corners[k + 2], corners[k]);
    }
  };
  each((from, to) => sharing.set(nameOf(from, to), (sharing.get(nameOf(from, to)) ?? 0) + 1));
  const open = new Map<number, number>();
  each((from, to) => { if (sharing.get(nameOf(from, to)) === 1) open.set(from, to); });
  return open;
}

const apart = (a: Hole['at'], b: Hole['at']): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** Whether a point lies within `near` of one of `box`'s sides. */
function byItsBox([x, y, z]: Hole['at'], { min, max }: Box3, near: number): boolean {
  const off = [x - min.x, max.x - x, y - min.y, max.y - y, z - min.z, max.z - z];
  return Math.min(...off) < near;
}
