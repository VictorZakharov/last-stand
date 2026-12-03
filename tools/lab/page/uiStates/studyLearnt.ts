// `lab ui`'s `studyLearnt` state (`../uiKit.ts` `Steps`): "Insight learnt" in the library, by the mouse, against the
// screen's right edge (`../uiLearnt.ts`).
import { closeLearnt, learntChecked, LEARNT_CANARY, openLearnt } from '../uiLearnt';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 241,
  open: (lab) => openLearnt(lab, false),
  close: closeLearnt,
  check: (canary, lab) => learntChecked(lab, 'studyLearnt', canary),
  canary: caught(LEARNT_CANARY),
};
export default STATE;
