// `lab ui`'s `trials` state (`../uiKit.ts` `Steps`): the Trials' card, as the Waking Stone opens it (the hero's
// class's trial, what waits below, what it earns, Begin and Leave), its box and buttons inside the window
// (`../uiScreens.ts` `screenShown`).
import { G } from '../../../../src/state';
import { closeTrials, openTrials } from '../../../../src/ui/screens/trials/trials';
import { SCREEN_CANARY, screenShown, type ScreenShown } from '../uiScreens';
import { caught } from '../uiKit';
import type { Lab } from '../lab';
import type { Steps } from '../uiKit';

/** the frames the card has to show in, and then for the kit to lay it out */
const FRAMES = { shown: 30, laid: 3 };

/** the Trials' card */
const TRIALS_CARD: ScreenShown = {
  named: 'the Trials\' card', root: '#trials', box: '#trials .tr-box', controls: '#trials .tr-buttons .btn', least: 2,
  also: ['#trials .tr-name', '#trials .tr-earn'],
};

/** The card opened with the hero's own class's trial, as the stone opens it, and laid out. */
async function open(lab: Lab): Promise<void> {
  openTrials(G.player.cls.id);
  const shown = (): boolean => !(document.querySelector(TRIALS_CARD.root)?.classList.contains('hidden') ?? true);
  await lab.until(shown, FRAMES.shown, `${TRIALS_CARD.named} never showed`);
  await lab.step(FRAMES.laid);
}

const STATE: Steps = {
  order: 249,
  open,
  close: () => closeTrials(),
  check: (canary, lab) => screenShown('trials', TRIALS_CARD, canary, lab),
  canary: caught(SCREEN_CANARY),
};
export default STATE;
