// The Sunscour's portal on the grass at the village's south end, there for now (its way in is to change: data/village.ts
// `DESERT_PORTAL`): its object, used as the two ways out's portals are. Read by data/village.ts with every other place's
// file in this folder; its gate is built by world/places/desertPortal.ts.
import { portalObject, type VillageObject } from '../village';

/** Its object, made as data/village.ts lists every place's (its spot read then, once the plan is made). */
export const place = (): VillageObject => portalObject('desert', 'Portal to Sunscour', 'Enter Sunscour');
