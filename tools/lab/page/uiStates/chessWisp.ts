import type { Steps } from '../uiKit';
import { homeGame } from '../uiVillagerChess';

const STATE: Steps = {
  order: 263,
  ...homeGame(true),
};
export default STATE;
