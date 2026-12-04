// `lab trials`' stalagmites against the island's rock, as built: no spire's point may lie inside a rock, and no rock's
// point inside a spire. Round 7 placed them among the boulders by their middles alone, and one stood up through a
// boulder's back (Kenneth's round 8). Read off the merged rock's points in dev builds (`TRIALS_ROCK` in
// src/world/houses/trials.ts), a point inside a closed piece by the parity of a ray's crossings out of it.
// Its canary moves a copy of the rock nearest the first spire onto its foot: the overlap must be found.
import { TRIALS_ROCK } from '../../../src/world/houses/trials';
import { pointInside, type Triangles } from './trialsInside';

/** What the spires' check found. */
export interface SpiresFound { lines: string[]; problems: string[]; caught: boolean }

/** A piece of the merged rock: its points (x, y, z a triangle's corner each) and the box round them. */
interface Piece {
  spire: boolean;
  points: Float32Array;
  min: [number, number, number];
  max: [number, number, number];
}

/** how far a point may stand inside another piece before it counts (m): a spire's foot sinks into the floor, as a
 *  rock's does, and the floor's points are no rock's */
const INSIDE_SLACK = 0.01;
/** how high the canary's moved rock stands over the spire's foot (m) */
const CANARY_LIFT = 0.1;

/** The merged rock's pieces, each its run of points copied out with its box. */
function piecesOfRock(): Piece[] {
  const geometry = TRIALS_ROCK.geometry;
  if (!geometry) return [];
  const all = geometry.attributes.position.array as Float32Array;
  return TRIALS_ROCK.pieces.map((piece) => {
    const points = all.slice(piece.from * 3, (piece.from + piece.count) * 3);
    return { spire: piece.spire, points, ...boxOf(points) };
  });
}

/** The box round a run of points. */
function boxOf(points: Float32Array): { min: [number, number, number]; max: [number, number, number] } {
  const min: [number, number, number] = [Infinity, Infinity, Infinity];
  const max: [number, number, number] = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < points.length; i += 3) {
    for (let axis = 0; axis < 3; axis++) {
      min[axis] = Math.min(min[axis], points[i + axis]);
      max[axis] = Math.max(max[axis], points[i + axis]);
    }
  }
  return { min, max };
}

/** Whether two pieces' boxes meet. */
function boxesMeet(a: Piece, b: Piece): boolean {
  return [0, 1, 2].every((axis) => a.min[axis] <= b.max[axis] && b.min[axis] <= a.max[axis]);
}

/** How many of `inner`'s points lie inside `outer` (above the floor by `INSIDE_SLACK`). */
function pointsInside(inner: Piece, outer: Piece): number {
  const shape: Triangles = outer.points;
  let count = 0;
  for (let i = 0; i < inner.points.length; i += 3) {
    const y = inner.points[i + 1];
    if (y < INSIDE_SLACK) continue;
    const x = inner.points[i], z = inner.points[i + 2];
    if (x < outer.min[0] || x > outer.max[0] || z < outer.min[2] || z > outer.max[2] || y > outer.max[1]) continue;
    if (pointInside(shape, x, y, z)) count++;
  }
  return count;
}

/** The points two pieces have inside each other. */
function overlap(spire: Piece, rock: Piece): number {
  return boxesMeet(spire, rock) ? pointsInside(spire, rock) + pointsInside(rock, spire) : 0;
}

/** A copy of `rock` moved so its middle stands over `spire`'s foot. */
function movedOnto(rock: Piece, spire: Piece): Piece {
  const dx = (spire.min[0] + spire.max[0]) / 2 - (rock.min[0] + rock.max[0]) / 2;
  const dz = (spire.min[2] + spire.max[2]) / 2 - (rock.min[2] + rock.max[2]) / 2;
  const dy = CANARY_LIFT - rock.min[1];
  const points = rock.points.slice();
  for (let i = 0; i < points.length; i += 3) {
    points[i] += dx;
    points[i + 1] += dy;
    points[i + 2] += dz;
  }
  return { spire: false, points, ...boxOf(points) };
}

/** The spires held off the rock; with `canary`, a rock moved onto the first spire must be found in it. */
export function spiresChecked(canary: boolean): SpiresFound {
  const pieces = piecesOfRock();
  const spires = pieces.filter((piece) => piece.spire), rocks = pieces.filter((piece) => !piece.spire);
  if (!spires.length || !rocks.length) {
    const what = `${spires.length} spires and ${rocks.length} rocks recorded`;
    return { lines: [`spires: ${what}`], problems: [`spires: nothing to test (${what})`], caught: false };
  }
  const problems: string[] = [];
  let worst = 0;
  spires.forEach((spire, n) => {
    const into = rocks.map((rock) => overlap(spire, rock)).filter((count) => count > 0);
    const spires2 = spires.filter((other) => other !== spire).map((other) => overlap(spire, other));
    const count = into.reduce((sum, c) => sum + c, 0) + spires2.reduce((sum, c) => sum + c, 0);
    worst = Math.max(worst, count);
    if (count) problems.push(`spire ${n} meets ${into.length} rocks and ${spires2.filter((c) => c).length} spires`
      + ` (${count} points inside)`);
  });
  const lines = [`spires: ${spires.length} against ${rocks.length} rocks, the most points inside another ${worst}`];
  if (!canary) return { lines, problems, caught: false };
  const planted = movedOnto(rocks[0], spires[0]);
  const found = overlap(spires[0], planted);
  lines.push(`canary: a rock moved onto spire 0 read ${found} points inside`);
  return { lines, problems, caught: found > 0 };
}
