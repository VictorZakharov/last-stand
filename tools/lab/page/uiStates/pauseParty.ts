// `lab ui`'s `pauseParty` state (`../uiKit.ts` `Steps`): the pause menu in a party's run at its fullest, the note that
// the game goes on over its tabs (`../uiPauseFullest.ts`).
import { asked, caught, type Steps } from '../uiKit';
import { PAUSE_CANARY } from '../uiPause';
import { closePauseWith, everyTabShown, fullTabsPictured, openPauseWith } from '../uiPauseFullest';

const STATE: Steps = {
  order: 424,
  inRun: true,
  open: () => openPauseWith('#pause .pause-note', asked.canary),
  close: closePauseWith,
  check: (_canary, lab) => everyTabShown(lab, 'in a party'),
  pictures: (lab) => fullTabsPictured(lab, 'in a party'),
  canary: caught(PAUSE_CANARY),
};
export default STATE;
