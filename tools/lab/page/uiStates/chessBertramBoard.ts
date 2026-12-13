// Challenge the keeper from the table.
import type { Steps } from '../uiKit';
import { villagerGame } from '../uiVillagerChess';

const STATE: Steps = {
  order: 262,
  ...villagerGame('bertram', true),
};
export default STATE;
