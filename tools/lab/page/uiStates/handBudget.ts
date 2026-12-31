import { caught, type Steps } from '../uiKit';
import { unchanged } from '../handBudget';
import hands, { showHands } from './heroHands';

const state: Steps = {
  ...hands,
  order: 67,
  whenNamed: true,
  screen: '1280x720@1',
  open: lab => showHands(lab, true),
  canary: caught(unchanged),
};
export default state;
