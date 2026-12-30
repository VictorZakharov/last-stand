// What's painted on the village's large map (villageMapArt.ts), apart from the page: its worker loads this.
import type { SheetPainted } from './mapSheetArt';
import { drawVillagePlan } from './villageMinimap';
import { warmMinimapTilesSteps } from './villageMinimapDetail';
import type { StreetLamps } from './villageMinimapLamps';

/** what the map shows of the world (m): x and z from, to, the parchment's shape (the crypt's court reaches 46 m east:
 *  at 39 it ran off the parchment's edge; the palisade goes round the hall of heroes' back at 39 m north; both a fifth
 *  further out again in the village grown, data/villageGrown.ts) */
export const VIEW = { x0: -65.4, x1: 65.4, z0: -52.8, z1: 52.8 };

/** The village on its map, its street lamps at `lamps` (left out: the game's). */
export const wardenhollow = (lamps?: StreetLamps): SheetPainted => ({
  title: 'Wardenhollow',
  view: VIEW,
  * paint(c, metre) {
    yield* warmMinimapTilesSteps();
    // (its plan is drawn in px round the world's middle, scaled by itself: in metres as well, it was the fountain alone)
    c.setTransform(1, 0, 0, 1, -VIEW.x0 * metre, -VIEW.z0 * metre);
    drawVillagePlan(c, metre, lamps);
  },
});
