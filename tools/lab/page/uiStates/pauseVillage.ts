// `lab ui`'s `pauseVillage` state (`../uiKit.ts` `Steps`): the pause menu in the village at its fullest, Install at its
// foot and the time of day on its Performance tab (`../uiPauseFullest.ts`).
import { asked, caught, type Steps } from '../uiKit';
import { PAUSE_CANARY } from '../uiPause';
import { closePauseWith, everyTabShown, fullTabsPictured, openPauseWith } from '../uiPauseFullest';

const STATE: Steps = {
  order: 153,
  open: () => openPauseWith('#btn-install', asked.canary),
  close: closePauseWith,
  check: (_canary, lab) => everyTabShown(lab, 'in the village with Install'),
  pictures: (lab) => fullTabsPictured(lab, 'in the village'),
  canary: caught(PAUSE_CANARY),
};
export default STATE;
