// Something the page's workers make, waited for in a command as the game runs on, undrawn: the lab's clock stands still
// between steps, so what's awaited alone would never see the frames it waits for.
import { realWait, type Lab } from './lab';

/** how long it's waited for (ms, the page's own time), and how long between two looks at it */
export const WAITED_MOST = 50_000;
/** Interval between checks for a worker result. */
export const LOOKED_AGAIN = 50;

/** `work`'s value once it's done, a frame stepped at each look; 'late' if it never came. */
export async function whileStepped<T>(lab: Lab, work: Promise<T>): Promise<T | 'late'> {
  const { realNow } = window.__labClock;
  const began = realNow();
  const { drawing } = lab;
  let done: { value: T } | null = null;
  const finished = work.then((value) => {
    done = { value };
  });
  lab.drawing = false;
  while (!done && realNow() - began < WAITED_MOST) {
    await Promise.race([finished, realWait(LOOKED_AGAIN)]);
    await lab.step(1);
  }
  lab.drawing = drawing;
  return done ? (done as { value: T }).value : 'late';
}
