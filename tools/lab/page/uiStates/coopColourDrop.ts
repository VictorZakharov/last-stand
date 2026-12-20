// `lab ui`'s `coopColourDrop` state (`../uiKit.ts` `Steps`): Play together's colour dropdown open, its palette over the
// hero's column (`../uiCoopColour.ts`).
import { COLOUR_DROP_CANARY, PICKED_CANARY, closeCoopColour, coopColourShown, openCoopColour } from '../uiCoopColour';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 173,
  open: openCoopColour,
  close: closeCoopColour,
  check: coopColourShown,
  canary: caught(COLOUR_DROP_CANARY, PICKED_CANARY),
};
export default STATE;
