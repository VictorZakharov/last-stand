// The inside of Highwarden's keep, through its door (world/castle/keep.ts builds it, data/houses/castleKeep.ts makes a
// place of it): the great hall with the Marshal's empty seat at its head, and the rooms off it (castleRooms.ts). A great
// stair rises at its head to the landing the seat stands on, and parts there to the galleries along the hall, the
// musicians' over its lower end joining them, and to the rooms upstairs. Its folk are data/castle.ts's.
//
// Its frame: x east, z south; its door in the middle of the south wall, the seat against the north.
import type { CastleFolk, Hand, WardSpot } from './castle';

export const KEEP_NAME = "Highwarden's Keep";

/** The keep's inside: how far its outer walls' inner faces are from its middle (m), and the walls' thickness. */
export const INSIDE = { x: 16, z: 12, thick: 0.6 };
/** the great hall's half width and its height; the rooms' off it, under the upper floor (m) */
export const HALL = { half: 6, high: 8.4, sideHigh: 4.3 };
/** the doorways from the hall into the rooms either side, into the guard room to the east, and from the galleries into
 *  those over them: where (z), half their width, their spring (m) */
export const DOORWAY = { below: [-6, 3.5], guard: -1.4, above: { west: [-4.5, 7.5, 10.4], east: [-4.5, 3.5, 8.8] }, half: 0.95, spring: 2.05 };
/** The upper floor (m): its top; the galleries' inner edge (x), and where they end by the seat (z); the edges (z) of the
 *  musicians' gallery that joins them, over the hall's whole lower end. */
export const UPPER = { top: 4.5, edge: 3.75, north: -7, bridge: [3, INSIDE.z] } as const;
/** The great stair at the hall's head (m): its first flight's half width, how many steps, the way each runs, where it
 *  comes to its landing (z), and how much wider its lowest steps are, the lowest first. */
export const STAIR = { half: 1.7, steps: 12, run: 0.32, head: -9.6, flare: [0.85, 0.55, 0.33] } as const;
/** The flight from either side of the landing to a gallery (m): how many steps, the middle of its quarter turn (its x to
 *  the east), its line's radius and its inner edge's; from the turn's end it runs on to the gallery's. */
export const SWEEP = { steps: 12, x: 1.9, z: -7.9, r: 3, inner: 1.95 } as const;
/** how long its line's quarter turn is, and all of it (m) */
export const SWEEP_TURN = (SWEEP.r * Math.PI) / 2, SWEEP_LONG = SWEEP_TURN + UPPER.north - SWEEP.z;
/** The spot `along` its line, `from` the turn's middle (m): the east side's. */
export function sweepSpot(along: number, from: number): [x: number, z: number] {
  if (along > SWEEP_TURN) return [SWEEP.x + from, SWEEP.z + along - SWEEP_TURN];
  const angle = along / SWEEP.r;
  return [SWEEP.x + from * Math.sin(angle), SWEEP.z - from * Math.cos(angle)];
}
/** the columns under the galleries' edges and on under the musicians' (z), and how far from the hall's middle (m) */
export const COLUMNS = { x: 3.95, z: [-6.75, -1.9, 3.12, 6.4, 10.2], r: 0.19 } as const;
/** The cups at the near end of each banquet table, in the table's frame. */
export const SERVING_CUP = { x: 0.22, z: 3.07, radius: 0.065, level: 0.967 };
/** what stands in the keep, by its middle (x, z) */
export const KEEP_PLACES = {
  /** the Marshal's seat on the stair's landing, and her old hound at the stair's foot */
  seat: [0, -11.4],
  hound: [1.7, -4.4],
  /** the hall's two long tables */
  tableWest: [-2.45, 0.2],
  tableEast: [2.45, 0.2],
  /** the hall's great hearth, in its west wall */
  hearth: [-5.75, 0],
  // --- the kitchen ---
  oven: [-15.4, 6],
  kitchenTable: [-11.2, 6.2],
  // --- the armoury ---
  armourBench: [-11.4, -5.6],
  brazier: [-14.2, -9.6],
  ridersPlaces: [-13.6, -INSIDE.z],
  // --- the muniment room ---
  desk: [11.4, 6.4],
  // --- the council's chamber ---
  council: [11.3, -8.4],
  // --- up the stairs: the linen's folding table ---
  linen: [-9.2, 11.5],
} as const satisfies Record<string, WardSpot>;

const EAST = Math.PI / 2, WEST = -Math.PI / 2, SOUTH = 0, NORTH = Math.PI;

/** Those of the castle's own who keep to the keep, sorted by id. */
export const KEEP_FOLK: readonly CastleFolk[] = [
  { id: 'chronicler', name: 'Perrin Ashdown', title: 'Keeper of the Rolls', round: [
    { at: [11.4, 7.3], facing: NORTH, deed: 'ledger', secs: 28 },
    { at: [9.4, 9.6], facing: SOUTH, deed: 'survey', secs: 9, via: [[14.85, 8.95]] },
    { at: [INSIDE.x - 0.8, 8.12], facing: EAST, deed: 'stand', secs: 4, via: [[14.86, 8.82], [13.38, 8.81]] },
  ] },
  // (upstairs, from the linen to the musicians' rail, where she sees who's in the hall)
  { id: 'housekeeper', name: 'Nell Harrow', title: 'Housekeeper', up: UPPER.top, round: [
    { at: [-9.2, 10.65], facing: SOUTH, deed: 'fold', secs: 22 },
    { at: [-7.4, 10.3], facing: EAST, deed: 'stand', secs: 2, via: [[-4.9, 10.2], [-4.9, 4.6]] },
    { at: [-1.4, 4], facing: NORTH, deed: 'survey', secs: 10, via: [[-4.9, 4.6], [-4.9, 10.2]] },
    { at: [-10.7, 10.3], facing: WEST, deed: 'stand', secs: 2 },
  ] },
  { id: 'quartermaster', name: 'Bram Oakes', title: 'Quartermaster', round: [
    { at: [-11.4, -6.55], facing: SOUTH, deed: 'polish', secs: 26 },
    { at: [-11.95, -8.24], facing: NORTH + 0.43, deed: 'survey', secs: 9 },
    { at: [-13.37, -8.55], facing: NORTH + 0.67, deed: 'warm', secs: 8 },
    { at: [-11.95, -8.24], facing: NORTH + 0.43, deed: 'stand', secs: 4 },
    // Leave the sword on its saddles before stepping over to the order book.
    { at: [-11.4, -6.55], facing: SOUTH, deed: 'stand', secs: 0.25 },
    // Keep west of the mending table, leaving the east hooks to the watch.
    { at: [-9.93, -10.91], facing: NORTH - 0.47, deed: 'stand', secs: 5.6, via: [[-10.52, -9.96]] },
    { at: [-12.025, -6.46], facing: SOUTH, deed: 'stand', secs: 12 },
  ] },
];

/** The rest who are about the keep, unnamed. */
export const KEEP_HANDS: readonly Hand[] = [
  // the two by the great stair
  { livery: 'guard', round: [{ at: [-2.85, -7.3], facing: SOUTH, deed: 'guard', secs: 60 }] },
  { livery: 'guard', round: [{ at: [2.85, -7.3], facing: SOUTH, deed: 'guard', secs: 60 }] },
  // (the treasury's gate, from the guard room)
  { livery: 'guard', round: [{ at: [10.55, 1.02], facing: WEST, deed: 'guard', secs: 60 }] },
  { livery: 'cook', round: [
    { at: [-11.2, 5.268], facing: SOUTH, deed: 'knead', secs: 24, via: [[-11.68, 5.207], [-12.8, 5.25]] },
    { at: [-14.14, 6], facing: WEST, deed: 'stir', secs: 14 },
    { at: [-13.4, 5.24], facing: EAST, deed: 'stand', secs: 2, via: [[-11.76, 5.228]] },
  ] },
  // Pour from the end of each table: from the aisle a page would have to reach across a bench.
  { livery: 'page', round: [
    { at: [-2.45, 3.84], facing: NORTH, deed: 'lay', secs: 11 },
    { at: [2.45, 3.84], facing: NORTH, deed: 'lay', secs: 9 },
    { at: [0, 4], facing: WEST, deed: 'stand', secs: 2 },
    { at: [-8, 3.7], facing: WEST, deed: 'stand', secs: 9 },
  ] },
  // (the two upstairs: one at the musicians' rail over the hall, one going from the riders' room to it with water)
  { livery: 'guard', up: UPPER.top, round: [{ at: [1.7, 4], facing: NORTH, deed: 'guard', secs: 60 }] },
  { livery: 'page', up: UPPER.top, round: [
    { at: [-9.5, -4.9], facing: WEST, deed: 'survey', secs: 9 },
    { at: [-4.7, -4.5], facing: EAST, deed: 'stand', secs: 4 },
    { at: [-4.7, 3.4], facing: EAST, deed: 'survey', secs: 8 },
    { at: [-4.7, -4.5], facing: WEST, deed: 'stand', secs: 2.8 },
  ] },
];
