// `lab ui`'s `warbandTouch` state (`../uiKit.ts` `Steps`): a ghost's cards, list and markers while he plays no
// foe, by a finger (`../uiWarband.ts`).
import { closeWarband, openWarband, WARBAND_CANARIES, warbandPictures, warbandShown } from '../uiWarband';
import { CARDS_LOW } from '../uiWarbandHeroes';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 557,
  inRun: true,
  open: (lab) => openWarband(lab, true),
  close: closeWarband,
  check: warbandShown,
  pictures: warbandPictures,
  canary: caught(...Object.values(WARBAND_CANARIES), CARDS_LOW),
};
export default STATE;
