// A large room opts in, and a host's own choice holds across size and mode changes.
import { COOP } from '../../../../src/data/balance';
import { drawnFor } from '../../../../src/ui/kit/press';
import { boxOf, type Pictured } from '../lab';
import { openCoopDialog, closeCoopDialog } from '../uiCoop';
import { createShown, CREATE_CANARY } from '../uiCoopCreate';
import { caught, type Steps } from '../uiKit';

const pick = (n: number) => document.querySelector<HTMLButtonElement>(`#coop .coop-size[data-max="${n}"]`)!.click();
const server = () => document.querySelector<HTMLInputElement>('#coop-room-server')!;
const tickWidth = () => drawnFor(server())?.inside[0]?.rect()?.w ?? 0;
const note = () => document.querySelector<HTMLElement>('#coop .coop-summary .coop-exp')!;
const mode = (versus: boolean) =>
  document.querySelector<HTMLElement>(`#coop .coop-mode[data-versus="${Number(versus)}"]`)!.click();
let before = 0;
const pictures: Pictured[] = [];
let pulseProblem = '';
const STATE: Steps = {
  order: 174,
  async open(lab) {
    pictures.length = 0;
    await openCoopDialog(lab);
    document.querySelector<HTMLElement>('#coop .coop-tab-create')!.click();
    await lab.step(3);
    mode(false);
    await lab.step(3);
    before = Number(document.querySelector<HTMLElement>('#coop .coop-size[data-max].on')!.dataset.max);
    // At the review size, film the whole automatic tick at normal speed (three 60 Hz steps per frame).
    const film = lab.captureScreens && innerWidth === 1152 && innerHeight === 720 && devicePixelRatio === 1;
    pick(COOP.steadyPlayers);
    await lab.madeWhole();
    const still = tickWidth();
    let peak = still;
    await lab.reduceMotion(false);
    try {
      const size = document.querySelector<HTMLButtonElement>(`#coop .coop-size[data-max="${COOP.villagePlayers}"]`)!;
      if (!film) size.click();
      for (let frame = 0; frame < (film ? 42 : 20); frame++) {
        if (film && frame === 9) await lab.clickOn(size);
        await lab.step(3);
        peak = Math.max(peak, tickWidth());
        if (film) pictures.push(await lab.screenNow('server-' + String(frame).padStart(2, '0')));
      }
      pulseProblem = still > 0 && peak > still && tickWidth() === still ? ''
        : `coopLarge: tick did not pulse and settle (${still}, ${peak}, ${tickWidth()})`;
    } finally {
      await lab.reduceMotion(true);
    }
    await lab.step(3);
  },
  async check(canary, lab) {
    const result = await createShown('coopLarge', canary, lab);
    if (pulseProblem) result.problems.push(pulseProblem);
    const resting = tickWidth();
    const button = document.querySelector<HTMLElement>('#btn-coop-host')!;
    const open = boxOf(button);
    const label = boxOf(server().closest('label')!);
    if (label.right > open.left || label.top >= open.bottom || label.bottom <= open.top) {
      result.problems.push('coopLarge: server choice is not beside Open the room');
    }
    for (const n of [COOP.steadyPlayers, 16, 32, COOP.villagePlayers]) {
      pick(n);
      await lab.step(3);
      const hidden = note().classList.contains('off');
      if (hidden !== (n <= COOP.steadyPlayers)) result.problems.push(`coopLarge: wrong warning at ${n}`);
      if (server().checked !== (n > COOP.steadyPlayers)) result.problems.push(`coopLarge: wrong default at ${n}`);
      if (tickWidth() !== resting) result.problems.push('coopLarge: tick moved under reduced motion');
    }
    const tick = boxOf(server());
    await lab.mouseTo({ x: tick.left + tick.width / 2, y: tick.top + tick.height / 2 });
    await lab.step(5);
    const tip = document.querySelector('#tooltip:not(.hidden) .tt-desc');
    if (!tip?.textContent?.includes('Checked automatically')) result.problems.push('coopLarge: no reason on hover');
    else pictures.push(await lab.screen('coopServerTip'));
    await lab.mouseTo({ x: 1, y: 1 });
    await lab.step(3);
    if (document.querySelector('#tooltip:not(.hidden)')) result.problems.push('coopLarge: tooltip stayed open');
    if (!note().textContent?.includes('fewer')) result.problems.push('coopLarge: no advice for a large dedicated room');
    server().click();
    pick(8);
    pick(32);
    await lab.step(3);
    if (server().checked || !note().textContent?.includes('dedicated server')) {
      result.problems.push('coopLarge: lost opt-out or recommendation');
    }
    if (Math.abs(boxOf(button).top - open.top) > 0.5) result.problems.push('coopLarge: Open the room moved');
    server().click();
    pick(8);
    if (!server().checked) result.problems.push('coopLarge: lost manual opt-in');
    pick(64);
    mode(true);
    await lab.step(3);
    const ai = document.querySelector<HTMLButtonElement>('#coop .coop-ai.on')!.dataset.ai;
    document.querySelector<HTMLButtonElement>('#coop .coop-ai[data-ai="1"]')!.click();
    await lab.step(3);
    if (!note().textContent?.includes('AI heroes')) result.problems.push('coopLarge: missing AI hosting exception');
    if (!server().checked) result.problems.push('coopLarge: lost preference on redraw');
    document.querySelector<HTMLButtonElement>(`#coop .coop-ai[data-ai="${ai}"]`)!.click();
    mode(false);
    await lab.step(3);
    server().click();
    closeCoopDialog();
    await openCoopDialog(lab);
    document.querySelector<HTMLElement>('#coop .coop-tab-create')!.click();
    await lab.step(3);
    if (!server().checked || !server().getAttribute('aria-description')?.includes('Checked automatically')) {
      result.problems.push('coopLarge: stale override on reopening the dialog');
    }
    return result;
  },
  async pictures() { return pictures; },
  canary: caught(CREATE_CANARY),
  close() {
    pick(before);
    closeCoopDialog();
  },
};
export default STATE;
