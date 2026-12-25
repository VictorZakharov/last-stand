// The inside of Highwarden's keep, through its door (world/castle/keep.ts builds it, data/houses/castleKeep.ts makes a
// place of it): the great hall with the Marshal's empty seat at its head, and the four rooms off it, the kitchen and the
// armoury to the west, the muniment room and the Marshal's own chamber to the east. A great stair rises at its head to
// the landing the seat stands on, and parts there to the galleries along the hall, a bridge joining them, and to the four rooms over those: the solar and the riders' long
// room to the west, the star room and the council chamber to the east. Its folk are data/castle.ts's.
//
// Its frame: x east, z south; its door in the middle of the south wall, the seat against the north.
import { type Hand, type CastleFolk, type WardSpot } from './castle';

export const KEEP_NAME = "Highwarden's Keep";

/** The keep's inside: how far its outer walls' inner faces are from its middle (m), and the walls' thickness. */
export const INSIDE = { x: 16, z: 12, thick: 0.6 };
/** the great hall's half width and its height; the rooms' off it, under the upper floor (m) */
export const HALL = { half: 6, high: 8.4, sideHigh: 4.3 };
/** the doorways from the hall into the rooms, and from the galleries into those over them: where (z), half their width,
 *  their spring (m) */
export const DOORWAY = { below: [-6, 3.5], above: [-4.5, 3.5], half: 0.95, spring: 2.05 };
/** The upper floor (m): its top; the galleries' inner edge (x), and where they end by the seat (z); the bridge's edges
 *  (z). */
export const UPPER = { top: 4.5, edge: 3.75, north: -7, bridge: [3, 5] } as const;
/** The great stair at the hall's head (m): its first flight's half width, how many steps, the way each runs, where it
 *  comes to its landing (z), and how much wider its lowest steps are, the lowest first. */
export const STAIR = { half: 1.7, steps: 12, run: 0.32, head: -9.6, flare: [0.85, 0.55, 0.33] } as const;
/** The flight from either side of the landing to a gallery (m): how many steps, the middle of its quarter turn (its x to
 *  the east), its line's radius and its inner edge's; from the turn's end it runs on to the gallery's. */
export const SWEEP = { steps: 12, x: 1.9, z: -7.9, r: 3, inner: 1.95 } as const;
/** the columns under the galleries' edges and the bridge's ends (z), and how far from the hall's middle (m) */
export const COLUMNS = { x: 3.95, z: [-6.75, -1.9, 3.12, 4.8], r: 0.19 } as const;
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
  armourBench: [-11.4, -5.4],
  brazier: [-14.2, -9.6],
  // --- the muniment room ---
  desk: [11.4, 6.4],
  // --- the Marshal's chamber ---
  bed: [14.2, -8.6],
  linen: [10.4, -4.0],
  // --- up the stairs ---
  council: [11.3, -6.2],
  telescope: [13.2, 9.2],
  orrery: [10.6, 5.6],
  loom: [-13.4, 8.6],
  harp: [-8.6, 9.8],
} as const satisfies Record<string, WardSpot>;

const EAST = Math.PI / 2, WEST = -Math.PI / 2, SOUTH = 0, NORTH = Math.PI;

/** Those of the castle's own who keep to the keep, sorted by id. */
export const KEEP_FOLK: readonly CastleFolk[] = [
  { id: 'chronicler', name: 'Perrin Ashdown', title: 'Keeper of the Rolls', round: [
    { at: [11.4, 7.3], facing: NORTH, deed: 'ledger', secs: 28 },
    { at: [9.4, 9.6], facing: SOUTH, deed: 'survey', secs: 9 },
    { at: [9.4, 7.6], facing: EAST, deed: 'stand', secs: 4 },
  ] },
  { id: 'housekeeper', name: 'Nell Harrow', title: 'Housekeeper', round: [
    { at: [10.4, -4.85], facing: SOUTH, deed: 'fold', secs: 22 },
    { at: [8.8, -6], facing: WEST, deed: 'stand', secs: 2 },
    { at: [3.1, -5.2], facing: NORTH + 0.4, deed: 'survey', secs: 10 },
    { at: [8.8, -6], facing: EAST, deed: 'stand', secs: 2 },
  ] },
  { id: 'quartermaster', name: 'Bram Oakes', title: 'Quartermaster', round: [
    { at: [-11.4, -6.35], facing: SOUTH, deed: 'polish', secs: 26 },
    { at: [-9.4, -8.8], facing: NORTH, deed: 'survey', secs: 9 },
    { at: [-12.8, -8.8], facing: WEST, deed: 'warm', secs: 8 },
    { at: [-9.4, -8.8], facing: NORTH, deed: 'stand', secs: 4 },
  ] },
];

/** The rest who are about the keep, unnamed. */
export const KEEP_HANDS: readonly Hand[] = [
  // the two by the great stair
  { livery: 'guard', round: [{ at: [-2.85, -7.3], facing: SOUTH, deed: 'guard', secs: 60 }] },
  { livery: 'guard', round: [{ at: [2.85, -7.3], facing: SOUTH, deed: 'guard', secs: 60 }] },
  { livery: 'cook', round: [
    { at: [-11.2, 5.3], facing: SOUTH, deed: 'knead', secs: 24 },
    { at: [-13.75, 6], facing: WEST, deed: 'stir', secs: 14 },
    { at: [-13.4, 4.6], facing: WEST, deed: 'stand', secs: 2 },
  ] },
  // (laying the tables, and back to the kitchen's doorway for more)
  { livery: 'page', round: [
    { at: [-0.85, 2.6], facing: WEST, deed: 'lay', secs: 6 },
    { at: [-0.85, -0.8], facing: WEST, deed: 'lay', secs: 6 },
    { at: [0.85, -2.2], facing: EAST, deed: 'lay', secs: 6 },
    { at: [0.85, 1.6], facing: EAST, deed: 'lay', secs: 7 },
    { at: [0, 4], facing: WEST, deed: 'stand', secs: 0.5 },
    { at: [-8, 3.7], facing: WEST, deed: 'stand', secs: 6 },
    { at: [0, 4], facing: NORTH, deed: 'stand', secs: 0.5 },
  ] },
  // (the two upstairs: one on the bridge over the hall, one going from the riders' beds to the stairs' head)
  { livery: 'guard', up: UPPER.top, round: [{ at: [1.7, 4], facing: NORTH, deed: 'guard', secs: 60 }] },
  { livery: 'page', up: UPPER.top, round: [
    { at: [-8.2, -4.5], facing: WEST, deed: 'survey', secs: 9 },
    { at: [-4.9, -4.5], facing: EAST, deed: 'stand', secs: 2 },
    { at: [-4.9, 3.4], facing: EAST, deed: 'survey', secs: 8 },
    { at: [-4.9, -4.5], facing: WEST, deed: 'stand', secs: 0.5 },
  ] },
];

