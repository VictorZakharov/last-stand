// `lab ui`'s `betaNotice` state (`../uiKit.ts` `Steps`): what the player is told of a beta feature
// (`../uiBetaNotice.ts`).
import { betaNoticePictured, betaNoticeShown, closeBetaNotice, openBetaNotice, SCREEN_CANARY } from '../uiBetaNotice';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 62,
  open: (lab) => openBetaNotice(lab, false),
  close: closeBetaNotice,
  check: (canary, lab) => betaNoticeShown('betaNotice', canary, lab),
  pictures: betaNoticePictured,
  canary: caught(SCREEN_CANARY),
};
export default STATE;
