// The village's own large map (mapSheetArt.ts paints it on its parchment, ui/villageMap.ts shows it): what of the village
// it shows, every roof's courses, the paving's stones, the trees' crowns, the hall open. Painted by a worker
// (villageSheet.worker.ts), and on the page where there is none.
import type { Spot } from '../data/village';
import type { PlaceSheet } from '../world/placeMap';
import { villageTrees, type TreeSeen } from '../world/villageTreesSeen';
import { onSheet } from './mapSheetArt';
import { lampsKey, lampsStanding, type StreetLamps } from './villageMinimapLamps';
import { drawnOutside } from './sheetAside';
import type { SheetAsk } from './sheetTold';
import { VIEW, wardenhollow } from './villageMapPlan';
import { mapViews, villageCentre } from './roadMap';
import { paintRoad } from './roadMapArt';
import { drawVillagePlan } from './villageMinimap';
import { mottleGround, warmMinimapTilesSteps } from './villageMinimapDetail';
import { villageSpot } from './villageSpots';

export { VIEW };

/** What the worker is asked besides: what of the village stands where its build put it. */
export interface VillageAsk extends SheetAsk { trees: readonly TreeSeen[]; lamps: StreetLamps }

const worker = (): Worker => new Worker(new URL('./villageSheet.worker.ts', import.meta.url), { type: 'module' });

/** The parchment with nothing painted on it, drawn by the same worker. */
export const bareAside = (): Promise<Uint32Array | null> => drawnOutside(worker, { words: {}, bare: true });

/** The village's map, as a place's own is described. Its names are the page's (ui/villageMap.ts). */
export const VILLAGE_SHEET: PlaceSheet = {
  id: 'village', title: 'Wardenhollow', view: VIEW, indoors: false,
  at: (x, z) => [x, z],
  names: () => [],
  spotAt: villageSpot,
  drawnFrom: () => `${villageTrees.length} trees ${lampsKey()} lamps`,
  painted: () => wardenhollow(),
  aside: (words) => drawnOutside(worker, { words, trees: villageTrees, lamps: lampsStanding() } satisfies VillageAsk),
};

/** A point of the world (x, z) as a share of the sheet across and down. */
export const toSheet = (x: number, z: number): Spot => onSheet(VIEW, x, z);

/** Both settlements and the road between them, drawn as shapes on the same folding sheet. */
export const ROAD_SHEET: PlaceSheet = {
  id: 'wagon', title: 'Highwarden Road', view: mapViews.region, indoors: false,
  at: (x, z) => [x, z],
  names: () => [],
  spotAt: () => null,
  drawnFrom: VILLAGE_SHEET.drawnFrom,
  painted: () => ({
    title: 'Highwarden Road', view: mapViews.region,
    * paint(c, metre) {
      yield* warmMinimapTilesSteps();
      c.save();
      c.setTransform(1, 0, 0, 1, villageCentre[0] * metre, villageCentre[1] * metre);
      mottleGround(c, metre, 320, () => c.beginPath());
      drawVillagePlan(c, metre);
      c.restore();
      yield;
      paintRoad(c, 'region');
    },
  }),
};
