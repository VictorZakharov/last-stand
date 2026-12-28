// A floor of the castle as a plan of rooms, the walls between them and the doorways through those: what its walls are built
// from, what a frame leaves out, how its lamps go with him and what the checks walk are all read from one of these. The
// keep's two lower floors are one (castleRooms.ts), its second floor and its cellars one each (castleHigh.ts,
// castleCellars.ts). x east, z south, in metres.
import { DOORWAY } from './castleKeep.ts';

/** A room: whether it's on its place's upper floor, and its walls' inner faces (`west` and `east` x, `north` and `south` z). */
export interface PlanRoom<Id extends string = string> { id: Id; up: boolean; west: number; east: number; north: number; south: number }

/** An inner wall: the line it's built along (`along` x or z, `at` on the other), from where to where, how thick, and the
 *  middles of the doorways through it. `node`: the great hall's west or east wall, or one between two rooms. */
export interface InnerWall { up: boolean; node: 'west' | 'east' | 'between'; along: 'x' | 'z'; at: number; from: number; to: number; thick: number; doors: readonly number[] }

/** A doorway: the middle of its wall's thickness there, the way through it (`along` the wall it's in), and the two rooms. */
export interface PlanDoor<Id extends string = string> { x: number; z: number; along: 'x' | 'z'; thick: number; up: boolean; rooms: readonly [Id, Id] }

/** A place's rooms and how they're joined. */
export interface FloorPlan<Id extends string = string> {
  name: string;
  rooms: readonly PlanRoom<Id>[];
  walls: readonly InnerWall[];
  doors: readonly PlanDoor<Id>[];
  /** the room that stands through both floors, where there's one */
  through?: Id;
  /** The room (x, z) stands in on a floor; none in a wall. */
  roomAt(x: number, z: number, up: boolean): PlanRoom<Id> | null;
  /** The doorways walked through from room `from` to `to`, in turn, the fewest there are: none for the room itself. */
  way(from: Id, to: Id): readonly PlanDoor<Id>[] | null;
  /** The rooms either side of an inner wall: those it's a wall of for a doorway's width at least. */
  roomsBy(wall: InnerWall): Id[];
  /** An inner wall's name: what stops a body there is called by it too. */
  nameOf(wall: InnerWall): string;
}

/** A floor's rooms by their names, each its walls' inner faces: west and north, east and south. */
export function oneFloor<Id extends string>(faces: Record<Id, readonly [west: number, north: number, east: number, south: number]>): Record<Id, PlanRoom<Id>> {
  const rooms = Object.entries(faces) as [Id, readonly [number, number, number, number]][];
  return Object.fromEntries(rooms.map(([id, [west, north, east, south]]) => [id, { id, up: false, west, north, east, south }])) as Record<Id, PlanRoom<Id>>;
}

/** The plan of `rooms` and the walls between them. */
export function planOf<Id extends string>(name: string, rooms: readonly PlanRoom<Id>[], walls: readonly InnerWall[], through?: Id): FloorPlan<Id> {
  const roomAt = (x: number, z: number, up: boolean): PlanRoom<Id> | null =>
    rooms.find((one) => (one.up === up || one.id === through) && x > one.west && x < one.east && z > one.north && z < one.south) ?? null;
  const doors = walls.flatMap(({ up, along, at, thick, doors: middles }) => middles.map((door): PlanDoor<Id> => {
    const [x, z] = along === 'x' ? [door, at] : [at, door];
    const past = thick / 2 + 0.1;
    const [one, other] = [-past, past].map((off) => (along === 'x' ? roomAt(x, z + off, up) : roomAt(x + off, z, up)));
    if (!one || !other) throw new Error(`the ${name}: a doorway at ${x}, ${z} leads into a wall`);
    return { x, z, along, thick, up, rooms: [one.id, other.id] };
  }));
  const ways = new Map<string, readonly PlanDoor<Id>[] | null>();
  const findWay = (from: Id, to: Id): readonly PlanDoor<Id>[] | null => {
    const come = new Map<Id, readonly PlanDoor<Id>[]>([[from, []]]);
    for (const [at, by] of come) {
      if (at === to) return by;
      for (const door of doors) {
        if (!door.rooms.includes(at)) continue;
        const next = door.rooms[0] === at ? door.rooms[1] : door.rooms[0];
        if (!come.has(next)) come.set(next, [...by, door]);
      }
    }
    return null;
  };
  return {
    name, rooms, walls, doors, through, roomAt,
    way(from, to) {
      const key = `${from} ${to}`;
      if (!ways.has(key)) ways.set(key, findWay(from, to));
      return ways.get(key)!;
    },
    roomsBy({ up, along, at, from, to, thick }) {
      const reach = thick / 2 + 0.1;
      return rooms.filter((one) => {
        if (one.up !== up && one.id !== through) return false;
        const [near, far, begins, ends] = along === 'x' ? [one.north, one.south, one.west, one.east] : [one.west, one.east, one.north, one.south];
        return near < at + reach && far > at - reach && Math.min(ends, to) - Math.max(begins, from) > DOORWAY.half;
      }).map(({ id }) => id);
    },
    nameOf: (wall) => `${name} inner wall ${walls.indexOf(wall)}`,
  };
}
