// Whether a triangle passes through a round standing on a floor: its part between two heights, seen from above, comes
// within the round. `gatherNear` (src/world/drawnNear.ts) goes by a triangle's own box, which a long slanting one fills
// where nothing of it is: read by that alone, `lab castlestands` found something standing in every round there was.

/** A round on the floor: its middle, its reach and the heights looked between (m). */
export interface Round { x: number; z: number; r: number; from: number; to: number }

type Point = readonly [x: number, y: number, z: number];

/** `shape`'s part on the side of the height `at` that `sign` says: over it (1) or under it (-1). */
function cutAt(shape: readonly Point[], at: number, sign: 1 | -1): Point[] {
  const kept: Point[] = [];
  for (let k = 0; k < shape.length; k++) {
    const [one, next] = [shape[k], shape[(k + 1) % shape.length]];
    const [here, there] = [(one[1] - at) * sign, (next[1] - at) * sign];
    if (here >= 0) kept.push(one);
    if ((here >= 0) !== (there >= 0)) {
      const share = here / (here - there);
      kept.push([one[0] + (next[0] - one[0]) * share, at, one[2] + (next[2] - one[2]) * share]);
    }
  }
  return kept;
}

/** How far the side from `one` to `next` passes from (x, z), seen from above. */
function sideFrom(one: Point, next: Point, x: number, z: number): number {
  const [alongX, alongZ] = [next[0] - one[0], next[2] - one[2]];
  const long = alongX * alongX + alongZ * alongZ;
  const share = long ? Math.min(1, Math.max(0, ((x - one[0]) * alongX + (z - one[2]) * alongZ) / long)) : 0;
  return Math.hypot(one[0] + alongX * share - x, one[2] + alongZ * share - z);
}

/** Whether (x, z) is inside `shape`, seen from above. */
function isUnder(shape: readonly Point[], x: number, z: number): boolean {
  let inside = false;
  for (let k = 0; k < shape.length; k++) {
    const [one, next] = [shape[k], shape[(k + 1) % shape.length]];
    if ((one[2] > z) === (next[2] > z)) continue;
    if (x < one[0] + ((z - one[2]) / (next[2] - one[2])) * (next[0] - one[0])) inside = !inside;
  }
  return inside;
}

/** Whether the triangle whose nine numbers start at `start` of `corners` passes through `round`. */
export function passesThrough(corners: readonly number[], start: number, round: Round): boolean {
  const triangle = [0, 3, 6].map((k): Point => [corners[start + k], corners[start + k + 1], corners[start + k + 2]]);
  const part = cutAt(cutAt(triangle, round.from, 1), round.to, -1);
  if (!part.length) return false;
  if (isUnder(part, round.x, round.z)) return true;
  return part.some((one, k) => sideFrom(one, part[(k + 1) % part.length], round.x, round.z) <= round.r);
}
