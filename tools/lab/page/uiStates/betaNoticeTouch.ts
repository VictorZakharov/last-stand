// `lab ui`'s `betaNoticeTouch` state (`../uiKit.ts` `Steps`): what the player is told of a beta feature, on touch
// (`../uiBetaNotice.ts`).
import { betaNoticePictured, betaNoticeShown, closeBetaNotice, openBetaNotice, SCREEN_CANARY } from '../uiBetaNotice';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 63,
  open: (lab) => openBetaNotice(lab, true),
  close: closeBetaNotice,
  check: (canary, lab) => betaNoticeShown('betaNoticeTouch', canary, lab),
  pictures: betaNoticePictured,
  canary: caught(SCREEN_CANARY),
};
export default STATE;
