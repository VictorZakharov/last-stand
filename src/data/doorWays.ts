// The way from one place to another by the doors between them (game/journey.ts walks it): each door leads from a spot of one place
// to a spot of the next, and the shortest chain of them is taken. Pure, so tools/castle/test/doorWays.test.ts reads it with no game.
import type { RoomId } from './houses';

/** Where one goes: a spot of a place (null: the village), in its own metres, on a floor `floor` m high. */
export interface Destination { room: RoomId | null; x: number; z: number; floor: number }
/** A spot of a place: which one, where in it (its own metres), and how high the floor there is. */
export interface PlaceSpot { place: string; x: number; z: number; floor: number }
/** A door, or a stair used as one: where he stands to take it, and where it brings him out. */
export interface DoorWay { from: PlaceSpot; to: PlaceSpot }

/** what taking a door counts for, in metres walked: of two ways about as long, the one by fewer is taken */
const A_DOOR = 4;

/** The doors from `from` to `to`, in turn: none where he's there with no door to take, null where no chain of them leads there.
 *  `walk` is how far it is between two spots of one place (m). */
export function doorsBetween<Door extends DoorWay>(
  from: PlaceSpot, to: PlaceSpot, doors: readonly Door[], walk: (one: PlaceSpot, other: PlaceSpot) => number,
): Door[] | null {
  if (from.place === to.place) return [];
  /** each door come to: how far it is through it, and the one taken before it */
  const reached = new Map<Door, { far: number; before: Door | null; done: boolean }>();
  const reach = (at: PlaceSpot, far: number, before: Door | null): void => {
    for (const door of doors) {
      if (door.from.place !== at.place) continue;
      const through = far + walk(at, door.from) + A_DOOR, known = reached.get(door);
      if (!known || through < known.far) reached.set(door, { far: through, before, done: false });
    }
  };
  reach(from, 0, null);
  let last: Door | null = null, shortest = Infinity;
  for (;;) {
    const next = [...reached].filter(([, { done }]) => !done).sort(([, one], [, other]) => one.far - other.far)[0];
    if (!next || next[1].far >= shortest) break;
    const [door, leg] = next;
    leg.done = true;
    if (door.to.place === to.place) {
      const whole = leg.far + walk(door.to, to);
      if (whole < shortest) [last, shortest] = [door, whole];
    }
    reach(door.to, leg.far, door);
  }
  if (!last) return null;
  const way: Door[] = [];
  for (let door: Door | null = last; door; door = reached.get(door)!.before) way.unshift(door);
  return way;
}
