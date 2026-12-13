// Start at Hollis’s board without talking to him.
import type { Steps } from '../uiKit';
import { villagerGame } from '../uiVillagerChess';

const STATE: Steps = {
  order: 259,
  ...villagerGame('hollis', true),
};
export default STATE;
