// The inside of Highwarden's keep, through its door (world/castle/keep.ts builds it, data/houses/castleKeep.ts makes a
// place of it): the great hall with the Marshal's empty seat at its head, and the four rooms off it, the kitchen and the
// armoury to the west, the muniment room and the Marshal's own chamber to the east. Its folk are data/castle.ts's.
//
// Its frame: x east, z south; its door in the middle of the south wall, the seat against the north.
import { type Hand, type CastleFolk, type WardSpot } from './castle';

export const KEEP_NAME = "Highwarden's Keep";

/** The keep's inside: how far its outer walls' inner faces are from its middle (m), and the walls' thickness. */
export const INSIDE = { x: 16, z: 12, thick: 0.6 };
/** the great hall's half width and its height; the rooms' off it (m) */
export const HALL = { half: 6, high: 7.2, sideHigh: 4.3 };
/** the doorways from the hall into the rooms: how far north and south of the middle, half their width, their spring (m) */
export const DOORWAY = { z: 6, half: 0.95, spring: 2.05 };
/** the dais at the hall's head: its half width, where its two steps' edges are (z) and how high each is (m) */
export const DAIS = { half: 4.4, edges: [-7.6, -8.1], step: 0.17 };

/** what stands in the keep, by its middle (x, z) */
export const KEEP_PLACES = {
  /** the Marshal's seat, and her old hound before it */
  seat: [0, -10.7],
  hound: [1.5, -6.7],
  /** the hall's two long tables */
  tableWest: [-2.75, 1.2],
  tableEast: [2.75, 1.2],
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
    { at: [2.6, -6.2], facing: NORTH - 0.3, deed: 'survey', secs: 10 },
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
  // the two by the seat
  { livery: 'guard', round: [{ at: [-5.1, -8.9], facing: SOUTH + 0.35, deed: 'guard', secs: 60 }] },
  { livery: 'guard', round: [{ at: [5.1, -8.9], facing: SOUTH - 0.35, deed: 'guard', secs: 60 }] },
  { livery: 'cook', round: [
    { at: [-11.2, 5.3], facing: SOUTH, deed: 'knead', secs: 24 },
    { at: [-13.75, 6], facing: WEST, deed: 'stir', secs: 14 },
    { at: [-13.4, 4.6], facing: WEST, deed: 'stand', secs: 2 },
  ] },
  // (laying the tables, and back to the kitchen's doorway for more)
  { livery: 'page', round: [
    { at: [-0.9, 3.6], facing: WEST, deed: 'lay', secs: 6 },
    { at: [-0.9, 0.2], facing: WEST, deed: 'lay', secs: 6 },
    { at: [0.9, -1.4], facing: EAST, deed: 'lay', secs: 6 },
    { at: [0.9, 2.6], facing: EAST, deed: 'lay', secs: 7 },
    { at: [0, 6], facing: WEST, deed: 'stand', secs: 0.5 },
    { at: [-8.4, 6], facing: WEST, deed: 'stand', secs: 6 },
    { at: [0, 6], facing: NORTH, deed: 'stand', secs: 0.5 },
  ] },
];

