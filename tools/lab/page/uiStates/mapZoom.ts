// `lab ui`'s `mapZoom` state (`../uiKit.ts` `Steps`): the village's map brought closer by the wheel, dragged and put
// away (`../uiMapZoom.ts`).
import { closeZooms, MAP_ZOOM_CANARIES, readVillageZoom, zoomPictures, zoomsFound } from '../uiMapZoom';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 139,
  open: (lab) => readVillageZoom(lab, false),
  close: closeZooms,
  check: zoomsFound(false),
  pictures: zoomPictures,
  canary: caught(...MAP_ZOOM_CANARIES),
};
export default STATE;
