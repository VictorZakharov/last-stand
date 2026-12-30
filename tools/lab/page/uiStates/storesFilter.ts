// `lab ui`'s `storesFilter` state (`../uiKit.ts` `Steps`): the chest with the stat filter set to two stats and the
// inventory full, its title at its longest: the filter's chips and the buttons in the row, and a press of the sort
// button under the filter (`../uiSort.ts`).
import { closeSort, filterCheck, openFilter, SORT_PLANT } from '../uiSort';
import { caught, type Steps } from '../uiKit';

const STATE: Steps = {
  order: 42,
  open: openFilter,
  close: closeSort,
  check: filterCheck,
  canary: caught(SORT_PLANT),
};
export default STATE;
