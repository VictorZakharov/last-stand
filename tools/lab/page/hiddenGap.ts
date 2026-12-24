// `lab recorder`'s check of a page put out of sight and looked at again (src/perf/hiddenTime.ts, #535): the first
// frame back holds the whole time away, which is no stall of the game's. Its canary is the same gap with the page in
// sight all along: a freeze, which must be counted.
import { recorder } from '../../../src/perf/recorder';
import type { Lab } from './lab';

/** how long the page is away (ms): a stall by its length, and no longer than the detector still counts as one */
const AWAY_MS = 3000;

/** `document.hidden` made to say `hidden`, and the page told, as a browser tells it. */
function pageHidden(hidden: boolean): void {
  if (hidden) Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
  else delete (document as { hidden?: boolean }).hidden;
  document.dispatchEvent(new Event('visibilitychange'));
}

/** The stalls the detector counts more after a frame that comes `AWAY_MS` after the last, the page hidden between
 *  the two or not. */
async function stallsAdded(lab: Lab, hidden: boolean): Promise<number> {
  const clock = window.__labClock;
  const frame = clock.frame;
  const before = recorder.judged().stalls;
  if (hidden) {
    pageHidden(true);
    pageHidden(false);
  }
  clock.frame = AWAY_MS;
  try {
    await lab.step(1);
  } finally {
    clock.frame = frame;
  }
  return recorder.judged().stalls - before;
}

/** The time away, then its canary. */
export async function hiddenGap(lab: Lab): Promise<{ lines: string[]; problems: string[] }> {
  await lab.step(2);
  const away = await stallsAdded(lab, true);
  const frozen = await stallsAdded(lab, false);
  const problems: string[] = [];
  if (away !== 0) problems.push(`${AWAY_MS / 1000} s with the page hidden counted as a stall of the game's`);
  if (frozen !== 1) problems.push(`canary: ${AWAY_MS / 1000} s with no frame and the page in sight went unseen`);
  return {
    lines: [`  the page hidden for ${AWAY_MS / 1000} s: ${away ? 'counted as a stall' : 'no stall'}; canary, in sight `
      + `all along: ${frozen === 1 ? 'the stall caught' : 'went unseen'}`],
    problems,
  };
}
