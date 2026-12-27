// The keep's cellars, under its ground floor: what a castle needs to sit out a siege. To the west its siege stores, the
// cold larder and the ale and wine; between them the well and the great vault; to the east the grain, and the gaoler, past
// whom alone the three cells are come to. A place of its own (data/houses/castleCellars.ts), come to by the turrets' stairs
// from the kitchen and the council room (castleStairs.ts). All of it is vaulted in stone (`VAULTS`), so its columns, its
// corbels and what stands about them are placed off its bays.
//
// Its frame is the keep's (castleKeep.ts), its own floor at y = 0: x east, z south, in metres.
import type { Hand } from './castle.ts';
import { INSIDE } from './castleKeep.ts';
import { oneFloor, planOf, type InnerWall } from './castlePlans.ts';

export const CELLARS_NAME = "Highwarden's cellars";
/** its walls' heads, over the crowns of its vaults (m) */
export const CELLARS_HIGH = 3.9;

export type CellarRoomId = 'ale' | 'cellMiddle' | 'cellNorth' | 'cellSouth' | 'gaol' | 'gaoler' | 'grain' | 'larder' | 'siege' | 'vault' | 'well';

const { x: X, z: Z, thick } = INSIDE;
/** the walls under the great hall's (x), those between two rooms, and the cells' front (m) */
const ON_HALL = 6.3, THICK = 0.3, CELLS = 10.35;
const half = THICK / 2, wide = thick / 2;
/** the walls across (z): to the west, in the middle, to the east, and between the cells */
const ACROSS = { siege: -4.25, ale: 2.75, well: -2.85, gaoler: -5.85, grain: 3.15, cells: [-2.85, 0.15] } as const;

export const CELLAR_ROOMS = oneFloor<CellarRoomId>({
  // sorted
  ale: [-X, ACROSS.ale + half, -ON_HALL - wide, Z],
  cellMiddle: [CELLS + half, ACROSS.cells[0] + half, X, ACROSS.cells[1] - half],
  cellNorth: [CELLS + half, ACROSS.gaoler + half, X, ACROSS.cells[0] - half],
  cellSouth: [CELLS + half, ACROSS.cells[1] + half, X, ACROSS.grain - half],
  gaol: [ON_HALL + wide, ACROSS.gaoler + half, CELLS - half, ACROSS.grain - half],
  gaoler: [ON_HALL + wide, -Z, X, ACROSS.gaoler - half],
  grain: [ON_HALL + wide, ACROSS.grain + half, X, Z],
  larder: [-X, ACROSS.siege + half, -ON_HALL - wide, ACROSS.ale - half],
  siege: [-X, -Z, -ON_HALL - wide, ACROSS.siege - half],
  vault: [-ON_HALL + wide, ACROSS.well + half, ON_HALL - wide, Z],
  well: [-ON_HALL + wide, -Z, ON_HALL - wide, ACROSS.well - half],
});

const wall = (along: 'x' | 'z', at: number, from: number, to: number, doors: readonly number[], deep = THICK): InnerWall =>
  ({ up: false, node: 'between', along, at, from, to, thick: deep, doors });

export const CELLAR_WALLS: readonly InnerWall[] = [
  wall('z', -ON_HALL, -Z, Z, [-9.75, -1.15, 6.7], thick),
  wall('z', ON_HALL, -Z, Z, [-9.4, 6.7], thick),
  wall('x', ACROSS.siege, -X, -ON_HALL - wide, []),
  wall('x', ACROSS.ale, -X, -ON_HALL - wide, []),
  wall('x', ACROSS.well, -ON_HALL + wide, ON_HALL - wide, [0]),
  wall('x', ACROSS.gaoler, ON_HALL + wide, X, [8.4]),
  wall('x', ACROSS.grain, ON_HALL + wide, X, []),
  wall('z', CELLS, ACROSS.gaoler + half, ACROSS.grain - half, [-4.35, -1.35, 1.65]),
  ...ACROSS.cells.map((at) => wall('x', at, CELLS + half, X, [])),
];
export const CELLAR_PLAN = planOf<CellarRoomId>('cellars', Object.values(CELLAR_ROOMS), CELLAR_WALLS);

/** The vaults: how high they spring and their crowns (m), and each room's bays, the lines between them (x, z). A line inside
 *  a room stands on columns where the two ways' cross; a doorway comes in under the middle of a bay, where it's high. */
export const VAULTS = { spring: 2.0, crown: 3.72 } as const;
const WEST = [-X, -12.87, -9.73, -ON_HALL - wide], MIDDLE = [-6, -2.9, 2.9, 6], EAST = [ON_HALL + wide, 9.73, 12.87, X];
export const BAYS: Readonly<Record<CellarRoomId, { x: readonly number[]; z: readonly number[] }>> = {
  // sorted
  ale: { x: WEST, z: [2.9, 8.8, Z] },
  cellMiddle: { x: [10.5, X], z: [-2.7, 0] },
  cellNorth: { x: [10.5, X], z: [-5.7, -3] },
  cellSouth: { x: [10.5, X], z: [0.3, 3] },
  gaol: { x: [ON_HALL + wide, 10.2], z: [-5.7, -2.8, 0.1, 3] },
  gaoler: { x: EAST, z: [-Z, -6] },
  grain: { x: EAST, z: [3.3, 8.8, Z] },
  larder: { x: WEST, z: [-4.1, 2.6] },
  siege: { x: WEST, z: [-Z, -7.5, -4.4] },
  vault: { x: MIDDLE, z: [-2.7, 0.4, 4.6, 8.8, Z] },
  well: { x: MIDDLE, z: [-Z, -7.5, -3] },
};
/** where a column stands: every crossing of two lines inside a room (x, z) */
export const COLUMNS: readonly (readonly [number, number])[] = Object.values(BAYS)
  .flatMap(({ x, z }) => x.slice(1, -1).flatMap((one) => z.slice(1, -1).map((other) => [one, other] as const)));

/** the castle's well, under the middle of the vault behind the columns (its middle, and its kerb's reach, m) */
export const WELL = { x: 0, z: -9.75, r: 1.3 } as const;

const NORTH = Math.PI;
/** Who's down here: the gaoler's man, by the way to the cells. */
export const CELLAR_HANDS: readonly Hand[] = [
  { livery: 'guard', round: [{ at: [10.1, -7.05], facing: NORTH, deed: 'guard', secs: 60 }] },
];
