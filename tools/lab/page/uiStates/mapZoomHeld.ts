// `lab ui`'s `mapZoomHeld` state (`../uiKit.ts` `Steps`): the large map brought closer while he holds it, through his
// eyes (`../mapZoomHeld.ts`).
import {
  closeMapZoomHeld, MAP_ZOOM_HELD_CANARIES, mapZoomHeldFound, mapZoomHeldPictures, openMapZoomHeld,
} from '../mapZoomHeld';
import { caught, type Steps } from '../uiKit';

const STATE: Steps = {
  order: 154,
  open: openMapZoomHeld,
  close: closeMapZoomHeld,
  check: mapZoomHeldFound,
  pictures: mapZoomHeldPictures,
  canary: caught(...MAP_ZOOM_HELD_CANARIES),
};
export default STATE;
