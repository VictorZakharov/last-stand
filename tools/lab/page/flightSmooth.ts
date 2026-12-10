// How smoothly a camera went from one shot to another, frame by frame (tools/lab `decor --ease`; from Victor's review
// of #1321: "cancelling out of curio placement view is abrupt and not pleasant. Same with moving between curios").
// Read on two points, the camera itself and a point a little ahead of it along its look (a turn moves that one): each
// frame's step as a share of the whole way, and the change in step from one frame to the next as a share of it too.
// A cut is one frame's step the whole way; a glide that sets off at full speed (a `damp`'s first frame) or whips round
// changes its step by a large share in a frame, where one easing in and out changes it by a little each frame. Pure,
// for its tests (test/flightSmooth.test.mjs).

/** A point (m). */
export interface Point3 {
  x: number;
  y: number;
  z: number;
}

/** How a point went: the way it went in all (m), its longest frame's step and its largest change of step from a frame
 *  to the next (both shares of the way; the steps before the first and after the last are none: it starts and ends
 *  at rest), and the frame of each. */
export interface Smoothness {
  way: number;
  longest: number;
  longestAt: number;
  lurch: number;
  lurchAt: number;
}

/** the most of the way one frame's step may be (a cut: all of it; an eased half-second's, some 5%) */
export const STEP_MOST = 0.12;
/** the most of the way the step may change by in a frame (a `damp`'s first frame: 4%; an eased half-second's, under
 *  1%) */
export const LURCH_MOST = 0.025;

/** The distance between two points (m). */
function apart(a: Point3, b: Point3): number {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

/** How smoothly `points` (a frame each, the first at rest before the move) went. */
export function smoothness(points: readonly Point3[]): Smoothness {
  const steps = points.slice(1).map((point, i) => apart(point, points[i]!));
  const way = steps.reduce((sum, step) => sum + step, 0);
  const read: Smoothness = { way, longest: 0, longestAt: -1, lurch: 0, lurchAt: -1 };
  if (way <= 0) return read;
  const padded = [0, ...steps, 0];
  for (let i = 1; i < padded.length; i++) {
    const step = padded[i]! / way;
    const lurch = Math.abs(padded[i]! - padded[i - 1]!) / way;
    if (i < padded.length - 1 && step > read.longest) {
      read.longest = step;
      read.longestAt = i;
    }
    if (lurch > read.lurch) {
      read.lurch = lurch;
      read.lurchAt = i;
    }
  }
  return read;
}

/** What is wrong with `read` (none: it went smoothly), said of `what`. */
export function roughness(what: string, read: Smoothness): string[] {
  const problems: string[] = [];
  const percent = (share: number): string => `${(share * 100).toFixed(1)}%`;
  if (read.longest > STEP_MOST) {
    problems.push(`${what} went ${percent(read.longest)} of its way in one frame (${read.longestAt}): a jump`);
  }
  if (read.lurch > LURCH_MOST) {
    const by = percent(read.lurch);
    problems.push(`${what} changed its step by ${by} of its way in a frame (${read.lurchAt}): a lurch`);
  }
  return problems;
}
