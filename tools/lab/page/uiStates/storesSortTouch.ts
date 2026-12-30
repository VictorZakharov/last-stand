// `lab ui`'s `storesSortTouch` state (`../uiKit.ts` `Steps`): the inventory's sort button and the cog's orders tapped
// by a finger, by the Bag button's inventory alone and at the chest (`../uiSort.ts`).
import { closeSort, openSort, sortCheck, sortPictures, SORT_PLANT } from '../uiSort';
import { caught, type Steps } from '../uiKit';

const STATE: Steps = {
  order: 41,
  open: (lab) => openSort(lab, true),
  close: closeSort,
  check: (canary, lab) => sortCheck(canary, lab, true),
  pictures: (lab) => sortPictures(lab, true),
  canary: caught(SORT_PLANT),
};
export default STATE;
