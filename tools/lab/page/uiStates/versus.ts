// `lab ui`'s `versus` state (`../uiKit.ts` `Steps`): a mob player's HUD in a Versus run, a foe possessed and its
// moves on the bottom bar (`../uiVersus.ts`).
import { closeVersus, openVersus, VERSUS_CANARY, versusShown } from '../uiVersus';
import { ENERGY_CANARY } from '../uiVersusEnergy';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 555,
  inRun: true,
  open: openVersus,
  close: closeVersus,
  check: versusShown,
  canary: caught(VERSUS_CANARY, ENERGY_CANARY),
};
export default STATE;
