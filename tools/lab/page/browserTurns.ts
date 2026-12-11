// Frames stepped with the browser let go after each, for waits on work done in the browser's own time: since Begin
// readies the Deep under the dark (`riseToDeep`'s `ready`), the way holds dark until its build and its warm-ups,
// which await workers and pipelines, are done, and `lab.until` never yields, so stepped through it the way held
// dark for good and the trial never came on (`lab trialfight`, `lab trialshots`).
import type { Lab } from './lab';

/** what a frame holds, as `lab.step` takes it */
type FrameOf = Parameters<Lab['step']>[1];

/** Lets the browser run its queued tasks once (a promise's work in the game, a worker's answer). */
export function letBrowserGo(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve));
}

/**
 * Steps frames until `done` is true, checked after each, the browser let go between them: at most `limit` frames.
 * Throws, saying `what` failed, if it never is; returns how many frames it took.
 */
export async function untilOnBrowserTime(lab: Lab, done: () => boolean, limit: number, what: string,
  frame?: FrameOf): Promise<number> {
  for (let count = 0; count < limit; count++) {
    await lab.step(1, frame);
    await letBrowserGo();
    if (done()) return count + 1;
  }
  throw new Error(`lab: ${what} (not within ${limit} frames)`);
}
