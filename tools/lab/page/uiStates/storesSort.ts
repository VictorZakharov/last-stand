// `lab ui`'s `storesSort` state (`../uiKit.ts` `Steps`): the inventory's sort button pressed by the mouse, by I alone
// and at the chest, by each order (`../uiSort.ts`).
import { closeSort, openSort, sortCheck, sortPictures, SORT_PLANT } from '../uiSort';
import { caught, type Steps } from '../uiKit';

const STATE: Steps = {
  order: 36,
  open: (lab) => openSort(lab),
  close: closeSort,
  check: (canary, lab) => sortCheck(canary, lab),
  pictures: (lab) => sortPictures(lab),
  canary: caught(SORT_PLANT),
};
export default STATE;
