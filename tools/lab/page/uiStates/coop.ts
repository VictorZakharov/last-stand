// `lab ui`'s `coop` state (`../uiKit.ts` `Steps`): the Play together dialog opened by its button (`../uiCoop.ts`).
import { closeCoopDialog, COOP_CANARY, coopShown, openCoopPicked } from '../uiCoop';
import { plantsCaught } from '../uiKit';
import { tickCanaries } from '../uiCoopServerTick';
import { STILL_CANARY } from '../uiCoopStill';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 170,
  open: openCoopPicked,
  close: closeCoopDialog,
  check: (canary, lab) => coopShown('coop', canary, lab),
  canary: (found, state) => plantsCaught(found, state, tickCanaries([COOP_CANARY, STILL_CANARY])),
};
export default STATE;
