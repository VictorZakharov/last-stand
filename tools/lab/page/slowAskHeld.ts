// `lab recorder`'s check of the lab's own hold on the slow-game prompt (`slowAsk.ts`): its card, up as a command
// begins, is put away, and a slow boot played after finds nothing to ask about. Its canary lets the hold go, and the
// same slow boot must be found. (The card itself isn't waited for: a session asks once, and a page whose own boot was
// slow has asked already.)
import { recorder } from '../../../src/perf/recorder';
import { askNow, putAway } from '../../../src/perf/consent';
import type { Lab } from './lab';
import { holdSlowAsk } from './slowAsk';

/** frames for the recorder to take a slow boot's trace, its wait for the play after it taken away */
const FOUND_FRAMES = 5;

const cardStands = (): boolean => !document.querySelector('#perf-ask')!.classList.contains('hidden');

/** Whether a slow boot revealed now is found by the recorder, to be asked about. */
function slowBootFound(lab: Lab): boolean {
  recorder.slowBootRevealed(performance.now());
  lab.step(FOUND_FRAMES);
  const found = recorder.pending()?.scene === 'boot';
  recorder.release();
  return found;
}

/** The hold on a card already up and on a slow boot, then its canary. */
export async function slowAskHeld(lab: Lab): Promise<{ lines: string[]; problems: string[] }> {
  const { wanted, bootTailMs } = recorder;
  recorder.bootTailMs = 0;
  try {
    await askNow();
    if (!cardStands()) throw new Error('lab: recorder: the slow-game prompt never came up to be put away');
    holdSlowAsk();
    const stands = cardStands();
    const found = slowBootFound(lab);
    recorder.wanted = () => true;
    const caught = slowBootFound(lab);
    const problems: string[] = [];
    if (stands) problems.push('the slow-game prompt still stands on a lab page that holds it');
    if (found) problems.push('a slow boot is found to ask about on a lab page that holds the prompt');
    if (!caught) problems.push('canary: a slow boot with the hold let go went unseen');
    return {
      lines: [`  the slow-game prompt on a lab page: its card ${stands ? 'stands' : 'put away'}, a slow boot after `
        + `${found ? 'found' : 'asks nothing'}; canary, let go: the slow boot ${caught ? 'caught' : 'went unseen'}`],
      problems,
    };
  } finally {
    putAway();
    recorder.wanted = wanted;
    recorder.bootTailMs = bootTailMs;
  }
}
