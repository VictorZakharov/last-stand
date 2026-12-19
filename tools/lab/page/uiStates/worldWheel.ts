// `lab ui`'s `worldWheel` state (`../uiKit.ts` `Steps`): the wheel over the world zooms the camera, after the pause
// menu has opened and closed (`../uiWorldWheel.ts`).
import { asked, caught } from '../uiKit';
import type { Steps } from '../uiKit';
import { closeWorldWheel, openWorldWheel, WHEEL_CANARY, wheelZooms } from '../uiWorldWheel';

const STATE: Steps = {
  order: 125,
  open: (lab) => openWorldWheel(lab, asked.canary),
  close: closeWorldWheel,
  check: (_canary, lab) => wheelZooms(lab),
  canary: caught(WHEEL_CANARY),
};
export default STATE;
