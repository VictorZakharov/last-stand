// Clear the live log after checking the populated panel. The label must
// keep its own width when the list is much wider than the message.
import { drawnFor } from '../../../../src/ui/kit/press';
import { uiScales } from '../../../../src/ui/scale';
import { clearBattleLog } from '../../../../src/ui/battleLog';
import { closeLog, logShown, openLog } from '../uiLog';
import { caught, type Steps } from '../uiKit';

const stretched = { name: 'empty log stretched', what: 'full-width empty message' };
const STATE: Steps = {
  order: 500,
  inRun: true,
  open: openLog,
  close: closeLog,
  async check(canary, lab) {
    const found = logShown('log');
    clearBattleLog();
    await lab.step(4);
    const label = drawnFor(document.querySelector('#blog .bl-none')!)!;
    if (canary) label.style({ alignSelf: 'stretch' });
    await lab.step(2);
    const width = (label.rect()?.w ?? 0) / uiScales.ui;
    const own = label.wordsWide ?? 0;
    found.lines.push('  empty log drawn ' + width + ' px for ' + own + ' px of text');
    if (!label.seen || !own || label.said !== 'No hits yet' || Math.abs(width - own) > 2)
      found.problems.push(stretched.name);
    if (canary) label.style({ alignSelf: 'start' });
    return found;
  },
  pictures: async (lab) => [await lab.screen('log-empty')],
  canary: caught(stretched),
};
export default STATE;
