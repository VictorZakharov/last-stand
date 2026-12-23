// `lab ui`'s `studyCards` state (`../uiKit.ts` `Steps`): the small cards at the top's middle under a study's tracker
// (`../uiStudyCards.ts`).
import { closePerfAsk } from '../uiPerfAsk';
import { openStudyCards, STUDY_CARDS_CANARY, studyCardsChecked, studyCardsPictures } from '../uiStudyCards';
import { closeTrack } from '../uiStudyTrack';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 151,
  open: openStudyCards,
  close: async (lab) => {
    closePerfAsk();
    await closeTrack(lab);
  },
  check: (canary, lab) => studyCardsChecked(lab, canary),
  pictures: studyCardsPictures,
  canary: caught(STUDY_CARDS_CANARY),
};
export default STATE;
