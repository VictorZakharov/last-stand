// `lab ui`'s `castleMapHeld` state (`../uiKit.ts` `Steps`): Highwarden's map brought closer while he holds it, through
// his eyes, out in its ward and in the keep's hall (`../mapZoomHeld.ts`).
import {
  closeMapZoomHeld, MAP_ZOOM_HELD_CANARIES, mapZoomHeldFound, mapZoomHeldPictures, openMapHeldInCastle,
} from '../mapZoomHeld';
import { leaveCastle } from '../minimapCastleStands';
import { caught, type Steps } from '../uiKit';

const STATE: Steps = {
  order: 158,
  open: openMapHeldInCastle,
  close: async (lab) => {
    await closeMapZoomHeld(lab);
    leaveCastle();
  },
  check: mapZoomHeldFound,
  pictures: mapZoomHeldPictures,
  canary: caught(...MAP_ZOOM_HELD_CANARIES),
};
export default STATE;
