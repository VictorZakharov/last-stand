// A game against Odo.
import type { Steps } from '../uiKit';
import { villagerGame } from '../uiVillagerChess';

const STATE: Steps = {
  order: 256,
  ...villagerGame('odo'),
};
export default STATE;
