// tools/lab rimPoints: the points along a sheet's outer rim on the screen, where its panels' pictures are clear
// paper (`villageMapUnfold`'s line along the rim). The game names each panel's outer edges already set in from the
// edge into the clear margin (`rimsShown` in src/ui/villageMapLeaves.ts), so a leaf leant or turned edge on still
// has them where its paper isn't; a point a pixel apart along all of each but its ends. Pure, so its test runs in
// Node.

/** A point on the screen (css px). */
export interface ScreenPoint {
  x: number;
  y: number;
}

/** A point of a rim, with the way straight across the rim there (a unit, either side). */
export interface RimPoint extends ScreenPoint {
  across: ScreenPoint;
}

/** An outer edge on the screen: its two ends. */
export interface ScreenRim {
  from: ScreenPoint;
  to: ScreenPoint;
}

/** the share of a rim's length left out at each end: a torn corner reaches in past the clear margin there */
export const ENDS_LEFT = 0.12;
/** the shortest rim read (css px): a leaf seen edge on has rims a pixel or two long, which say nothing */
export const RIM_LEAST = 24;

/** The points a pixel apart along `rim`, its ends left out. */
function pointsAlong(rim: ScreenRim): RimPoint[] {
  const { from, to } = rim;
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  if (length < RIM_LEAST) return [];
  const points: RimPoint[] = [];
  const across = { x: -(to.y - from.y) / length, y: (to.x - from.x) / length };
  const steps = Math.floor(length);
  for (let step = 0; step <= steps; step++) {
    const along = step / steps;
    if (along < ENDS_LEFT || along > 1 - ENDS_LEFT) continue;
    points.push({ x: from.x + (to.x - from.x) * along, y: from.y + (to.y - from.y) * along, across });
  }
  return points;
}

/** Whether `point` lies inside `quad` (its corners in order round it, convex): on the same side of every edge. */
export function insideQuad(point: ScreenPoint, quad: ScreenPoint[]): boolean {
  let sign = 0;
  for (const [k, from] of quad.entries()) {
    const to = quad[(k + 1) % quad.length];
    const cross = (to.x - from.x) * (point.y - from.y) - (to.y - from.y) * (point.x - from.x);
    if (cross === 0) continue;
    if (sign === 0) sign = Math.sign(cross);
    else if (Math.sign(cross) !== sign) return false;
  }
  return true;
}

/** The points along every rim of `rims` that no panel of `quads` but their own covers (each lies in its own):
 *  covered by another, a leaf's or a dropped half's paper may stand there in front of it. */
export function rimPoints(rims: ScreenRim[], quads: ScreenPoint[][] = []): RimPoint[] {
  const covers = (point: ScreenPoint): number => quads.filter((quad) => insideQuad(point, quad)).length;
  return rims.flatMap(pointsAlong).filter((point) => covers(point) <= 1);
}
