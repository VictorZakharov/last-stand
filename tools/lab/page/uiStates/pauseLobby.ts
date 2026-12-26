// `lab ui`'s `pauseLobby` state (`../uiKit.ts` `Steps`): the pause menu in the village: its Performance tab filled as
// it opens (`../uiTabFilled.ts`), and its time of day (`../uiHour.ts`).
import { closePauseLobby, HOUR_CANARY, HOUR_TAB_CANARY, hourShown, openPauseLobby } from '../uiHour';
import { caught } from '../uiKit';
import type { Found, Steps } from '../uiKit';
import { FILLED_CANARY, performanceFilled } from '../uiTabFilled';

/** What the state's two checks found, the tab's first: the hour's moves the slider. */
function checked(canary: boolean): Found {
  const filled = performanceFilled(canary);
  const hour = hourShown(canary);
  return { lines: [...filled.lines, ...hour.lines], problems: [...filled.problems, ...hour.problems] };
}

const STATE: Steps = {
  order: 150,
  open: openPauseLobby,
  close: closePauseLobby,
  check: checked,
  canary: caught(FILLED_CANARY, HOUR_CANARY, HOUR_TAB_CANARY),
};
export default STATE;
