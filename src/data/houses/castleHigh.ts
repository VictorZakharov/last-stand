// The second floor of Highwarden's keep as a place walked into (data/castleHigh.ts: its plan and folk; built by
// world/houses/castleHigh.ts), reached by the turrets' stairs from the keep's first floor and left back onto it
// (data/castleStairs.ts). Built only as it's first asked for (`later`). Its place in `ROOM_IDS` is on the wire
// (net/protocol.ts' `castle-floors-1`).
import type { House } from '../houses';
import { INSIDE } from '../castleKeep';
import { HIGH_CEILING, HIGH_NAME } from '../castleHigh';
import { ROOF_DOORS } from '../castleRoof';
import { stairDoors, stairOut } from '../castleStairs';

declare module '../houses' {
  interface RoomIds { castleHigh: true }
}

export const HOUSE: House = {
  id: 'castleHigh', beta: 'castle', name: HIGH_NAME, half: [INSIDE.x, INSIDE.z], high: HIGH_CEILING,
  zoom: { least: 0.24, most: 0.72, start: 0.5 },
  from: 'castleKeep', later: true, ...stairOut('second', 'southwest'),
  objects: () => [...stairDoors('second', 'southwest'), ROOF_DOORS.up],
};
