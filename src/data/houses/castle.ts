// Highwarden's ward as a place walked into (data/castle.ts: its plan and folk; built by world/houses/castle.ts), a
// room as a house's is, but open to the sky and reached by the Wayfarer's Arch on the village's green
// (data/places/castle.ts). Built only as it's first asked for (`later`). Read by data/houses.ts with every other
// house's file in this folder: its place in `ROOM_IDS` is on the wire (net/protocol.ts' `castle-1`).
import type { House } from '../houses';
import { GARDEN, GARDEN_FOLK } from '../castleGarden';
import { ARRIVE, CASTLE_FOLK, CASTLE_NAME, folkObjects, KEEP_DOOR, VILLAGE_ARCH, WARD, WAY_BACK } from '../castle';

declare module '../houses' {
  interface RoomIds { castle: true }
}

export const HOUSE: House = {
  id: 'castle', name: CASTLE_NAME, half: [WARD.half, WARD.half], high: 24,
  bounds: { x0: -WARD.half, x1: GARDEN.x1, z0: -WARD.half, z1: GARDEN.z1 },
  // (a ward, not a room: from close by to most of it seen at once)
  zoom: { least: 0.3, most: 1.15, start: 0.72 },
  later: true,
  ahead: 7,
  way: { ...VILLAGE_ARCH },
  inside: ARRIVE,
  out: { name: "Wayfarer's Arch", verb: 'Return to the village', at: [WAY_BACK.x, WAY_BACK.z],
    stand: [WAY_BACK.x + 1.2, WAY_BACK.z] },
  objects: () => [
    ...folkObjects([...CASTLE_FOLK, ...GARDEN_FOLK]),
    { id: 'keepDoor', use: 'enter', into: 'castleKeep', at: [...KEEP_DOOR.at], reach: 2, stand: [...KEEP_DOOR.stand],
      label: 2.3, tall: 3, name: 'The Keep', verb: 'Enter' },
  ],
};
