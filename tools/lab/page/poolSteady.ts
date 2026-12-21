// The hero drawn as he will stand: a quality level stepped to builds his merged slots again, and their clusters, which
// the engine's pool draws him by, are made in a worker on the browser's own time. Until they come each slot is drawn by
// a rung of its coarse ladder, and the lab's steps never let them come: the first picture after a step to Very low had
// him at 2,693 of the pool's triangles, his coat's stripes broken up, and the next, once a switch of shaders had let
// the browser go, at 18,454.
import type { Lab } from './lab';
import { RUST } from '../../../src/engine';

/** the reads alike in a row that say the pool has all it will draw, and how long the browser is given for each and
 *  for them all (ms of its own clock) */
const ALIKE = 10;
const EACH_MS = 50;
const MOST_MS = 15000;

/** Frames drawn, the browser let go between them, until the engine's pool draws the same things and triangles in
 *  `ALIKE` of them running. Throws where it never does. */
export async function poolDrawnSteady(lab: Lab): Promise<void> {
  const bridge = RUST.bridge;
  if (!bridge) return;
  const began = window.__labClock.realNow();
  let last = '';
  let alike = 0;
  while (alike < ALIKE) {
    if (window.__labClock.realNow() - began > MOST_MS) {
      throw new Error(`lab: the engine's pool never came to rest in ${MOST_MS / 1000} s: ${last}`);
    }
    await new Promise((resolve) => setTimeout(resolve, EACH_MS));
    await lab.step(1);
    const { things, triangles } = bridge.poolDrawn();
    const now = `${things} things, ${triangles} triangles`;
    alike = now === last ? alike + 1 : 0;
    last = now;
  }
}
