// The watchtowers' objects (data/watchtowers.ts): each one's ladder, and up on it its archer and the way down.
import type { VillageObject } from '../village';
import { TOWERS, towerObjects } from '../watchtowers';

export const place = (): VillageObject[] => TOWERS.flatMap(towerObjects);
