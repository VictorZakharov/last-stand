// The cellars of Highwarden's keep as a place walked into (data/castleCellars.ts: their plan and folk; built by
// world/houses/castleCellars.ts), reached by the turrets' stairs from the keep's kitchen and its council room
// (data/castleStairs.ts). Built only as they're first asked for (`later`). Their place in `ROOM_IDS` is on the wire
// (net/protocol.ts' `castle-floors-1`).
import type { House } from '../houses';
import { CELLARS_HIGH, CELLARS_NAME } from '../castleCellars';
import { INSIDE } from '../castleKeep';
import { stairDoors, stairOut } from '../castleStairs';

declare module '../houses' {
  interface RoomIds { castleCellars: true }
}

export const HOUSE: House = {
  id: 'castleCellars', beta: 'castle', name: CELLARS_NAME, half: [INSIDE.x, INSIDE.z], high: CELLARS_HIGH,
  zoom: { least: 0.24, most: 0.72, start: 0.5 },
  from: 'castleKeep', later: true, ...stairOut('cellars', 'southwest'),
  objects: () => stairDoors('cellars', 'southwest'),
};
