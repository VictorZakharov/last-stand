// `lab ui`'s `castleMapTouch` state (`../uiKit.ts` `Steps`): Highwarden's large map on touch (`../uiCastleMap.ts`).
import {
  CASTLE_MAP_CANARIES, castleMapFound, castleMapPictures, closeCastleMap, openCastleMap,
} from '../uiCastleMap';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 134,
  open: (lab) => openCastleMap(lab, true),
  close: closeCastleMap,
  check: castleMapFound,
  pictures: async () => castleMapPictures(),
  canary: caught(...CASTLE_MAP_CANARIES),
};
export default STATE;
