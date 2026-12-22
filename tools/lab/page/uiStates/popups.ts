// `lab ui`'s `popups` state (`../uiKit.ts` `Steps`): every small card that pops up over the game, one at a time
// (`../uiPopups.ts`).
import { closePopups, POPUP_CANARY, popupPictures, popupsShown } from '../uiPopups';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 142,
  open: closePopups,
  close: closePopups,
  check: (canary, lab) => popupsShown(lab, 'popups', canary),
  pictures: popupPictures,
  canary: caught(POPUP_CANARY),
};
export default STATE;
