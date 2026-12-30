// `lab ui`'s `bagTouch` state (`../uiKit.ts` `Steps`): the chest open on touch, nothing of the screen's edges drawn
// over the bag and its title's buttons a finger's size (`../uiBagTouch.ts`).
import { BAG_PLANTS, bagTouchCheck, chatShown } from '../uiBagTouch';
import { closeSort, openSort } from '../uiSort';
import { caught, type Steps } from '../uiKit';

/** lets the chat's button go, as `open` showed it */
let letGo: (() => void) | undefined;

const STATE: Steps = {
  order: 52,
  open: async (lab) => {
    await openSort(lab, true);
    letGo = chatShown();
  },
  close: (lab) => {
    letGo?.();
    letGo = undefined;
    return closeSort(lab);
  },
  check: bagTouchCheck,
  canary: caught(...BAG_PLANTS),
};
export default STATE;
