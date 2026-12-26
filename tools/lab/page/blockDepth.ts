// How deep a point lies in a piece of furniture (tools/lab `inChair.ts`): in a block (a chair's back, its seat) or a
// round top (a table's). Plain numbers, so it's tested without a page. A limb is read by the points along its bone,
// its radius added to each one's depth: as far as it must move to be clear.
import type { Point } from './bodyDepth';

/** A block's two far corners. */
export interface Block {
  min: Point;
  max: Point;
}

/** A round top: its middle on the floor, its radius, and the heights it lies between. */
export interface RoundTop {
  x: number;
  z: number;
  radius: number;
  low: number;
  high: number;
}

/** How deep `p` is in what reaches `over` past it each way (less than 0: that far inside; more: outside it). */
function insideBy(over: readonly number[]): number {
  const most = Math.max(...over);
  if (most <= 0) return -most;
  return -Math.hypot(...over.map((each) => Math.max(0, each)));
}

/** How far inside `block` the point `p` is: to its nearest face (less than 0 outside it: how far off it is). */
export function blockDepth(p: Point, { min, max }: Block): number {
  return insideBy([
    Math.max(min.x - p.x, p.x - max.x),
    Math.max(min.y - p.y, p.y - max.y),
    Math.max(min.z - p.z, p.z - max.z),
  ]);
}

/** How far inside `block` the point `p` is by its front (the far side of z) or its sides, never by its back: what
 *  went in from the front of a thin block and halfway through is deeper than half of it. */
export function frontDepth(p: Point, block: Block): number {
  const depth = blockDepth(p, block);
  if (depth <= 0) return depth;
  return Math.min(block.max.z - p.z, block.max.x - p.x, p.x - block.min.x, block.max.y - p.y);
}

/** How far inside a round top the point `p` is: to its rim, its top or its underside (less than 0 outside it). */
export function roundTopDepth(p: Point, { x, z, radius, low, high }: RoundTop): number {
  return insideBy([Math.hypot(p.x - x, p.z - z) - radius, Math.max(low - p.y, p.y - high)]);
}
