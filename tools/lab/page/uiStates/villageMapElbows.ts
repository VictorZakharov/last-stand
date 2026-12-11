// `lab ui`'s `villageMapElbows` state (`../uiKit.ts` `Steps`): his elbows as the village's map comes into his hands
// and goes, through his eyes (`../uiVillageMapElbows.ts`).
import {
  closeVillageMapElbows, MAP_ELBOW_CANARY, openVillageMapElbows, villageMapElbowsCheck, villageMapElbowsPictures,
} from '../uiVillageMapElbows';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 215,
  open: openVillageMapElbows,
  close: closeVillageMapElbows,
  check: villageMapElbowsCheck,
  pictures: villageMapElbowsPictures,
  canary: caught(MAP_ELBOW_CANARY),
};
export default STATE;
