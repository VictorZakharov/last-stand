// `lab ui`'s `studyLearntTouch` state (`../uiKit.ts` `Steps`): "Insight learnt" in the library, on touch, against the
// screen's right edge (`../uiLearnt.ts`).
import { closeLearnt, learntChecked, LEARNT_CANARY, openLearnt } from '../uiLearnt';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 242,
  open: (lab) => openLearnt(lab, true),
  close: closeLearnt,
  check: (canary, lab) => learntChecked(lab, 'studyLearntTouch', canary),
  canary: caught(LEARNT_CANARY),
};
export default STATE;
