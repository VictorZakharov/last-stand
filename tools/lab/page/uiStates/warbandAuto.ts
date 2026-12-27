// `lab ui`'s `warbandAuto` state (`../uiKit.ts` `Steps`): the light round a card on Autoplay, checked over a lap and
// filmed (`../uiWarbandAuto.ts`).
import { closeWarband, openWarband } from '../uiWarband';
import { AUTO_CANARY, autoLightFilm, autoLightShown } from '../uiWarbandAuto';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 558,
  inRun: true,
  open: (lab) => openWarband(lab, false),
  close: closeWarband,
  check: autoLightShown,
  pictures: autoLightFilm,
  canary: caught(AUTO_CANARY),
};
export default STATE;
