// A game against Hollis.
import type { Steps } from '../uiKit';
import { villagerGame } from '../uiVillagerChess';

const STATE: Steps = {
  order: 265,
  ...villagerGame('hollis'),
};
export default STATE;
