// The walks `lab mapwalk` (`mapWalk.ts`) picks on the large map: from where, in which view, what's clicked, and what
// the player does on the way.
import type { ViewMode } from '../../../src/core/renderer';
import { byFountain } from '../../../src/data/castleGarden';
import { UPPER } from '../../../src/data/castleKeep';
import { KEEP, KEEP_ROOF } from '../../../src/data/castlePlan';
import { HOUSE_OBJECTS, type RoomId } from '../../../src/data/houses';
import type { MapSpot } from '../../../src/world/placeMap';

/** Where he starts: in which place (null: the village), on which of its floors, and which way he looks. */
export interface Start { room: RoomId | null; x: number; z: number; facing: number; floor?: number }

/** What the player does on the way: looks round himself, keeps his hand on the mouse as he sets out, opens the map to
 *  see where he is, or changes the view. */
export type OnTheWay = 'looks' | 'restless' | 'opensMap' | 'changesView';

/** One walk: from where, in which view, how many levels down the map is taken first (less than 0: up), and what's
 *  clicked. */
export interface Walk {
  id: string;
  from: Start;
  view: ViewMode;
  levels?: number;
  /** a spot of the map (m of the land it's of), or a name on it */
  click: MapSpot | string;
  /** the room he should end in, where a name goes into one; by default where the map says what's clicked leads */
  into?: RoomId;
  /** how near the spot he should end, where something stands on it (m) */
  near?: number;
  does?: OnTheWay;
}

const IN_VILLAGE: Start = { room: null, x: 0, z: 6, facing: 0 };
const IN_WARD: Start = { room: 'castle', x: 0, z: 14, facing: 0 };
const IN_HALL: Start = { room: 'castleKeep', x: 0, z: 6, facing: 0 };
const ON_ROOF: Start = { room: 'castle', x: KEEP.x + 2, z: KEEP.z + 12, facing: 0, floor: KEEP_ROOF };
const UPSTAIRS: Start = { room: 'castleHigh', x: 0, z: 0, facing: 0 };
const GALLERIES: Start = { room: 'castleKeep', x: -4.9, z: 0, facing: 0, floor: UPPER.top };
const exit = HOUSE_OBJECTS.find(({ id }) => id === 'castleKeepOut');
if (!exit) throw new Error("lab: mapwalk: the keep has no way out");
/** The keep's exit, also used to plant the upstairs door. */
export const KEEP_EXIT = exit;
/** Directly above the usual stand, well within reach horizontally even after settling. */
export const OVER_DOOR: Start = {
  room: 'castleKeep', x: KEEP_EXIT.stand[0], z: KEEP_EXIT.stand[1], facing: 0, floor: UPPER.top,
};
const BELOW: Start = { room: 'castleCellars', x: 0, z: 6, facing: 0 };

/** a spot of the ward behind him where he stands in it, clear of every name on a phone's map too */
export const FAR_WARD: MapSpot = [-12, -4];
/** past the ward's walls, at the sheet's corner */
export const PAST_WALLS: MapSpot = [-51, -65];
const GARDEN = byFountain(0, 8);
const inKeep = (x: number, z: number): MapSpot => [KEEP.x + x, KEEP.z + z];
/** the outer half of a coned turret, which nobody stands on: the roof's corner by it is as near as he comes */
const CONED_TURRET = inKeep(KEEP.turret.x + KEEP.turret.r * 0.5, KEEP.turret.z + KEEP.turret.r * 0.5);

/** Every walk, in turn. */
export const WALKS: readonly Walk[] = [
  { id: 'wardEyes', from: IN_WARD, view: 'first', click: FAR_WARD },
  { id: 'wardShoulder', from: IN_WARD, view: 'third', click: GARDEN },
  { id: 'wardAbove', from: IN_WARD, view: 'top', click: FAR_WARD },
  { id: 'looksRound', from: IN_WARD, view: 'first', click: GARDEN, does: 'looks' },
  { id: 'restless', from: IN_WARD, view: 'first', click: FAR_WARD, does: 'restless' },
  { id: 'changesView', from: IN_WARD, view: 'third', click: GARDEN, does: 'changesView' },
  { id: 'wardToTurret', from: IN_WARD, view: 'third', click: CONED_TURRET, near: 5 },
  { id: 'hallToSecond', from: IN_HALL, view: 'first', levels: -2, click: inKeep(3, 2) },
  { id: 'hallToGalleries', from: IN_HALL, view: 'third', levels: -1, click: inKeep(-5, 2) },
  { id: 'roofToTurret', from: ON_ROOF, view: 'first', click: CONED_TURRET, near: 5 },
  { id: 'roofToWard', from: ON_ROOF, view: 'first', click: FAR_WARD },
  { id: 'roofToGarden', from: ON_ROOF, view: 'third', click: GARDEN, does: 'opensMap' },
  { id: 'secondToStable', from: UPSTAIRS, view: 'third', click: 'Stable' },
  { id: 'overDoorToWard', from: OVER_DOOR, view: 'first', click: FAR_WARD },
  { id: 'galleriesToCellars', from: GALLERIES, view: 'first', levels: 2, click: inKeep(0, 2) },
  { id: 'cellarsToRoof', from: BELOW, view: 'third', levels: -4, click: inKeep(3, 12) },
  { id: 'wardToCellars', from: IN_WARD, view: 'first', levels: 4, click: inKeep(0, 2) },
  { id: 'villageGround', from: IN_VILLAGE, view: 'first', click: [-6, -8] },
  { id: 'villageHouse', from: IN_VILLAGE, view: 'third', click: 'Library', into: 'library' },
];
