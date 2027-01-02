// The tavern, the Ember & Oak (its room built by world/houses/tavern.ts): its cottage, its room's size and what stands
// in it to use. Read by data/houses.ts with every other house's file in this folder.
import { TAVERN_COTTAGE } from '../tavernYard';
import type { House } from '../houses';
import type { VillageObject } from '../village';
import { BAR, KEEPER, KEEPER_SPOT, TABLES, TAVERN_HALF_DEPTH } from '../tavern';

declare module '../village' {
  interface VillageUses { lodgerDoor: true; wordwatch: true }
}

const table = TABLES.partyTable;

declare module '../houses' {
  interface RoomIds { tavern: true }
}

/** The upper floor over the whole room (world/tavernLoft.ts), all in the room's frame (m): its floor's top; the stair up
 *  the west wall, its east side, its head and foot (z) and its steps; the corridor between its two partitions (z); and
 *  the lodgers' five rooms, each from one wall to the next (x), its door on the corridor, the side of it the door hangs
 *  from (-1 the west) and how far it stands open (rad): back against the partition where its room has the wall for it,
 *  a quarter turn against a side wall in the narrow ones, clear of every lamp, bed and peg on its way. From Victor's review of
 *  #1692: "I think we need a full second floor here. Nobody would build a tavern's second floor to add 1/4 of a floor." */
export const TAVERN_LOFT = {
  // Extra rise without taking space from either turn around the rail.
  top: 3.15, stair: { x1: -3.9, head: 0.9, foot: 3.3, steps: 15 }, corridor: { back: -0.75, front: 1.35 },
  rooms: [
    { side: 'back', from: -5.4, to: 0.6, door: -1.0, hinge: 1, open: 2.2 },
    { side: 'back', from: 0.6, to: 5.4, door: 1.95, hinge: 1, open: 2.96 },
    { side: 'front', from: -3.9, to: -1.5, door: -3.1, hinge: -1, open: 1.57 },
    { side: 'front', from: -1.5, to: 1.5, door: -0.7, hinge: -1, open: 1.57 },
    { side: 'front', from: 1.5, to: 5.4, door: 2.5, hinge: 1, open: 2.96 },
  ],
} as const;

/** What a lodgers' door says it does, standing open or shut (game/lodgerDoors.ts). */
export const LODGER_DOOR = { open: 'Open door', shut: 'Close door' };
/** how near its doorway's middle a door is used from (m: under the next doorway's or the next room's), and how far out
 *  from it he stands to (m) */
const DOOR_USED = { reach: 1.25, out: 0.85 };

const upstairs = { low: TAVERN_LOFT.top + 0.8, high: TAVERN_LOFT.top + 1.6 };
export const HOUSE: House = {
  // (the cottage east of the square, its door on the road to the Crypt's portal, where a party passes on its way to a
  // run: from play, the owner's pick on the village's map)
  id: 'tavern', cottage: TAVERN_COTTAGE, name: 'Ember & Oak', half: [5.4, TAVERN_HALF_DEPTH], high: TAVERN_LOFT.top + 3.45,
  upper: TAVERN_LOFT.top,
  // (as the house has them outside, world/tavernHouse.ts: a pair each side upstairs at the back, three over the door,
  // one in each side wall, a hand's breadth or two along from it where a curtain or a bed needs the wall: from Kenneth,
  // "its fine if it does not allign exaclty with the outside"; below, two at the back and the west wall's, back from its middle where the stair climbs)
  windows: [
    { side: 'back', x: -3.1, ...upstairs }, { side: 'back', x: 3.1, ...upstairs },
    { side: 'back', x: -4.0, low: 1.2, high: 2.1 },
    { side: 'front', x: -3.15, ...upstairs },
    { side: 'front', x: -0.35, low: upstairs.low, high: upstairs.high + 0.1, half: 0.66, lights: 3 },
    { side: 'front', x: 2.97, ...upstairs },
    { side: 'west', x: -0.4, ...upstairs }, { side: 'west', x: 2.0, low: 1.2, high: 2.1 },
    { side: 'east', x: 0.3, ...upstairs },
  ],
  // (a speak-hole to see who knocks after hours)
  door: 'grilled',
  objects: ([tx, tz]) => [
    // (the small round table in the middle, a chessboard on it: a game of chess, a stake on it if both like,
    // ui/screens/chess; its name over the board, used from white's side or from any of its stools)
    // (all of them the lower floor's: none is used through the upper one)
    { id: 'chessTable', floor: 0, use: 'chess', at: [0.3, -0.2], reach: 1.6, stand: [1.45, 0.6], label: 1.05, tall: 1.0,
      name: 'Chess Table', verb: 'Play chess' },
    { id: 'wordwatch', floor: 0, use: 'wordwatch', at: [table.x, table.z], reach: 1.85, stand: [table.x + 1.34, table.z - 0.27],
      label: 1.05, tall: 0.82, name: 'Wordwatch', verb: 'Play cards' },
    // (a board by the door, its notices the parties forming: Play together, the room flow the campfire opens)
    { id: 'partyBoard', floor: 0, use: 'coop', at: [tx - 0.15, tz - 1.7], reach: 1.8, stand: [tx - 1.3, tz - 1.7],
      label: 1.75, tall: 2.2, name: 'Party Board', verb: 'Play together' },
    // (the keeper behind his bar: talked to across it, a free ale poured)
    { id: 'keeper', floor: 0, use: 'talk', at: [KEEPER_SPOT.x, KEEPER_SPOT.z], reach: 2.2, stand: [BAR.x - 0.95, KEEPER_SPOT.z],
      label: 1.95, tall: 2.0, name: KEEPER.name, verb: 'Talk' },
    // (the lodgers' doors: opened and shut from either side)
    ...TAVERN_LOFT.rooms.map(({ side, door }, k): VillageObject => {
      const z = TAVERN_LOFT.corridor[side], out = side === 'back' ? DOOR_USED.out : -DOOR_USED.out;
      return { id: `lodgerDoor${k + 1}`, floor: TAVERN_LOFT.top, use: 'lodgerDoor', at: [door, z], reach: DOOR_USED.reach,
        stand: [door, z + out], label: 1.35, tall: 2.0, name: 'Door', verb: LODGER_DOOR.shut, verbOnly: true };
    }),
  ],
};
