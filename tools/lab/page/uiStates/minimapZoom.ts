// `lab ui`'s `minimapZoom` state (`../uiKit.ts` `Steps`): the minimap's zoom played in the village with the mouse, its
// buttons clicked and the wheel turned over it (`../minimapZoomRead.ts`).
import { closeVillageHud, openVillageHud } from '../uiVillageHud';
import {
  keepAcross, zoomPictures, zoomRound, ZOOM_DEAD_CANARY, ZOOM_SQUARE_CANARY,
  ZOOM_UNFOLLOWED_CANARY,
} from '../minimapZoomRead';
import { ZOOM_JUMPS_CANARY } from '../minimapZoomGlide';
import { placePictures } from '../minimapZoomPlaces';
import { caught, type Steps } from '../uiKit';

/** how far from the village's middle the hero is placed to read the map follow him (m) */
const ASIDE = 6;

const STATE: Steps = {
  order: 225,
  open: (lab) => openVillageHud(lab, false),
  async close(lab) {
    await keepAcross(lab, Infinity);
    closeVillageHud();
  },
  check: (canary, lab) => zoomRound(lab, canary, false, 'minimapZoom', ASIDE),
  pictures: async lab => [
    ...(await zoomPictures(lab, 'minimapZoom', ASIDE)),
    ...(await placePictures(lab, 'minimapZoom')),
  ],
  canary: caught(ZOOM_DEAD_CANARY, ZOOM_JUMPS_CANARY, ZOOM_UNFOLLOWED_CANARY, ZOOM_SQUARE_CANARY),
};
export default STATE;
