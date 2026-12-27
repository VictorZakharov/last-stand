// `lab ui`'s `warband` state (`../uiKit.ts` `Steps`): a Versus mob player's cards, list and markers while he plays no
// foe, by the mouse (`../uiWarband.ts`).
import { closeWarband, openWarband, WARBAND_CANARIES, warbandPictures, warbandShown } from '../uiWarband';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 556,
  inRun: true,
  open: (lab) => openWarband(lab, false),
  close: closeWarband,
  check: warbandShown,
  pictures: warbandPictures,
  canary: caught(...Object.values(WARBAND_CANARIES)),
};
export default STATE;
