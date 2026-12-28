// Where `lab castlecamera --keep` (`--high`, `--cellars`) stands him: in every room of that part of Highwarden's keep,
// by its middle and in two of its corners, and in every doorway (each part's plan: src/data/castlePlans.ts). The rooms
// behind others are 4.5 m across, less than the third-person camera stands off him.
import { INSIDE, UPPER } from '../../../src/data/castleKeep';
import { CELLAR_PLAN } from '../../../src/data/castleCellars';
import { HIGH_PLAN } from '../../../src/data/castleHigh';
import type { FloorPlan, PlanRoom } from '../../../src/data/castlePlans';
import { KEEP_PLAN } from '../../../src/data/castleRooms';
import { HERO_RADIUS } from '../../../src/data/balance';
import { G } from '../../../src/state';
import { resolveWorld } from '../../../src/world/collision';
import { setAloft } from '../../../src/world/ground';
import type { Stand } from './castleCamera';

/** the parts of the keep he's stood about, and their plans */
const PLANS = { castleKeep: KEEP_PLAN, castleHigh: HIGH_PLAN, castleCellars: CELLAR_PLAN } as const;
/** An area of the keep with its own camera positions. */
export type KeepPart = keyof typeof PLANS;

/** a body's radius, with some to spare, and how far from a room's walls a corner is stood in (m) */
const BODY = 0.5;
const CORNER = 1;
/** how far a wall may push him off a spot that's clear (m) */
const PUSHED = 0.01;
/** how far from a wanted spot a clear one is looked for, and how finely (m) */
const LOOKS = 4;
const STEP = 0.25;

/** Whether a body fits at (x, z) of `room` of `part`, off its walls and what stands on its floor. */
function isClear(part: KeepPart, room: PlanRoom, x: number, z: number): boolean {
  if (Math.min(x - room.west, room.east - x, z - room.north, room.south - z) < BODY) return false;
  // (a turret's arch across the corner: a wall of its own)
  const pushed = { x, z };
  setAloft(room.up);
  resolveWorld(pushed, HERO_RADIUS);
  if (Math.hypot(pushed.x - x, pushed.z - z) > PUSHED) return false;
  return !G.arena.roomOf(part).obstacles.some((one) => (
    Boolean(one.aloft) === room.up && Math.hypot(one.x - x, one.z - z) < one.r + BODY
  ));
}

/** The clear spot of `room` nearest (x, z), or null. */
function clearNear(part: KeepPart, room: PlanRoom, x: number, z: number): [number, number] | null {
  let best: [number, number] | null = null;
  let nearest = LOOKS;
  for (let aside = -LOOKS; aside <= LOOKS; aside += STEP) {
    for (let along = -LOOKS; along <= LOOKS; along += STEP) {
      const off = Math.hypot(aside, along);
      if (off < nearest && isClear(part, room, x + aside, z + along)) [best, nearest] = [[x + aside, z + along], off];
    }
  }
  return best;
}

/** How high a floor is over its place's lowest (m). */
const floorOf = (up: boolean): number => (up ? UPPER.top : 0);

/** The stands in `room`. The hall's are where its floor is one: its seat is up a stair. */
function inRoom(part: KeepPart, room: PlanRoom): Stand[] {
  const north = room.id === 'hall' ? 0 : room.north;
  const wanted: [string, number, number][] = [
    ['by the middle of', (room.west + room.east) / 2, (north + room.south) / 2],
    ['in the north-west of', room.west + CORNER, north + CORNER],
    ['in the south-east of', room.east - CORNER, Math.min(room.south, INSIDE.z) - CORNER],
  ];
  return wanted.flatMap(([where, wantedX, wantedZ]) => {
    const spot = clearNear(part, room, wantedX, wantedZ);
    if (!spot) return [];
    return [{ name: `${where} the ${room.id}`, x: spot[0], z: spot[1], floor: floorOf(room.up) }];
  });
}

/** Every stand about `part`; a room with nowhere to stand is a fault of its own. */
export function keepStands(part: KeepPart): Stand[] {
  const { rooms, doors: ways }: FloorPlan = PLANS[part];
  const stands = rooms.flatMap((room) => inRoom(part, room));
  const missing = rooms.filter(({ id }) => !stands.some(({ name }) => name.endsWith(` ${id}`)));
  if (missing.length) {
    throw new Error(`lab: castlecamera: nowhere to stand in the ${missing.map(({ id }) => id).join(', ')}`);
  }
  const doors = ways.map(({ x, z, up, rooms: [one, other] }) => (
    { name: `in the doorway of the ${one} and the ${other}`, x, z, floor: floorOf(up) }
  ));
  return [...stands, ...doors];
}
