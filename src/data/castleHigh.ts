// The keep's second floor, over the great hall's roof and the rooms either side of it: where the castle's own live, and the
// Marshal. To the west the watch's room, the star room and the maids'; between them the library, and the bath and the
// wardrobe behind it; to the east her guard, her solar and her bedchamber: every way to the last four passes her guard. A
// place of its own (data/houses/castleHigh.ts), come to by the turrets' stairs (castleStairs.ts).
//
// Its frame is the keep's (castleKeep.ts), its own floor at y = 0: x east, z south, in metres.
import type { Hand } from './castle.ts';
import { INSIDE } from './castleKeep.ts';
import { oneFloor, planOf, type InnerWall } from './castlePlans.ts';

export const HIGH_NAME = "Highwarden's upper rooms";
/** its ceiling's height (m) */
export const HIGH_CEILING = 3.9;

export type HighRoomId = 'bath' | 'chamber' | 'herGuard' | 'library' | 'maids' | 'solar' | 'star' | 'wardrobe' | 'watch';

const { x: X, z: Z, thick } = INSIDE;
/** the walls that stand on the great hall's (x), and those between two rooms (m) */
const ON_HALL = 6.3, THICK = 0.3;
const half = THICK / 2, wide = thick / 2;
/** the walls across: to the west and the east alike, and between the library and what's behind it (z); and between those (x) */
const ACROSS = { north: -6.15, south: 3.15, library: 2.55 } as const;
const BATH = -0.45;

export const HIGH_ROOMS = oneFloor<HighRoomId>({
  // sorted
  bath: [-ON_HALL + wide, ACROSS.library + half, BATH - half, Z],
  chamber: [ON_HALL + wide, ACROSS.south + half, X, Z],
  herGuard: [ON_HALL + wide, -Z, X, ACROSS.north - half],
  library: [-ON_HALL + wide, -Z, ON_HALL - wide, ACROSS.library - half],
  maids: [-X, ACROSS.south + half, -ON_HALL - wide, Z],
  solar: [ON_HALL + wide, ACROSS.north + half, X, ACROSS.south - half],
  star: [-X, ACROSS.north + half, -ON_HALL - wide, ACROSS.south - half],
  wardrobe: [BATH + half, ACROSS.library + half, ON_HALL - wide, Z],
  watch: [-X, -Z, -ON_HALL - wide, ACROSS.north - half],
});

const wall = (along: 'x' | 'z', at: number, from: number, to: number, doors: readonly number[], deep = THICK): InnerWall =>
  ({ up: false, node: 'between', along, at, from, to, thick: deep, doors });

export const HIGH_WALLS: readonly InnerWall[] = [
  wall('z', -ON_HALL, -Z, Z, [-3.4], thick),
  wall('z', ON_HALL, -Z, Z, [-9, 8.2], thick),
  wall('x', ACROSS.north, -X, -ON_HALL - wide, [-11.3]),
  wall('x', ACROSS.south, -X, -ON_HALL - wide, [-8]),
  wall('x', ACROSS.north, ON_HALL + wide, X, [10.4]),
  wall('x', ACROSS.south, ON_HALL + wide, X, [10.4]),
  wall('x', ACROSS.library, -ON_HALL + wide, ON_HALL - wide, []),
  wall('z', BATH, ACROSS.library + half, Z, [8.2]),
];
export const HIGH_PLAN = planOf<HighRoomId>('upper rooms', Object.values(HIGH_ROOMS), HIGH_WALLS);

/** the steep stair out of the watch room up onto the roof: its middle along the north wall (x), and where he stands to climb it */
export const ROOF_STAIR = [-7.4, -10.2] as const;

const NORTH = Math.PI;
/** Who's up here: her guard before her door, and one of the watch by its window over the lower ward. */
export const HIGH_HANDS: readonly Hand[] = [
  { livery: 'guard', round: [{ at: [11.75, -7.05], facing: NORTH, deed: 'guard', secs: 60 }] },
  // (a step back from the window and to the side of it: the watch's own beds stand under its sill)
  { livery: 'guard', round: [{ at: [-14.75, -9.15], facing: -0.87, deed: 'guard', secs: 60 }] },
];
