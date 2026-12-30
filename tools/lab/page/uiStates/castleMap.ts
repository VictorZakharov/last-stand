// `lab ui`'s `castleMap` state (`../uiKit.ts` `Steps`): Highwarden's large map by its keys (`../uiCastleMap.ts`).
import {
  CASTLE_MAP_CANARIES, castleMapFound, castleMapPictures, closeCastleMap, openCastleMap,
} from '../uiCastleMap';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 133,
  open: (lab) => openCastleMap(lab, false),
  close: closeCastleMap,
  check: castleMapFound,
  pictures: async () => castleMapPictures(),
  canary: caught(...CASTLE_MAP_CANARIES),
};
export default STATE;
