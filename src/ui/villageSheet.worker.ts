// The village's large map drawn off the page (villageMapArt.ts asks for it, sheetTold.ts).
import { villageTrees } from '../world/villageTreesSeen';
import { answerWith } from './sheetTold';
import type { VillageAsk } from './villageMapArt';
import { wardenhollow } from './villageMapPlan';

self.onmessage = ({ data }: MessageEvent<VillageAsk>) => {
  if (data.trees) villageTrees.splice(0, villageTrees.length, ...data.trees);
  answerWith(data, () => wardenhollow(data.lamps));
};
