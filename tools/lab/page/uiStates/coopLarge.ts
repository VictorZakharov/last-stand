// Create room at the experimental sizes. Keep the recommendation in the footer even on a short phone,
// where the explanation under the checkbox is hidden.
import { COOP } from '../../../../src/data/balance';
import { boxOf } from '../lab';
import { openCoopDialog, closeCoopDialog } from '../uiCoop';
import { createShown, CREATE_CANARY } from '../uiCoopCreate';
import { caught, type Steps } from '../uiKit';

const pick = (n: number) => document.querySelector<HTMLButtonElement>(`#coop .coop-size[data-max="${n}"]`)!.click();
const server = () => document.querySelector<HTMLInputElement>('#coop-room-server')!;
const note = () => document.querySelector<HTMLElement>('#coop .coop-summary .coop-exp')!;
const mode = (versus: boolean) => document.querySelector<HTMLElement>(`#coop .coop-mode[data-versus="${Number(versus)}"]`)!.click();
let before = 0;
let wanted = false;
const STATE: Steps = {
  order: 174,
  async open(lab) {
    await openCoopDialog(lab);
    document.querySelector<HTMLElement>('#coop .coop-tab-create')!.click();
    await lab.step(3);
    mode(false);
    await lab.step(3);
    before = Number(document.querySelector<HTMLElement>('#coop .coop-size[data-max].on')!.dataset.max);
    wanted = server().checked;
    if (wanted) server().click();
    pick(COOP.villagePlayers);
    await lab.step(3);
  },
  async check(canary, lab) {
    const result = await createShown('coopLarge', canary, lab);
    const button = document.querySelector<HTMLElement>('#btn-coop-host')!;
    const top = boxOf(button).top;
    for (const n of [COOP.steadyPlayers, 16, 32, COOP.villagePlayers]) {
      pick(n);
      await lab.step(3);
      const hidden = note().classList.contains('off');
      if (hidden !== (n <= COOP.steadyPlayers)) result.problems.push(`coopLarge: wrong warning at ${n}`);
    }
    const recommendation = note().textContent?.trim();
    result.lines.push(`  large room: ${recommendation}`);
    if (!recommendation?.includes('dedicated server')) result.problems.push('coopLarge: no dedicated advice');
    server().click();
    await lab.step(3);
    result.lines.push(`  dedicated: ${note().textContent?.trim()}`);
    if (note().textContent?.trim() === recommendation) result.problems.push('coopLarge: still recommends the selected server');
    if (Math.abs(boxOf(button).top - top) > 0.5) result.problems.push('coopLarge: Open the room moved');
    server().click();
    await lab.step(3);
    mode(true);
    await lab.step(3);
    const ai = document.querySelector<HTMLButtonElement>('#coop .coop-ai.on')!.dataset.ai;
    document.querySelector<HTMLButtonElement>('#coop .coop-ai[data-ai="1"]')!.click();
    await lab.step(3);
    if (!note().textContent?.includes('AI heroes')) result.problems.push('coopLarge: missing AI hosting exception');
    document.querySelector<HTMLButtonElement>(`#coop .coop-ai[data-ai="${ai}"]`)!.click();
    mode(false);
    await lab.step(3);
    return result;
  },
  canary: caught(CREATE_CANARY),
  close() {
    pick(before);
    if (server().checked !== wanted) server().click();
    closeCoopDialog();
  },
};
export default STATE;
