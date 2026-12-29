// The keep's second floor (data/castleHigh.ts), built as any floor that's a place of its own is (floorPlace.ts): what its
// walls, floors, windows and ten lights are, and its nine rooms furnished in turn.
import { HIGH_CEILING, HIGH_HANDS, HIGH_PLAN, type HighRoomId } from '../../data/castleHigh';
import { ARCHES } from '../../data/castleStairs';
import type { Node } from '../../engine/api/index.ts';
import type { Room } from '../rooms';
import { buildFloor, type FloorBuild, type FloorLamp } from './floorPlace';
import { highMap } from './map/keepMaps';
import { library, RINGS } from './highLibrary';
import { guardOfHers, maidsRoom, watchRoom } from './highWatch';
import { bathRoom, bedchamber, HER_HEARTH, wardrobeRoom } from './marshalRooms';
import type { CastleMats } from './mats';
import type { WindowAt } from './outerWalls';
import { roomCeilings } from './roomCeilings';
import { solar, SOLAR_HEARTH } from './solarRoom';
import { starRoom } from './starRoom';

/** a big room's lantern, a small one's, and the library's candles */
const LAMP = { color: 0xffd69d, intensity: 14, reach: 16 }, SMALL = { color: 0xffd69d, intensity: 8.5, reach: 8 };
const CANDLES = { color: 0xffc682, intensity: 21, reach: 15 };
const LAMPS: readonly FloorLamp[] = [
  { at: [0, RINGS.z[0]], y: RINGS.y - 0.6, casts: true, ...CANDLES }, { at: [0, RINGS.z[1]], y: RINGS.y - 0.6, casts: true, ...CANDLES },
  { at: [-11.2, -9.0], ...SMALL, reach: 10 }, { at: [-11.3, -3.9], ...LAMP }, { at: [-11.0, 7.3], ...LAMP },
  { at: [-3.1, 9.3], ...SMALL }, { at: [2.85, 7.0], ...SMALL },
  { at: [11.0, -8.6], ...SMALL, reach: 10 }, { at: [10.7, -1.3], ...LAMP }, { at: [10.6, 7.3], ...LAMP },
];

const LANCET = { sill: 1.05, half: 0.38, high: 1.4 };
/** the windows' emblems (glass.ts) */
const TOWER = 0, MOON = 2, NIB = 4, CROWN = 6, HARP = 7, STAR = 8;
const windows = (mats: CastleMats): WindowAt[] => [
  // the watch, over the lower ward and the pass; the star room; the maids
  { side: 'north', at: -9.0, ...LANCET, of: TOWER }, { side: 'west', at: -8.1, ...LANCET, of: TOWER },
  { side: 'west', at: -3.55, ...LANCET, of: STAR, wool: mats.velvet }, { side: 'west', at: 0.75, ...LANCET, of: STAR, wool: mats.velvet },
  { side: 'west', at: 6.9, ...LANCET, of: MOON, wool: mats.crimson }, { side: 'south', at: -9.7, ...LANCET, of: MOON, wool: mats.crimson },
  // the library's three
  ...[-3.7, 0, 3.7].map((at): WindowAt => ({ side: 'north', at, ...LANCET, half: 0.46, of: at ? NIB : CROWN, wool: mats.velvet })),
  // her bath, her wardrobe, her guard, her solar, her chamber
  { side: 'south', at: -3.3, ...LANCET, of: MOON }, { side: 'south', at: 2.9, ...LANCET, of: CROWN },
  { side: 'north', at: 11.15, ...LANCET, of: TOWER },
  { side: 'east', at: -4.4, ...LANCET, of: HARP, wool: mats.velvet }, { side: 'east', at: 2.05, ...LANCET, of: HARP, wool: mats.velvet },
  { side: 'east', at: 9.0, ...LANCET, of: CROWN, wool: mats.velvet }, { side: 'south', at: 8.7, ...LANCET, of: CROWN, wool: mats.velvet },
];

/** what's laid in stone up here: where it's wet, and where boots come in */
const FLAGGED: readonly HighRoomId[] = ['bath', 'watch'];

const HIGH: FloorBuild<HighRoomId> = {
  id: 'castleHigh', plan: HIGH_PLAN, high: HIGH_CEILING, arches: ARCHES.second, hands: HIGH_HANDS, map: highMap, lamps: LAMPS, sky: { night: 1.8, day: 2.7 },
  windows,
  floorOf: (room, mats) => (FLAGGED.includes(room) ? mats.flags : mats.floor),
  ceiling: (node, mats) => roomCeilings(node, mats, HIGH_PLAN, HIGH_CEILING, ['library']),
  dress: {
    // sorted
    bath: { panel: 'lozenge', rail: 'arcade', plate: 'arcade' },
    chamber: { panel: 'tracery', plate: 'palmette', gaps: { east: [[HER_HEARTH.z - 1.25, HER_HEARTH.z + 1.25]] } },
    herGuard: { panel: 'plain', rail: 'braid' },
    library: { panel: 'linen', plate: 'vine', gaps: { east: [[-7.4, 2.2]], south: [[-5.8, 5.8]], west: [[-10.85, -5.15], [-1.75, 1.85]] } },
    maids: { panel: 'linen', rail: 'braid', plate: 'braid' },
    solar: { panel: 'linen', plate: 'vine', gaps: { east: [[SOLAR_HEARTH.z - 1.35, SOLAR_HEARTH.z + 1.35]] } },
    star: { panel: 'tracery', plate: 'arcade', gaps: { south: [[-15.9, -9.65]] } },
    wardrobe: { panel: 'lozenge', plate: 'braid' },
    watch: { panel: 'plain', rail: 'braid', gaps: { north: [[-13.15, -10.65]] } },
  },
  *furnish(yard, shell) {
    for (const room of [library, starRoom, watchRoom, maidsRoom, guardOfHers, solar, bedchamber, wardrobeRoom, bathRoom]) {
      room(yard, shell);
      yield;
    }
  },
};

/** The second floor built into `group`. */
export const buildHigh = (group: Node): Generator<void | PromiseLike<unknown>, Room, undefined> => buildFloor(group, HIGH);
