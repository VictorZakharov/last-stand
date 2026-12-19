// The castle (a demonstration of Bulwark's virtual geometry, after the chair field of PR 1537 and kept for later
// sessions as it is): a castle of stone, every stone made in code from a seed and carved to millimetres (about 45,000
// triangles a wall stone, world/castlePieces.ts), laid course by course (world/castleLayout.ts) into a curtain wall,
// four towers and a keep, over a billion triangles in all, drawn as clusters at the detail each stone's pixels ask for
// (engine/clustered.ts). A room as a house's is, walked into from nowhere in the village: only `?go=castle` on a PR's
// preview or in a dev build takes the hero there (game/castleGo.ts); the ring of light by where he arrives takes him
// back. Built only as it's first needed (`later`). Read by data/houses.ts with every other house's file in this
// folder: its place in `ROOM_IDS` is on the wire (net/protocol.ts' `castle-1`).
import type { House } from '../houses';

declare module '../houses' {
  interface RoomIds { castle: true }
}

/** The castle's sizes (m) and seed: its curtain wall (from its middle to a side's middle line, its thickness and
 *  height, its gate's), its towers', its keep's, and the boulders round it (how many, in how many heaps). */
export const CASTLE = {
  seed: 1201,
  wall: { half: 36, thick: 3.2, high: 12, gate: { wide: 5, high: 7 } },
  tower: { radius: 6, high: 24 },
  keep: { half: 10, high: 32 },
  boulders: { count: 160, heaps: 9 },
  /** drawn (the lab's switch, for the room without it) */
  shown: true,
};

/** how far the room reaches each way from the castle's middle (m): the boulders and a walk round them */
const REACH = 100;
/** where he arrives (the room's frame: x across, z toward the castle's back): before the gate, facing it */
export const ARRIVE = { x: 0, z: -CASTLE.wall.half - 22, facing: 0 };

export const HOUSE: House = {
  id: 'castle', name: 'The castle', half: [REACH, REACH], high: 60,
  // (wider than a room's: the walls are seen from his back, their courses running off)
  zoom: { least: 0.9, most: 2.2 },
  later: true,
  // (out on the square, facing the hall: no door or mark there, the way in is the address's alone)
  way: { x: 0, z: 2, facing: Math.PI },
  inside: ARRIVE,
  out: { name: 'Back to the village', verb: 'Leave', at: [ARRIVE.x - 3, ARRIVE.z - 1],
    stand: [ARRIVE.x - 3, ARRIVE.z] },
};
