// `lab ui`'s `villageMapResized` state (`../uiKit.ts` `Steps`): the village's map open as the window changes size
// (`../uiVillageMapResized.ts`).
import {
  closeVillageMapResized, openVillageMapResized, VILLAGE_MAP_RESIZED_CANARY, villageMapResized,
} from '../uiVillageMapResized';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 187,
  open: openVillageMapResized,
  close: closeVillageMapResized,
  check: villageMapResized,
  canary: caught(VILLAGE_MAP_RESIZED_CANARY),
};
export default STATE;
