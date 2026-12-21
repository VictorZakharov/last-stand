// `lab ui`'s `coopAiHeroes` state (`../uiKit.ts` `Steps`): Play together's create page in Versus mode, 4 AI heroes
// at Expert asked for (`../uiCoopAi.ts`).
import { AI_ROWS_CANARY, closeCoopAi, coopAiShown, openCoopAi } from '../uiCoopAi';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 172,
  open: openCoopAi,
  close: closeCoopAi,
  check: coopAiShown,
  canary: caught(AI_ROWS_CANARY),
};
export default STATE;
