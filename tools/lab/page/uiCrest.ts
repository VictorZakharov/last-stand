// A cold boot or a trip back from the hall starts the village title. During its fade the two SVGs
// temporarily paint on the page. Let that finish before checking what the next window paints.
import { crestNow } from '../../../src/ui/crestBlow';
import type { Lab } from './lab';

/** As in lab crest, allow the entrance up to 14 seconds of game time, yielding to the real fade. */
const CREST_FRAMES = 60 * 14;
const CREST_STEP = 30;

export async function waitForCrest(lab: Lab): Promise<void> {
  for (let frame = 0; crestNow().state !== 'gone'; frame += CREST_STEP) {
    if (frame >= CREST_FRAMES) throw new Error('lab: the village crest never faded');
    await lab.step(CREST_STEP);
    await window.__labClock.realFrame();
  }
}
