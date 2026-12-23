// The Homestead's display spots standing in the room now, for the checks that go through each of them: a commissioned
// table's top is a spot too (`TABLE_SPOTS` in `data/decor.ts`), and while its table waits in storage the menu, the
// spot's dialog and the room show none of it.
import { SPOT_IDS, type SpotId } from '../../../src/data/decor';
import { spotAvailable } from '../../../src/furniture/world/furniture';

/** The display spots a curio can be seen on in the room as it's furnished, in the menu's order. */
export const standingSpots = (): SpotId[] => SPOT_IDS.filter(spotAvailable);
