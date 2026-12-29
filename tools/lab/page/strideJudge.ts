// What `lab stride` makes of a run's frames (`page/stride.ts` takes them): how one part of the body follows another
// through the stride, whether any joint snaps, and whether the cycle's end meets its start. Pure, for its tests
// (test/strideJudge.test.mjs).
import { jumpsIn } from './jumps.ts';

/** a turn as x, y, z, w */
export type Turn = readonly [number, number, number, number];

const DEG = 180 / Math.PI;
const TAU = Math.PI * 2;

/** The angle between two turns (deg). */
export function apart(a: Turn, b: Turn): number {
  const dot = Math.abs(a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]);
  return 2 * Math.acos(Math.min(1, dot)) * DEG;
}

/** The turn `share` of the way from `a` to `b` (near enough to a slerp's between two frames of one joint). */
export function between(a: Turn, b: Turn, share: number): Turn {
  const same = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -1 : 1;
  const mixed = a.map((value, i) => value + (same * b[i] - value) * share);
  const length = Math.hypot(...mixed) || 1;
  return mixed.map((value) => value / length) as unknown as Turn;
}

/** How a value swings once a stride: how far either way of its middle, and where in the stride it is at its most
 *  (rad of the cycle, 0 to 2 pi). */
export interface Swing {
  reach: number;
  peak: number;
}

/** The once-a-stride part of `values` against the cycle's `phases` (rad), fitted by least squares: what is left when
 *  the bounces of each step (twice a stride) are taken away. */
export function swingOf(values: readonly number[], phases: readonly number[]): Swing {
  const count = values.length;
  const mean = values.reduce((sum, value) => sum + value, 0) / Math.max(1, count);
  let cosines = 0;
  let sines = 0;
  let squareCos = 0;
  let squareSin = 0;
  for (let i = 0; i < count; i++) {
    const cos = Math.cos(phases[i]);
    const sin = Math.sin(phases[i]);
    cosines += (values[i] - mean) * cos;
    sines += (values[i] - mean) * sin;
    squareCos += cos * cos;
    squareSin += sin * sin;
  }
  const alongCos = cosines / (squareCos || 1);
  const alongSin = sines / (squareSin || 1);
  const peak = Math.atan2(alongSin, alongCos);
  return { reach: Math.hypot(alongCos, alongSin), peak: peak < 0 ? peak + TAU : peak };
}

/** How far through the stride `after` comes to its most later than `before` does (deg of the cycle, -180 to 180). */
export function lagOf(before: Swing, after: Swing): number {
  const late = after.peak - before.peak;
  return Math.atan2(Math.sin(late), Math.cos(late)) * DEG;
}

/** How far a value goes from its least to its most. */
export const spanOf = (values: readonly number[]): number => Math.max(...values) - Math.min(...values);

/** The frames of whole strides in `phases` (rad, climbing): from the first to the last that is a whole number of
 *  turns on, so a mean over them leans to no part of the stride. */
export function wholeStrides(phases: readonly number[]): number {
  const strides = Math.floor((phases[phases.length - 1] - phases[0]) / TAU);
  if (strides < 1) return 0;
  const end = phases[0] + strides * TAU;
  return phases.findIndex((phase) => phase >= end - 1e-9);
}

/** A joint's worst moment: which joint, the frame, and by how much (deg). */
export interface Worst {
  joint: string;
  frame: number;
  by: number;
}

/** The fewest frames running a foot was up between two times `planted`, and the first of them; null where it never
 *  left and came down again. */
export function shortestUp(planted: readonly boolean[]): { frames: number; at: number } | null {
  let shortest: { frames: number; at: number } | null = null;
  let left: number | null = null;
  for (let i = 1; i < planted.length; i++) {
    if (!planted[i] && planted[i - 1]) left = i;
    if (!planted[i] || left === null) continue;
    if (!shortest || i - left < shortest.frames) shortest = { frames: i - left, at: left };
    left = null;
  }
  return shortest;
}

/** The most frames running neither foot was down, and the first of them. */
export function longestOff(planted: readonly (readonly boolean[])[]): { frames: number; at: number } {
  const longest = { frames: 0, at: 0 };
  let left = 0;
  for (const [i, feet] of planted.entries()) {
    if (feet.some(Boolean)) left = i + 1;
    else if (i + 1 - left > longest.frames) Object.assign(longest, { frames: i + 1 - left, at: left });
  }
  return longest;
}

/** The first frame a foot was down at least `least` ahead of the hips, the way the body was going: from then on it
 *  holds the body up as it stops. Null where none was. */
export function bracedAt(planted: readonly boolean[], ahead: readonly number[], least: number): number | null {
  const at = planted.findIndex((down, frame) => down && ahead[frame] >= least);
  return at < 0 ? null : at;
}

/** A place, or a velocity, over the ground. */
interface OverGround {
  x: number;
  z: number;
}

/** A body as its feet bear it: its hips, how it moves (m/s), and its feet, null for one off the ground. */
export interface Borne {
  hips: OverGround;
  velocity: OverGround;
  feet: readonly (OverGround | null)[];
}

/** How a body stood on its feet while it was pushed. */
export interface Pushes {
  /** the frames it was pushed in with a foot down, and those of them its feet were all on the wrong side of its hips */
  frames: number;
  wrong: number;
  /** how far to the wrong side of its hips a foot came down at most (m; under 0: none did), and in which frame */
  landed: number;
  at: number;
}

/** How a body stood on its feet in the frames its velocity changed by at least `least` (m/s a second): the ground
 *  pushes it from its feet through its hips, so they stand on the far side of them from the way it is pushed: behind
 *  a body setting off, before one stopping or turning back. Within `slack` (m) of its hips is under them. */
export function pushesOf(
  frames: readonly Borne[], least: number, slack: number, { dt = 1 / 60, begun = false } = {},
): Pushes {
  const pushes: Pushes = { frames: 0, wrong: 0, landed: -Infinity, at: 0 };
  // (a step he was already taking as he stood, two frames off landing, isn't one he pushes himself off with)
  const stood = frames[0].feet.map((foot) => !begun || foot !== null);
  for (let i = 1; i < frames.length; i++) {
    const { hips, velocity, feet } = frames[i];
    const last = frames[i - 1];
    const push = { x: (velocity.x - last.velocity.x) / dt, z: (velocity.z - last.velocity.z) / dt };
    const hard = Math.hypot(push.x, push.z);
    if (hard < least) continue;
    const wrongBy = feet.map((foot) =>
      (foot ? ((foot.x - hips.x) * push.x + (foot.z - hips.z) * push.z) / hard : null));
    const down = wrongBy.filter((by) => by !== null);
    if (!down.length) continue;
    pushes.frames++;
    if (Math.min(...down) > slack) pushes.wrong++;
    for (const [side, by] of wrongBy.entries()) {
      const landing = by !== null && last.feet[side] === null;
      if (landing && stood[side] && by > pushes.landed) Object.assign(pushes, { landed: by, at: i });
      if (by !== null) stood[side] = true;
    }
  }
  return pushes;
}

/** The furthest a point moved from a frame to the next, and into which. */
export function fastestIn(points: readonly { x: number; y: number; z: number }[]): { by: number; at: number } {
  const fastest = { by: 0, at: 0 };
  for (let i = 1; i < points.length; i++) {
    const [last, now] = [points[i - 1], points[i]];
    const by = Math.hypot(now.x - last.x, now.y - last.y, now.z - last.z);
    if (by > fastest.by) Object.assign(fastest, { by, at: i });
  }
  return fastest;
}

/** Each joint's turns, frame by frame, by its name. */
export type Turns = Record<string, readonly Turn[]>;

/** How far each joint turned into each frame (deg; none into the first). */
export function movesOf(turns: readonly Turn[]): (number | null)[] {
  return turns.map((turn, i) => (i ? apart(turns[i - 1], turn) : null));
}

/** The joints that snapped: a frame a joint turned in by at least `least` (deg), many times as far as in the frames
 *  round it (`jumps.ts`), the worst first. */
export function snapsIn(turns: Turns, least: number): Worst[] {
  const found = Object.entries(turns).flatMap(([joint, each]) =>
    jumpsIn(movesOf(each), least).map((jump) => ({ joint, frame: jump.index, by: jump.moved })));
  return found.sort((a, b) => b.by - a.by);
}

/** The most each joint's turning changed from one frame to the next (deg a frame, a frame), the worst first: a joint
 *  that starts, stops or turns back at once reads high though no single frame's move stands out. */
export function jerksIn(turns: Turns): Worst[] {
  const found = Object.entries(turns).map(([joint, each]) => {
    const worst: Worst = { joint, frame: 0, by: 0 };
    for (let i = 2; i < each.length; i++) {
      // (where the joint would be had it gone on turning as it was, against where it is)
      const by = apart(onward(each[i - 2], each[i - 1]), each[i]);
      if (by > worst.by) Object.assign(worst, { frame: i, by });
    }
    return worst;
  });
  return found.sort((a, b) => b.by - a.by);
}

/** The turn after `b`, going on as from `a` to `b`: b * a^-1 * b. */
function onward(a: Turn, b: Turn): Turn {
  return times(times(b, [-a[0], -a[1], -a[2], a[3]]), b);
}

function times(a: Turn, b: Turn): Turn {
  return [
    a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
    a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
    a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
    a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
  ];
}

/** How far each joint is, a whole stride on, from where it was at that point of the one before (deg), its worst
 *  frame, the worst joint first: the loop's end against its start, at every point of it. */
export function seamsIn(turns: Turns, phases: readonly number[]): Worst[] {
  const found = Object.entries(turns).map(([joint, each]) => {
    const worst: Worst = { joint, frame: 0, by: 0 };
    for (let i = 0, later = 0; i < each.length; i++) {
      const again = phases[i] + TAU;
      while (later < phases.length && phases[later] < again) later++;
      if (later >= phases.length) break;
      const share = (again - phases[later - 1]) / (phases[later] - phases[later - 1] || 1);
      const by = apart(each[i], between(each[later - 1], each[later], share));
      if (by > worst.by) Object.assign(worst, { frame: i, by });
    }
    return worst;
  });
  return found.sort((a, b) => b.by - a.by);
}
