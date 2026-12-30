// `lab ui`'s `mapInHouse` state (`../uiKit.ts` `Steps`): the large map in the village's houses
// (`../uiMapInHouse.ts`).
import {
  closeMapInHouse, MAP_IN_HOUSE_CANARIES, mapInHouseFound, mapInHousePictures, openMapInHouse,
} from '../uiMapInHouse';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 147,
  open: openMapInHouse,
  close: closeMapInHouse,
  check: mapInHouseFound,
  pictures: async () => mapInHousePictures(),
  canary: caught(...MAP_IN_HOUSE_CANARIES),
};
export default STATE;
