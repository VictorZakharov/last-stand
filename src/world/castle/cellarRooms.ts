// The keep's cellars (data/castleCellars.ts), built as any floor that's a place of its own is (floorPlace.ts): vaulted in
// stone, no window anywhere, lit by its lanterns alone, and its rooms stocked in turn.
import { CELLAR_HANDS, CELLAR_PLAN, CELLARS_HIGH, type CellarRoomId } from '../../data/castleCellars';
import { ARCHES } from '../../data/castleStairs';
import type { Node } from '../../engine/api/index.ts';
import type { Room } from '../rooms';
import { aleCellar, coldLarder, grainStore, siegeStores } from './cellarStores';
import { cells, gaolersRoom, greatVault, wellRoom } from './cellarWorks';
import { buildFloor, type FloorBuild, type FloorLamp } from './floorPlace';
import { cellarMap } from './map/keepMaps';
import { stoneVaults, vaultColumns } from './stoneVaults';

/** a store's lantern, a small room's, and the great vault's two that cast */
const LAMP = { color: 0xffcf94, intensity: 14, reach: 14 }, SMALL = { color: 0xffcf94, intensity: 9, reach: 9 };
const GREAT = { color: 0xffc682, intensity: 15.5, reach: 17 };
const LAMPS: readonly FloorLamp[] = [
  { at: [0, 2.5], casts: true, ...GREAT }, { at: [0, 8.8], casts: true, ...GREAT },
  { at: [0, -6.3], ...LAMP },
  { at: [-11.3, -7.5], ...LAMP }, { at: [-11.3, -1.6], ...LAMP }, { at: [-11.3, 7.9], ...LAMP },
  { at: [10.9, 8.4], ...LAMP }, { at: [11.3, -9.7], ...LAMP, reach: 11 },
  { at: [8.4, -1.35], ...SMALL }, { at: [13.6, -1.35], ...SMALL },
];

const CELLARS: FloorBuild<CellarRoomId> = {
  id: 'castleCellars', plan: CELLAR_PLAN, high: CELLARS_HIGH, arches: ARCHES.cellars, hands: CELLAR_HANDS, map: cellarMap, lamps: LAMPS, sky: { night: 1.8, day: 1.8 },
  stone: (mats) => mats.wall,
  windows: () => [],
  floorOf: (_room, mats) => mats.flags,
  ceiling: (node, mats) => stoneVaults(node, mats, mats.wall),
  dress: {},
  *furnish(yard, shell) {
    vaultColumns(yard);
    yield;
    for (const room of [siegeStores, coldLarder, aleCellar, wellRoom, greatVault, grainStore, gaolersRoom, cells]) {
      room(yard, shell);
      yield;
    }
  },
};

/** The cellars built into `group`. */
export const buildCellars = (group: Node): Generator<void | PromiseLike<unknown>, Room, undefined> => buildFloor(group, CELLARS);
