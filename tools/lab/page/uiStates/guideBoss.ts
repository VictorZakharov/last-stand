// `lab ui`'s `guideBoss` state (`../uiKit.ts` `Steps`): the guide's a boss's page, his bars and his calls for
// help along a minute (`../uiGuidePages.ts`).
import {
  closeGuidePage, GUIDE_PAGE_CANARY, guidePagePictures, guidePageShown, openBossPage,
} from '../uiGuidePages';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';
import { realWait, type Lab } from '../lab';
import { inGuide } from '../guideShown';

const STATE: Steps = {
  order: 46,
  async open(lab) {
    await openBossPage(lab);
    // The index portraits are handed to the renderer over several frames.
    // Capture the populated page, keeping a bound if a portrait cannot load.
    for (let i = 0; i < 40 && inGuide('.gd-pic.waiting'); i++) {
      await realWait(6);
      await lab.step(3);
    }
  },
  close: closeGuidePage,
  check: guidePageShown,
  pictures: (lab: Lab) => guidePagePictures(lab, ['.gd-bars', '.gd-timeline']),
  canary: caught(GUIDE_PAGE_CANARY),
};
export default STATE;
