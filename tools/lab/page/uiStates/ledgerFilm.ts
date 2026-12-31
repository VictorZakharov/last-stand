// Bram's day book at normal speed, three simulation ticks per frame, 20 fps.
import { ledgerState } from './ledger';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  ...ledgerState(true),
  order: 192,
  screen: '960x600@1',
};
export default STATE;
