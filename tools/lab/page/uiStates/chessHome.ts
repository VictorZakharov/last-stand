import type { Steps } from '../uiKit';
import { homeGame } from '../uiVillagerChess';

const STATE: Steps = {
  order: 261,
  ...homeGame(),
};
export default STATE;
