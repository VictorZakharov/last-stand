// `lab ui`'s `guideVoice` state (`../uiKit.ts` `Steps`): the guide's tip on voice chat, every part inside its page.
import {
  closeGuidePage, GUIDE_PAGE_CANARY, guidePagePictures, guidePageShown, openGuideOn,
} from '../uiGuidePages';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';
import type { Lab } from '../lab';

const STATE: Steps = {
  order: 53,
  open: (lab: Lab) => openGuideOn(lab, 'tips', 'voice'),
  close: closeGuidePage,
  check: guidePageShown,
  pictures: (lab: Lab) => guidePagePictures(lab, ['.gd-p']),
  canary: caught(GUIDE_PAGE_CANARY),
};
export default STATE;
