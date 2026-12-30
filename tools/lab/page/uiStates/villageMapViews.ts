// `lab ui`'s `villageMapViews` state (`../uiKit.ts` `Steps`): the village's map opened and put away again and
// again in every view, motion let run (`../uiVillageMapViews.ts`).
import {
  closeVillageMapViews, MAP_MARGIN_CANARY, MAP_UNDER_CANARY, MAP_VIEW_CANARY, openVillageMapViews,
  villageMapViewsCheck, villageMapViewsPictures,
} from '../uiVillageMapViews';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 214,
  open: openVillageMapViews,
  close: closeVillageMapViews,
  check: villageMapViewsCheck,
  pictures: villageMapViewsPictures,
  canary: caught(MAP_UNDER_CANARY, MAP_MARGIN_CANARY, MAP_VIEW_CANARY),
};
export default STATE;
