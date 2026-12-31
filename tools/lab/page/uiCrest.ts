// A cold boot or a trip back from the hall starts the village title. Let it fade before picturing the next window,
// or one run's picture has it and another's hasn't.
import { crestNow } from '../../../src/ui/crestBlow';
import type { Lab } from './lab';

/** As in lab crest, allow the entrance up to 14 seconds of game time, yielding to the real fade. */
const CREST_FRAMES = 60 * 14;
const CREST_STEP = 30;

/** Wait for the village title before inspecting overlay positions. */
export async function waitForCrest(lab: Lab): Promise<void> {
  for (let frame = 0; crestNow().state !== 'gone'; frame += CREST_STEP) {
    if (frame >= CREST_FRAMES) throw new Error('lab: the village crest never faded');
    await lab.step(CREST_STEP);
    await window.__labClock.realFrame();
  }
}
