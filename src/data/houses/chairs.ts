// The chair field (PR 1537, a demonstration kept for later sessions): Skyline's 10,000 "Gilded Hart" chairs, 108,424
// triangles each, 1.08 billion in all, drawn through Bulwark's virtual geometry (src/engine/chairField.ts) on an open
// floor of their own, a room as a house's is but walked into from nowhere in the village: only `?go=chairs` on that
// PR's preview or a dev build takes the hero there (game/chairFieldGo.ts). A tape round the field says "teleport to
// village": past it a countdown begins, and at its end he's back on the square (game/chairFieldEdge.ts); stepped back
// inside, it's called off. Built only as it's first needed (`later`). Read by data/houses.ts with every other house's
// file in this folder: its place in `ROOM_IDS` is on the wire (net/protocol.ts' `chair-field-1`).
import type { House } from '../houses';

declare module '../houses' {
  interface RoomIds { chairs: true }
}

/** The field: chairs a side and between them (m), round the room's middle; and the lab's switches. */
export const CHAIR_FIELD = {
  side: 100,
  spacing: 1.5,
  /** drawn (the lab's switch, for the room without it) */
  shown: true,
  /** the largest error drawn in pixels where set (the lab's), else the page's own */
  mostPixels: 0,
};

/** how far the chairs reach from the middle (m) */
export const FIELD_HALF = (CHAIR_FIELD.side - 1) * CHAIR_FIELD.spacing / 2;
/** The tape round the field, a square: how far its sides are from the middle (m), its band's height off the floor
 *  and depth (m), and how long he may stand past it before he's taken back to the village (s). */
export const TAPE = { at: FIELD_HALF + 4, high: 1, band: 0.32, seconds: 3 };
/** how far past the tape he may walk before the room's unseen edge holds him (m): more than the countdown takes */
const PAST_TAPE = 24;
/** where he arrives (the room's frame: x across, z toward the chairs' backs), inside the tape, facing the field */
export const ARRIVE = { x: 0, z: -FIELD_HALF - 2, facing: 0 };

export const HOUSE: House = {
  id: 'chairs', name: 'The chair field', half: [TAPE.at + PAST_TAPE, TAPE.at + PAST_TAPE], high: 60,
  // (wider than a room's: the field is seen from the hero's back, its rows running off)
  zoom: { least: 0.9, most: 2.2 },
  later: true,
  // (out on the square, facing the hall: no door or mark there, the way in is the address's alone)
  way: { x: 0, z: 2, facing: Math.PI },
  inside: ARRIVE,
  out: { name: 'Back to the village', verb: 'Leave', at: [ARRIVE.x - 3, ARRIVE.z - 1],
    stand: [ARRIVE.x - 3, ARRIVE.z] },
};
