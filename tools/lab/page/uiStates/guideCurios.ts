// `lab ui`'s `guideCurios` state (`../uiKit.ts` `Steps`): the guide's longest page of words, the tip on Odo's curios
// and furniture, at its top. As one paragraph of 7,300 characters it was taller than any slot of the atlas and the
// page was blank; every state's texts are held to being drawn, and drawn sharp (`../textsWhole.ts`).
import {
  closeGuidePage, GUIDE_PAGE_CANARY, guidePagePictures, guidePageShown, openGuideOn,
} from '../uiGuidePages';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';
import type { Lab } from '../lab';

const STATE: Steps = {
  order: 43,
  open: (lab: Lab) => openGuideOn(lab, 'tips', 'curios'),
  close: closeGuidePage,
  check: guidePageShown,
  pictures: (lab: Lab) => guidePagePictures(lab, ['.gd-p']),
  canary: caught(GUIDE_PAGE_CANARY),
};
export default STATE;
