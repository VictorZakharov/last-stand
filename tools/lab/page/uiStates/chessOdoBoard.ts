// Start at Odo’s board without talking to him.
import type { Steps } from '../uiKit';
import { villagerGame } from '../uiVillagerChess';

const STATE: Steps = {
  order: 258,
  ...villagerGame('odo', true),
};
export default STATE;
