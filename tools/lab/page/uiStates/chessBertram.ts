// A game against Bertram.
import type { Steps } from '../uiKit';
import { villagerGame } from '../uiVillagerChess';

const STATE: Steps = {
  order: 254,
  ...villagerGame('bertram'),
};
export default STATE;
