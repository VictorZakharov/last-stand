// A new size of the window waited out. The UI's scales are fitted to it at once, and the page's stylesheet is told
// them only once the size has stood 150 ms (`styleScales` in `src/ui/scale.ts`), counted on the game's clock and asked
// on the browser's, so both are run: a check that begins before that reads the page's boxes at the old scale.
import { sizeMoving, uiScales } from '../../../src/ui/scale';
import { realWait, type Lab } from './lab';

/** the longest it's waited (the browser's ms), how often it's asked, and the frames after for the kit to follow */
const STANDS_MOST_MS = 3000;
const ASKED_MS = 20;
const FOLLOWED_FRAMES = 3;

/** Whether the page's stylesheet has the scales of the window as it is. */
const styled = (): boolean =>
  document.documentElement.style.getPropertyValue('--ui') === String(uiScales.ui);

/** Runs frames until the window's size has stood and the page has its scales; none where they stand already. Throws if
 *  they never come. */
export async function windowStands(lab: Lab): Promise<void> {
  if (!sizeMoving() && styled()) return;
  for (let waited = 0; sizeMoving() || !styled(); waited += ASKED_MS) {
    if (waited > STANDS_MOST_MS) throw new Error(`lab: the page was never told the window's scale, ${uiScales.ui}`);
    await lab.step(1);
    await realWait(ASKED_MS);
  }
  await lab.step(FOLLOWED_FRAMES);
}
