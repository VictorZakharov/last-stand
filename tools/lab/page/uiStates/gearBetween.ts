// `lab ui`'s `gearBetween` state (`../uiKit.ts` `Steps`): the inventory opened by I between a run's waves
// (`../uiGearBetween.ts`).
import { closeGearBetween, CREST_CANARY, GEAR_CANARY, gearBetweenShown, openGearBetween } from '../uiGearBetween';
import { GEAR_BAR_CANARY, GEAR_ORBS_CANARY } from '../gearBarClear';
import { CHOICE_GLIDE_CANARY } from '../gearChoiceClear';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 386,
  inRun: true,
  open: openGearBetween,
  close: closeGearBetween,
  check: (canary, lab) => gearBetweenShown(lab, canary, true),
  canary: caught(GEAR_CANARY, CREST_CANARY, GEAR_BAR_CANARY, GEAR_ORBS_CANARY, CHOICE_GLIDE_CANARY),
};
export default STATE;
