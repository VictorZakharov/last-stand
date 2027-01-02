// The windmill's door: held to go in and see its works turn (`enter`, data/houses/mill.ts). The mill itself is built by
// world/places/windmill.ts. Read by data/village.ts with every other place's file in this folder.
import type { VillageObject } from '../village';
import { MILL, MILL_DOOR } from '../windmill';

const s = Math.sin(MILL.facing), c = Math.cos(MILL.facing);

/** Its object, made as data/village.ts lists every place's. */
export const place = (): VillageObject => ({
  id: 'millDoor', use: 'enter', into: 'mill', at: [MILL.x + s * (MILL_DOOR + 0.1), MILL.z + c * (MILL_DOOR + 0.1)],
  reach: 2.0, stand: [MILL.x + s * (MILL_DOOR + 1.3), MILL.z + c * (MILL_DOOR + 1.3)],
  label: 1.6, tall: 2.3, name: 'Windmill', verb: 'Enter',
});
