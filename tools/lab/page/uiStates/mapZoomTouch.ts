// `lab ui`'s `mapZoomTouch` state (`../uiKit.ts` `Steps`): the village's map brought closer by two fingers, dragged
// by one (`../uiMapZoom.ts`).
import { closeZooms, MAP_ZOOM_TOUCH_CANARIES, readVillageZoom, zoomPictures, zoomsFound } from '../uiMapZoom';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 145,
  open: (lab) => readVillageZoom(lab, true),
  close: closeZooms,
  check: zoomsFound(true),
  pictures: zoomPictures,
  canary: caught(...MAP_ZOOM_TOUCH_CANARIES),
};
export default STATE;
