// The tavern, the Ember & Oak (its room built by world/houses/tavern.ts): its cottage, its room's size and what stands
// in it to use. Read by data/houses.ts with every other house's file in this folder.
import type { House } from '../houses';
import { BAR, KEEPER, KEEPER_SPOT, TABLES } from '../tavern';

declare module '../village' {
  interface VillageUses { wordwatch: true }
}

const table = TABLES.partyTable;

declare module '../houses' {
  interface RoomIds { tavern: true }
}

export const HOUSE: House = {
  // (the cottage east of the square, its door on the road to the Crypt's portal, where a party passes on its way to a
  // run: from play, the owner's pick on the village's map)
  id: 'tavern', cottage: 5, name: 'Ember & Oak', half: [5.4, 4.0], high: 3.2,
  music: 'the-inns-best-dance',
  // (a speak-hole to see who knocks after hours)
  door: 'grilled',
  objects: ([tx, tz]) => [
    // (the small round table in the middle, a chessboard on it: a game of chess, a stake on it if both like,
    // ui/screens/chess; its name over the board, used from white's side or from any of its stools)
    { id: 'chessTable', use: 'chess', at: [0.3, -0.2], reach: 1.6, stand: [1.45, 0.6], label: 1.05, tall: 1.0,
      name: 'Chess Table', verb: 'Play chess' },
    { id: 'wordwatch', use: 'wordwatch', at: [table.x, table.z], reach: 1.85, stand: [table.x + 1.34, table.z - 0.27],
      label: 1.05, tall: 0.82, name: 'Wordwatch', verb: 'Play cards' },
    // (a board by the door, its notices the parties forming: Play together, the room flow the campfire opens)
    { id: 'partyBoard', use: 'coop', at: [tx - 0.15, tz - 1.7], reach: 1.8, stand: [tx - 1.3, tz - 1.7],
      label: 1.75, tall: 2.2, name: 'Party Board', verb: 'Play together' },
    // (the keeper behind his bar: talked to across it, a free ale poured)
    { id: 'keeper', use: 'talk', at: [KEEPER_SPOT.x, KEEPER_SPOT.z], reach: 2.2, stand: [BAR.x - 0.95, KEEPER_SPOT.z],
      label: 1.95, tall: 2.0, name: KEEPER.name, verb: 'Talk' },
  ],
};
