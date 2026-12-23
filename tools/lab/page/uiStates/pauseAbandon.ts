// `lab ui`'s `pauseAbandon` state (`../uiKit.ts` `Steps`): the pause menu's Abandon run, clicked and
// held through at smooth and slow frame rates (`../uiPause.ts`, `../uiAbandonHeld.ts`).
import { ABANDON_CANARY, closePauseAbandon, openPauseAbandon, pauseAbandonChecked } from '../uiPause';
import { FILL_CANARY } from '../uiAbandonHeld';
import { asked, caught, runSetUp } from '../uiKit';
import type { Steps } from '../uiKit';

/** The menu closed, the run abandoned: the next run state sets one up again. */
function closeAbandoned(): void {
  closePauseAbandon();
  runSetUp.ready = false;
}

const STATE: Steps = {
  order: 470,
  inRun: true,
  open: (lab) => openPauseAbandon(lab, asked.canary),
  close: closeAbandoned,
  check: (canary, lab) => pauseAbandonChecked(lab, canary),
  canary: caught(ABANDON_CANARY, FILL_CANARY),
};
export default STATE;
