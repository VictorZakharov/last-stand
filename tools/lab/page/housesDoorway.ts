// The open doorway between a room and the room within it (the Hall of Records and the Homestead's living room,
// game/rooms.ts `DOORWAY`): walked through as a player walks, straight at it, with no prompt and no E. Read: that the
// room beyond is shown within the walk's frames, and where he came out (just past its doorway, never at the room's
// far door). From Kenneth's review of #1076: "remove door between main living space and first room, have door frame,
// no door".
import { Vec3 } from './sceneApi.ts';
import type { Lab } from './lab';
import { G } from '../../../src/state';
import { HOUSES, roomBehind, type RoomId } from '../../../src/data/houses';
import { groundHeight } from '../../../src/world/ground';
import { routing } from '../../../src/world/walkPath';

/** how far before the doorway he starts (m), the frames the walk is given, and how far in past the doorway's wall
 *  he must come out on the other side at most (m) */
const DOORWAY_WALK = { from: 1.4, frames: 240, outWithin: 1.0 } as const;

/** What a walk through a doorway found: where he came out, and what's wrong. */
export interface Walked {
  line: string;
  problems: string[];
}

/** Which way the doorway of room `from` into room `into` lies: +1 its front wall (a room within another), -1 its back. */
function sideOf(from: RoomId, into: RoomId): 1 | -1 {
  if (HOUSES[from].within === into) return 1;
  if (roomBehind(from) === into) return -1;
  throw new Error(`lab: ${from} has no doorway into ${into}`);
}

/** The hero walked from room `from` (shown) straight through its open doorway into `into`. */
export async function throughDoorway(lab: Lab, from: RoomId, into: RoomId): Promise<Walked> {
  const side = sideOf(from, into);
  const hz = HOUSES[from].half[1];
  const startZ = side * (hz - DOORWAY_WALK.from);
  const facing = side > 0 ? 0 : Math.PI;
  G.player.walkTo = null;
  G.player.place(new Vec3(0, groundHeight(0, startZ), startZ), facing);
  await lab.step(5);
  G.player.walkTo = new Vec3(0, 0, side * (hz + 1));
  routing.on = false;
  try {
    await lab.until(() => G.arena.room === into, DOORWAY_WALK.frames, `${from}: walking at its doorway never led into ${into}`);
  } finally {
    routing.on = true;
    G.player.walkTo = null;
  }
  await lab.step(10);
  const at = G.player.pos;
  const intoHz = HOUSES[into].half[1];
  const inPast = intoHz - Math.abs(at.z);
  const problems: string[] = [];
  if (inPast > DOORWAY_WALK.outWithin) {
    problems.push(`${from} to ${into}: came out ${inPast.toFixed(2)} m in from the doorway's wall, not by it`);
  }
  const line = `${from} to ${into} through the open doorway: came out at ${at.x.toFixed(2)}, ${at.z.toFixed(2)}, `
    + `${inPast.toFixed(2)} m in from its wall`;
  return { line, problems };
}
