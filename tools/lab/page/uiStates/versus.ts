// `lab ui`'s `versus` state (`../uiKit.ts` `Steps`): a mob player's HUD in a Versus run, a foe possessed and its
// moves on the bottom bar (`../uiVersus.ts`).
import { COOLDOWN_CANARY, coolingPictured } from '../uiVersusCooldown';
import { closeVersus, FOOT_CANARY, openVersus, VERSUS_CANARY, versusShown } from '../uiVersus';
import { ENERGY_CANARY } from '../uiVersusEnergy';
import { EVADE_CANARY } from '../uiVersusEvade';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 555,
  inRun: true,
  open: openVersus,
  close: closeVersus,
  check: versusShown,
  pictures: coolingPictured,
  canary: caught(VERSUS_CANARY, ENERGY_CANARY, FOOT_CANARY, COOLDOWN_CANARY, EVADE_CANARY),
};
export default STATE;
