// The rooms of Highwarden's keep on its ground floor and its first, and the doorways between them: the one plan its walls
// (world/castle/keep.ts), what's hung on them (roomWalls.ts), what a frame leaves out (roomSight.ts), its lamps
// (keepLamps.ts) and the checks are read from. The great hall stands through both floors, the rooms off it on one each.
// The keep's frame: x east, z south, in metres. The floors over and under these two are places of their own (castleHigh.ts,
// castleCellars.ts), reached by the turrets' stairs (castleStairs.ts).
//
// Below: the kitchen with its bakery and its pantry behind it, the armoury, the council's chamber by the seat, the guard
// room with the treasury behind it (no way in but past the guard), and the muniment room. Above, off the galleries: the
// riders' room and their nine beds past it, the pages' room and the linen passage over the kitchen; the chapel, the
// castellan's chamber and the guests' across the hall; and the musicians' gallery over its lower end.
import { DOORWAY, HALL, INSIDE, UPPER } from './castleKeep.ts';
import { planOf, type InnerWall, type PlanDoor, type PlanRoom } from './castlePlans.ts';

/** the hall's walls' outer faces, where the rooms off it begin (x), and how thick the walls between those are (m) */
export const INNER = HALL.half + INSIDE.thick;
/** the wall between two rooms of a side (m) */
const THICK = 0.3;

export type KeepRoomId = 'armoury' | 'bakery' | 'beds' | 'castellan' | 'chapel' | 'council' | 'guardRoom' | 'guests' | 'hall' | 'kitchen'
  | 'linenPassage' | 'muniments' | 'pages' | 'pantry' | 'riders' | 'treasury';
export type KeepRoom = PlanRoom<KeepRoomId>;
export type KeepDoor = PlanDoor<KeepRoomId>;
export type { InnerWall } from './castlePlans.ts';

const room = (id: KeepRoomId, up: boolean, west: number, north: number, east: number, south: number): KeepRoom => ({ id, up, west, east, north, south });
const { x: X, z: Z } = INSIDE;
const half = THICK / 2;

/** the walls across the keep between the rooms below, their middles (z), and the wall between the two small rooms (x) */
export const ACROSS = { north: -4.05, south: 1.85 } as const;
export const DOWN = 11.25;
/** the same between the rooms above: to the west the riders', their beds', the pages' and the linen's; to the east the chapel's,
 *  the castellan's and the guests' (z) */
export const OVER = { riders: -3.05, pages: 5.75, linen: 9.05, chapel: -3.05, guests: 5.75 } as const;

export const KEEP_ROOMS: Record<KeepRoomId, KeepRoom> = {
  // sorted
  armoury: room('armoury', false, -X, -Z, -INNER, ACROSS.north - half),
  bakery: room('bakery', false, -DOWN + half, ACROSS.north + half, -INNER, ACROSS.south - half),
  beds: room('beds', true, -X, OVER.riders + half, -INNER, OVER.pages - half),
  castellan: room('castellan', true, INNER, OVER.chapel + half, X, OVER.guests - half),
  chapel: room('chapel', true, INNER, -Z, X, OVER.chapel - half),
  council: room('council', false, INNER, -Z, X, ACROSS.north - half),
  guardRoom: room('guardRoom', false, INNER, ACROSS.north + half, DOWN - half, ACROSS.south - half),
  guests: room('guests', true, INNER, OVER.guests + half, X, Z),
  // (through both floors)
  hall: room('hall', false, -HALL.half, -Z, HALL.half, Z),
  kitchen: room('kitchen', false, -X, ACROSS.south + half, -INNER, Z),
  linenPassage: room('linenPassage', true, -X, OVER.linen + half, -INNER, Z),
  muniments: room('muniments', false, INNER, ACROSS.south + half, X, Z),
  pages: room('pages', true, -X, OVER.pages + half, -INNER, OVER.linen - half),
  pantry: room('pantry', false, -X, ACROSS.north + half, -DOWN - half, ACROSS.south - half),
  riders: room('riders', true, -X, -Z, -INNER, OVER.riders - half),
  treasury: room('treasury', false, DOWN + half, ACROSS.north + half, X, ACROSS.south - half),
};

/** the hall's own two walls, on a floor */
const besideHall = (up: boolean): InnerWall[] => (['west', 'east'] as const).map((node) => ({
  up, node, along: 'z', at: (node === 'west' ? -1 : 1) * (HALL.half + INSIDE.thick / 2), from: -Z, to: Z, thick: INSIDE.thick,
  doors: up ? DOORWAY.above[node] : node === 'west' ? DOORWAY.below : [...DOORWAY.below, DOORWAY.guard],
}));
/** a wall across one side of the keep, `side` of the hall */
const across = (up: boolean, side: -1 | 1, at: number, doors: readonly number[] = []): InnerWall => ({
  up, node: 'between', along: 'x', at, from: side < 0 ? -X : INNER, to: side < 0 ? -INNER : X, thick: THICK, doors,
});
/** the wall between the two small rooms of a side */
const down = (side: -1 | 1, doors: readonly number[] = []): InnerWall => ({
  up: false, node: 'between', along: 'z', at: side * DOWN, from: ACROSS.north + half, to: ACROSS.south - half, thick: THICK, doors,
});

export const INNER_WALLS: readonly InnerWall[] = [
  ...besideHall(false), ...besideHall(true),
  across(false, -1, ACROSS.north), across(false, -1, ACROSS.south, [-13.7, -9]), down(-1),
  across(false, 1, ACROSS.north), across(false, 1, ACROSS.south), down(1, [-0.4]),
  // (the riders' beds are come to through their room alone)
  across(true, -1, OVER.riders, [-8.2]), across(true, -1, OVER.pages), across(true, -1, OVER.linen),
  across(true, 1, OVER.chapel), across(true, 1, OVER.guests),
];

export const KEEP_PLAN = planOf<KeepRoomId>('keep', Object.values(KEEP_ROOMS), INNER_WALLS, 'hall');
export const { nameOf: innerWallName, roomAt: keepRoomAt, way: keepWay, doors: KEEP_DOORS } = KEEP_PLAN;

/** how high a room's floor and its ceiling are (m) */
export const floorOf = ({ up }: KeepRoom): number => (up ? UPPER.top : 0);
export const ceilingOf = ({ id, up }: KeepRoom): number => (up || id === 'hall' ? HALL.high : HALL.sideHigh);
