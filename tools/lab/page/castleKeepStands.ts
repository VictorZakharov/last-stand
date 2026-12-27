// Where `lab castlecamera --keep` stands him: in every room of Highwarden's keep, by its middle and in two of its
// corners, and in every doorway (the plan: src/data/castleRooms.ts). The rooms behind others are 4.5 m across, less
// than the third-person camera stands off him.
import { INSIDE, UPPER } from '../../../src/data/castleKeep';
import { floorOf, KEEP_DOORS, KEEP_ROOMS, type KeepRoom } from '../../../src/data/castleRooms';
import { G } from '../../../src/state';
import type { Stand } from './castleCamera';

/** a body's radius, with some to spare, and how far from a room's walls a corner is stood in (m) */
const BODY = 0.5;
const CORNER = 1;
/** how far from a wanted spot a clear one is looked for, and how finely (m) */
const LOOKS = 4;
const STEP = 0.25;

/** Whether a body fits at (x, z) of `room`, off its walls and what stands on its floor. */
function isClear(room: KeepRoom, x: number, z: number): boolean {
  if (Math.min(x - room.west, room.east - x, z - room.north, room.south - z) < BODY) return false;
  return !G.arena.roomOf('castleKeep').obstacles.some((one) => (
    Boolean(one.aloft) === room.up && Math.hypot(one.x - x, one.z - z) < one.r + BODY
  ));
}

/** The clear spot of `room` nearest (x, z), or null. */
function clearNear(room: KeepRoom, x: number, z: number): [number, number] | null {
  let best: [number, number] | null = null;
  let nearest = LOOKS;
  for (let aside = -LOOKS; aside <= LOOKS; aside += STEP) {
    for (let along = -LOOKS; along <= LOOKS; along += STEP) {
      const off = Math.hypot(aside, along);
      if (off < nearest && isClear(room, x + aside, z + along)) [best, nearest] = [[x + aside, z + along], off];
    }
  }
  return best;
}

/** The stands in `room`. The hall's are where its floor is one: its seat is up a stair. */
function inRoom(room: KeepRoom): Stand[] {
  const north = room.id === 'hall' ? 0 : room.north;
  const wanted: [string, number, number][] = [
    ['by the middle of', (room.west + room.east) / 2, (north + room.south) / 2],
    ['in the north-west of', room.west + CORNER, north + CORNER],
    ['in the south-east of', room.east - CORNER, Math.min(room.south, INSIDE.z) - CORNER],
  ];
  return wanted.flatMap(([where, wantedX, wantedZ]) => {
    const spot = clearNear(room, wantedX, wantedZ);
    if (!spot) return [];
    return [{ name: `${where} the ${room.id}`, x: spot[0], z: spot[1], floor: floorOf(room) }];
  });
}

/** Every stand about the keep; a room with nowhere to stand is a fault of its own. */
export function keepStands(): Stand[] {
  const rooms = Object.values(KEEP_ROOMS);
  const stands = rooms.flatMap(inRoom);
  const missing = rooms.filter(({ id }) => !stands.some(({ name }) => name.endsWith(` ${id}`)));
  if (missing.length) throw new Error(`lab: castlecamera: nowhere to stand in the ${missing.map(({ id }) => id).join(', ')}`);
  const doors = KEEP_DOORS.map(({ x, z, up, rooms: [one, other] }) => (
    { name: `in the doorway of the ${one} and the ${other}`, x, z, floor: up ? UPPER.top : 0 }
  ));
  return [...stands, ...doors];
}
