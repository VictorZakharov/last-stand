// `lab ui`'s `castleMapZoom` state (`../uiKit.ts` `Steps`): Highwarden's map brought closer, in the ward and in the
// keep (`../uiMapZoom.ts`).
import { closeZooms, MAP_ZOOM_CASTLE_CANARIES, readCastleZoom, zoomPictures, zoomsFound } from '../uiMapZoom';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 146,
  open: readCastleZoom,
  close: closeZooms,
  check: zoomsFound(false),
  pictures: zoomPictures,
  canary: caught(...MAP_ZOOM_CASTLE_CANARIES),
};
export default STATE;
