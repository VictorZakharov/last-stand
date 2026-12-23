// `lab ui`'s `cardsTogether` state (`../uiKit.ts` `Steps`): every two of the small cards at the top's middle shown at
// once (`../uiStudyCards.ts`).
import { closePerfAsk } from '../uiPerfAsk';
import { CARDS_TOGETHER_CANARY, cardsTogetherChecked, studyCardsPictures } from '../uiStudyCards';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 152,
  open: async (lab) => lab.step(1),
  close: closePerfAsk,
  check: (canary, lab) => cardsTogetherChecked(lab, canary),
  pictures: studyCardsPictures,
  canary: caught(CARDS_TOGETHER_CANARY),
};
export default STATE;
