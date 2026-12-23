// `lab ui`'s `perfAskWindow` state (`../uiKit.ts` `Steps`): a window opened with the performance report's prompt
// already up, the prompt away while it's open (`../uiPerfAsk.ts`).
import { closePerfAskWindow, openPerfAskWindow, perfAskUnderWindow, WINDOW_CANARY } from '../uiPerfAsk';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 141,
  open: openPerfAskWindow,
  close: closePerfAskWindow,
  check: perfAskUnderWindow,
  canary: caught(WINDOW_CANARY),
};
export default STATE;
