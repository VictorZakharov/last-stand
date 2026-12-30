// `lab ui`'s `castleMapOpening` state (`../uiKit.ts` `Steps`): Highwarden's large map out at once and lying flat with
// no flicker (`../uiMapOpening.ts`).
import {
  closeOpenings, MAP_OPENING_CANARIES, openingPictures, openingsFound, readCastleOpenings,
} from '../uiMapOpening';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 138,
  open: readCastleOpenings,
  close: closeOpenings,
  check: openingsFound,
  pictures: openingPictures,
  canary: caught(...MAP_OPENING_CANARIES),
};
export default STATE;
