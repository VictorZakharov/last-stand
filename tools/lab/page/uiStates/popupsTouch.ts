// `lab ui`'s `popupsTouch` state (`../uiKit.ts` `Steps`): every small card
// that pops up over the game, one at a time, on touch
// (`../uiPopups.ts`).
import { closePopups, openPopupsTouch, POPUP_CANARY, popupPictures, popupsShown } from '../uiPopups';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 143,
  open: openPopupsTouch,
  close: closePopups,
  check: (canary, lab) => popupsShown(lab, 'popupsTouch', canary),
  pictures: popupPictures,
  canary: caught(POPUP_CANARY),
};
export default STATE;
