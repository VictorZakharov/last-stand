// The rooms of Highwarden's keep and the doorways between them: the one plan its walls (world/castle/keep.ts), what's hung
// on them (roomWalls.ts), what a frame leaves out (roomSight.ts), its lamps (keepLamps.ts) and the checks are read from.
// The great hall stands through both floors, the rooms off it on one each. The keep's frame: x east, z south, in metres.
//
// Below: the kitchen with its bakery and its pantry behind it, the armoury, the council's chamber by the seat, the guard
// room with the treasury behind it (no way in but past the guard), and the muniment room.
import { DOORWAY, HALL, INSIDE, UPPER } from './castleKeep.ts';

/** the hall's walls' outer faces, where the rooms off it begin (x), and how thick the walls between those are (m) */
export const INNER = HALL.half + INSIDE.thick;
/** the wall between two rooms of a side: upstairs, and below (m) */
const THICK = { above: INSIDE.thick, below: 0.3 };

export type KeepRoomId = 'armoury' | 'bakery' | 'chamber' | 'council' | 'guardRoom' | 'hall' | 'kitchen' | 'muniments' | 'pantry' | 'riders' | 'solar'
  | 'stars' | 'treasury';

/** A room: whether it's on the upper floor, and its walls' inner faces (`west` and `east` x, `north` and `south` z). */
export interface KeepRoom { id: KeepRoomId; up: boolean; west: number; east: number; north: number; south: number }

const room = (id: KeepRoomId, up: boolean, west: number, north: number, east: number, south: number): KeepRoom => ({ id, up, west, east, north, south });
const { x: X, z: Z } = INSIDE;
const MID = THICK.above / 2;

/** the walls across the keep between the rooms below, their middles (z), and the wall between the two small rooms (x) */
export const ACROSS = { north: -4.05, south: 1.85 } as const;
export const DOWN = 11.25;
const half = THICK.below / 2;

export const KEEP_ROOMS: Record<KeepRoomId, KeepRoom> = {
  // sorted
  armoury: room('armoury', false, -X, -Z, -INNER, ACROSS.north - half),
  bakery: room('bakery', false, -DOWN + half, ACROSS.north + half, -INNER, ACROSS.south - half),
  chamber: room('chamber', true, INNER, -Z, X, -MID),
  council: room('council', false, INNER, -Z, X, ACROSS.north - half),
  guardRoom: room('guardRoom', false, INNER, ACROSS.north + half, DOWN - half, ACROSS.south - half),
  // (through both floors)
  hall: room('hall', false, -HALL.half, -Z, HALL.half, Z),
  kitchen: room('kitchen', false, -X, ACROSS.south + half, -INNER, Z),
  muniments: room('muniments', false, INNER, ACROSS.south + half, X, Z),
  pantry: room('pantry', false, -X, ACROSS.north + half, -DOWN - half, ACROSS.south - half),
  riders: room('riders', true, -X, -Z, -INNER, -MID),
  solar: room('solar', true, -X, MID, -INNER, Z),
  stars: room('stars', true, INNER, MID, X, Z),
  treasury: room('treasury', false, DOWN + half, ACROSS.north + half, X, ACROSS.south - half),
};
const ALL = Object.values(KEEP_ROOMS);

/** An inner wall: the line it's built along (`along` x or z, `at` on the other), from where to where, how thick, and the
 *  middles of the doorways through it. `node`: the hall's west or east wall, or one between two rooms. */
export interface InnerWall { up: boolean; node: 'west' | 'east' | 'between'; along: 'x' | 'z'; at: number; from: number; to: number; thick: number; doors: readonly number[] }

const [MIDDLE_BELOW, MIDDLE_ABOVE] = [THICK.below, THICK.above];
/** the hall's own two walls, on a floor */
const besideHall = (up: boolean): InnerWall[] => (['west', 'east'] as const).map((node) => ({
  up, node, along: 'z', at: (node === 'west' ? -1 : 1) * (HALL.half + INSIDE.thick / 2), from: -Z, to: Z, thick: INSIDE.thick,
  doors: up ? DOORWAY.above : node === 'west' ? DOORWAY.below : [...DOORWAY.below, DOORWAY.guard],
}));
/** a wall across one side of the keep, `side` of the hall */
const across = (up: boolean, side: -1 | 1, at: number, doors: readonly number[] = []): InnerWall => ({
  up, node: 'between', along: 'x', at, from: side < 0 ? -X : INNER, to: side < 0 ? -INNER : X, thick: up ? MIDDLE_ABOVE : MIDDLE_BELOW, doors,
});
/** the wall between the two small rooms of a side */
const down = (side: -1 | 1, doors: readonly number[] = []): InnerWall => ({
  up: false, node: 'between', along: 'z', at: side * DOWN, from: ACROSS.north + half, to: ACROSS.south - half, thick: THICK.below, doors,
});

export const INNER_WALLS: readonly InnerWall[] = [
  ...besideHall(false), ...besideHall(true),
  across(false, -1, ACROSS.north), across(false, -1, ACROSS.south, [-13.7, -9]), down(-1),
  across(false, 1, ACROSS.north), across(false, 1, ACROSS.south), down(1, [-0.4]),
  across(true, -1, 0), across(true, 1, 0),
];

/** An inner wall's name: what stops a body there is called by it too. */
export const innerWallName = (wall: InnerWall): string => `keep inner wall ${INNER_WALLS.indexOf(wall)}`;

/** The rooms either side of an inner wall: those it's a wall of for a doorway's width at least. */
export function roomsBy({ up, along, at, from, to, thick }: InnerWall): KeepRoomId[] {
  const reach = thick / 2 + 0.1;
  return ALL.filter((one) => {
    if (one.up !== up && one.id !== 'hall') return false;
    const [near, far, begins, ends] = along === 'x' ? [one.north, one.south, one.west, one.east] : [one.west, one.east, one.north, one.south];
    return near < at + reach && far > at - reach && Math.min(ends, to) - Math.max(begins, from) > DOORWAY.half;
  }).map(({ id }) => id);
}

/** A doorway: the middle of its wall's thickness there, the way through it (`along` the wall it's in), and the two rooms. */
export interface KeepDoor { x: number; z: number; along: 'x' | 'z'; thick: number; up: boolean; rooms: readonly [KeepRoomId, KeepRoomId] }

/** The room (x, z) stands in on a floor; none in a wall. The hall is on both. */
export function keepRoomAt(x: number, z: number, up: boolean): KeepRoom | null {
  return ALL.find((one) => (one.up === up || one.id === 'hall') && x > one.west && x < one.east && z > one.north && z < one.south) ?? null;
}

export const KEEP_DOORS: readonly KeepDoor[] = INNER_WALLS.flatMap(({ up, along, at, thick, doors }) => doors.map((door) => {
  const [x, z] = along === 'x' ? [door, at] : [at, door];
  const past = thick / 2 + 0.1;
  const [one, other] = [-past, past].map((off) => (along === 'x' ? keepRoomAt(x, z + off, up) : keepRoomAt(x + off, z, up)));
  if (!one || !other) throw new Error(`the keep: a doorway at ${x}, ${z} leads into a wall`);
  return { x, z, along, thick, up, rooms: [one.id, other.id] as const };
}));

/** The doorways walked through from room `from` to `to`, in turn: none for the room itself. (No way round leads back into
 *  the same room, so there's one way alone.) */
export function keepWay(from: KeepRoomId, to: KeepRoomId, past: KeepDoor | null = null): KeepDoor[] | null {
  if (from === to) return [];
  for (const door of KEEP_DOORS) {
    if (door === past || !door.rooms.includes(from)) continue;
    const next = door.rooms[0] === from ? door.rooms[1] : door.rooms[0];
    const on = keepWay(next, to, door);
    if (on) return [door, ...on];
  }
  return null;
}

/** how high a room's floor and its ceiling are (m) */
export const floorOf = ({ up }: KeepRoom): number => (up ? UPPER.top : 0);
export const ceilingOf = ({ id, up }: KeepRoom): number => (up || id === 'hall' ? HALL.high : HALL.sideHigh);
