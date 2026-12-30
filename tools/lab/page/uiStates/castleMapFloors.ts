// `lab ui`'s `castleMapFloors` state (`../uiKit.ts` `Steps`): Highwarden's large map on the keep's roof, its
// galleries, its upper rooms and its cellars, and laid again as he comes to another floor with it open
// (`../uiCastleMap.ts`). Apart from `castleMap`, so the two run side by side.
import {
  CASTLE_FLOORS_CANARIES, castleFloorsFound, castleMapPictures, closeCastleMap, openCastleFloors,
} from '../uiCastleMap';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 136,
  open: openCastleFloors,
  close: closeCastleMap,
  check: castleFloorsFound,
  pictures: async () => castleMapPictures(),
  canary: caught(...CASTLE_FLOORS_CANARIES),
};
export default STATE;
