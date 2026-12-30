// a part of the furniture's checks, chosen by its name (uiFurnitureKit.ts): the recital filmed for review (15 frames
// a second), from sitting down through its opening, then its final chord and standing up.
import { furnitureState, inHome } from '../furniture/uiFurnitureKit';
import type { Steps } from '../uiKit';
import { recital, SPINET_UNSEATED } from '../furniture/uiFurnitureRecital';

const STATE: Steps = {
  ...furnitureState({
    order: 307,
    screen: '640x640@1',
    run: (lab) => inHome(lab, () => recital(lab, 'film')),
    canary: SPINET_UNSEATED,
  }),
  // (past a state's limit: run with every other, it ended the page they were all on)
  whenNamed: true,
};
export default STATE;
