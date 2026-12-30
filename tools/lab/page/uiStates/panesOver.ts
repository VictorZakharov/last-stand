// `lab ui`'s `panesOver` state (`../uiKit.ts` `Steps`): the frame rate's overlay over every window (`../panesOver.ts`).
import { closePanesOver, openPanesOver, PANES_CANARY, panesOverFound, panesOverPictures } from '../panesOver';
import { caught, type Steps } from '../uiKit';

const STATE: Steps = {
  order: 156,
  open: openPanesOver,
  close: closePanesOver,
  check: panesOverFound,
  pictures: panesOverPictures,
  canary: caught(PANES_CANARY),
};
export default STATE;
