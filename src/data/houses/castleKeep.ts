// The inside of Highwarden's keep as a place walked into (data/castleKeep.ts: its plan and folk; built by
// world/houses/castleKeep.ts), reached from the ward by the keep's door and left back into it. Built only as it's first
// asked for (`later`). Read by data/houses.ts with every other house's file in this folder: its place in `ROOM_IDS` is
// on the wire (net/protocol.ts' `castle-1`).
import type { House } from '../houses';
import { boardObject } from '../../chess/villagers';
import { folkObjects, KEEP_DOOR } from '../castle';
import { HALL, INSIDE, KEEP_FOLK, KEEP_NAME, STAIR, SWEEP, UPPER } from '../castleKeep';
import { stairDoors } from '../castleStairs';

declare module '../houses' {
  interface RoomIds { castleKeep: true }
}

export const HOUSE: House = {
  id: 'castleKeep', beta: 'castle', name: KEEP_NAME, half: [INSIDE.x, INSIDE.z], high: HALL.high,
  zoom: { least: 0.24, most: 0.72, start: 0.5 },
  from: 'castle', back: { x: KEEP_DOOR.stand[0], z: KEEP_DOOR.stand[1], facing: KEEP_DOOR.facing },
  later: true,
  // (the great stair: from the hall up to its head, and round to either gallery)
  stair: { foot: [0, STAIR.head + STAIR.steps * STAIR.run], heads: [-1, 1].map((side) => [side * (SWEEP.x + SWEEP.r), UPPER.north] as const) },
  out: { name: "The keep's door", verb: 'Out to the ward' },
  objects: () => [
    ...folkObjects(KEEP_FOLK, 0), { ...boardObject('castleKeep'), floor: UPPER.top },
    ...stairDoors('ground'), ...stairDoors('first'),
  ],
};
