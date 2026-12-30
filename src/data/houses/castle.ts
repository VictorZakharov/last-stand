// Highwarden's ward as a place walked into (data/castle.ts: its plan and folk; built by world/houses/castle.ts), a
// room as a house's is, but open to the sky and reached by the Wayfarer's Arch on the village's green
// (data/places/castle.ts). Built only as it's first asked for (`later`). Read by data/houses.ts with every other
// house's file in this folder: its place in `ROOM_IDS` is on the wire (net/protocol.ts' `castle-1`).
import type { House } from '../houses';
import { GARDEN, GARDEN_FOLK } from '../castleGarden';
import { ARCH, ARRIVE, CASTLE_FOLK, CASTLE_NAME, folkObjects, KEEP_DOOR, VILLAGE_ARCH, WAY_BACK } from '../castle';
import { inFrame, KEEP_FLOOR, RING } from '../castlePlan';
import { isOnRoof, ROOF_DOORS } from '../castleRoof';

declare module '../houses' {
  interface RoomIds { castle: true }
}

const [across, down] = [RING.map(([x]) => x), RING.map(([, z]) => z)];
/** the ring's reach, with its towers (m) */
const PLAN = { x0: Math.min(...across) - 4, x1: GARDEN.x1 + 1, z0: Math.min(...down) - 4, z1: Math.max(...down) + 7 };

export const HOUSE: House = {
  id: 'castle', beta: 'castle', name: CASTLE_NAME, half: [Math.max(-PLAN.x0, PLAN.x1), Math.max(-PLAN.z0, PLAN.z1)], high: 30,
  bounds: PLAN,
  // (a ward, not a room: from close by to most of it seen at once)
  zoom: { least: 0.3, most: 1.15, start: 0.72 },
  apart: isOnRoof,
  later: true,
  ahead: 7,
  way: { ...VILLAGE_ARCH },
  inside: ARRIVE,
  out: { name: "Wayfarer's Arch", verb: 'Return to the village', at: [WAY_BACK.x, WAY_BACK.z],
    stand: inFrame(ARCH, 0, 1.2) },
  objects: () => [
    ...folkObjects([...CASTLE_FOLK, ...GARDEN_FOLK]),
    { id: 'keepDoor', use: 'enter', into: 'castleKeep', at: [...KEEP_DOOR.at], reach: 2, stand: [...KEEP_DOOR.stand],
      floor: KEEP_FLOOR, label: 2.3, tall: 3, name: 'The Keep', verb: 'Enter' },
    ROOF_DOORS.down,
  ],
};
