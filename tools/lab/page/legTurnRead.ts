// How a leg's joints turn from one frame to the next, and where one snapped (tools/lab `legturns`): a joint's turn
// between two frames in degrees, and of a run of them the ones that turned in a single frame many times as far as in
// the frames round it (`jumps.ts`'s reading of a weapon's jump, in degrees). A stride and a kick turn a knee fast,
// but over several frames, so neither is a snap. And how long a body stood with its legs crossed (`longestCrossed`).
// Pure, for its tests (test/legTurnRead.test.mjs).
import { jumpsIn } from './jumps.ts';

/** A joint's turn, as its quaternion's numbers. */
export interface Turn {
  x: number;
  y: number;
  z: number;
  w: number;
}

/** the least a joint turns in a frame for it to be a snap (degrees): under it nothing is seen at 60 frames a second */
export const SNAP_LEAST = 8;

/** A joint that snapped: which, at which frame (from the first read), how far it turned in it and the median of the
 *  frames round it (degrees). */
export interface Snap {
  joint: string;
  frame: number;
  turned: number;
  round: number;
}

/** a leg this much the solver's is shown as it solved it (`models/ik.ts`) */
export const WHOLE = 0.999;

/** past this much the solver's, what's left of the pose turns a joint two
 * degrees at most (the two are some 60 apart) */
const ALL_BUT_WHOLE = 0.97;

/** Whose a snap is: the pose's own quick move, the solver's own step in a leg all its own, what the model does to the
 *  legs after the solver (a foot lifted out of the floor, `groundFeet`), or the hand-over's between pose and solver,
 *  which is what a part weight is to carry smoothly. */
export type Whose = 'the pose\'s' | 'the solver\'s' | 'the floor\'s' | 'the hand-over\'s';

/** A joint's turn into a frame (degrees) as it's shown, as the pose had it and as the solver left it, and how much of
 *  the leg was the solver's in the frame before and in this one, and whether its foot left the floor or came down in
 *  this one. */
export interface TurnRead {
  shown: number;
  posed: number;
  solved: number;
  before: number;
  now: number;
  stepped: boolean;
}

/** Whose a joint's snap is. */
export function whoseSnap({ shown, posed, solved, before, now, stepped }: TurnRead): Whose {
  if (posed > shown / 2) return 'the pose\'s';
  if (solved < shown / 2) return 'the floor\'s';
  // (a standing foot waits for its leg to be whole and may step in that very frame: the turn is the step's)
  const comesWhole = before < WHOLE && now >= WHOLE && !stepped;
  return !comesWhole && Math.min(before, now) >= ALL_BUT_WHOLE ? 'the solver\'s' : 'the hand-over\'s';
}

/** feet this far past each other across the hips are crossed (cm) */
export const CROSSED_LEAST = 5;

/** A stretch of frames a body's legs were crossed through: its first frame, how many, and the furthest its left foot
 *  was past its right one (cm). */
export interface Crossed {
  from: number;
  frames: number;
  most: number;
}

/** a body going slower than this stands (m/s): walking, a step over the other foot takes it round a corner */
export const STANDS_UNDER = 0.3;

/** The longest stretch of frames a standing body's legs were crossed
 * through, given how far the left foot is to the left
 *  of the right one in each (cm, across the hips) and how fast the body went (m/s); no frames where they never were. */
export function longestCrossed(apart: readonly number[], paces: readonly number[]): Crossed {
  let longest: Crossed = { from: 0, frames: 0, most: 0 };
  let now: Crossed | null = null;
  apart.forEach((wide, frame) => {
    if (wide > -CROSSED_LEAST || paces[frame] >= STANDS_UNDER) {
      now = null;
      return;
    }
    now ??= { from: frame, frames: 0, most: 0 };
    now.frames++;
    now.most = Math.max(now.most, -wide);
    if (now.frames > longest.frames) longest = now;
  });
  return longest;
}

/** How far apart two turns are (degrees), whichever of its two quaternions each is given as. */
export function degreesApart(a: Turn, b: Turn): number {
  const dot = Math.abs(a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w);
  return (2 * Math.acos(Math.min(1, dot)) * 180) / Math.PI;
}

/** How far a joint turned into each frame of `turns` (degrees), the first 0. */
export function turnsBetween(turns: readonly Turn[]): number[] {
  return turns.map((turn, frame) => (frame ? degreesApart(turns[frame - 1], turn) : 0));
}

/** The frames `joint` snapped in over `turns`, one a frame. */
export function snapsOf(joint: string, turns: readonly Turn[]): Snap[] {
  return jumpsIn(turnsBetween(turns), SNAP_LEAST)
    .map(({ index, moved, round }) => ({ joint, frame: index, turned: moved, round }));
}
