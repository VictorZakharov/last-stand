// `lab ui`'s `gearBetweenTouch` state (`../uiKit.ts` `Steps`): the inventory opened by the touch Bag button between a
// run's waves (`../uiGearBetween.ts`).
import { closeGearBetween, CREST_CANARY, GEAR_CANARY, gearBetweenShown, openGearBetweenTouch } from '../uiGearBetween';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 532,
  inRun: true,
  open: openGearBetweenTouch,
  close: closeGearBetween,
  check: (canary, lab) => gearBetweenShown(lab, canary),
  canary: caught(GEAR_CANARY, CREST_CANARY),
};
export default STATE;
