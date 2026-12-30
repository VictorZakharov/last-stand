// `lab ui`'s `mapOpening` state (`../uiKit.ts` `Steps`): the village's large map out at once and lying flat with no
// flicker (`../uiMapOpening.ts`).
import {
  closeOpenings, MAP_OPENING_CANARIES, openingPictures, openingsFound, readVillageOpenings,
} from '../uiMapOpening';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 137,
  open: readVillageOpenings,
  close: closeOpenings,
  check: openingsFound,
  pictures: openingPictures,
  canary: caught(...MAP_OPENING_CANARIES),
};
export default STATE;
