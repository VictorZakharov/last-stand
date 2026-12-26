// Highwarden, the castle over the village (world/castle/ builds it, data/houses/castle.ts makes a place of it): its
// ward's plan and the folk who live there. Its story: Wardenhollow is the hollow its wardens watched over. The Marshal,
// whose medallion the War Table gives, rode out of its gate and hasn't come back; her castellan keeps the castle and
// the watch-fire burns till she does. A slide took the pass road, so till it's dug out the way up is a Wayfarer's
// Arch: the one on the village's green is temporary (data/places/castle.ts says how to take it down).
//
// The ward's frame: x east, z south, the keep along its north side, the gate in its south wall.

import type { VillageObject } from './village';

/** a point of the ward's floor (x, z) */
export type WardSpot = readonly [number, number];

export const CASTLE_NAME = 'Highwarden';

/** The ward: how far its walls' inner faces are from its middle (m), and the walls' height and thickness. */
export const WARD = { half: 19, high: 5.4, thick: 1.7 };
/** the corner towers and the gate's two (m) */
export const TOWERS = { r: 2.9, high: 8.2, gateR: 2.1, gateHigh: 7.8, gateApart: 4.1 };
/** the keep across the north side: its half width, how far it stands out into the ward past the wall's face, its height */
export const KEEP = { half: 8.2, out: 2.4, high: 11.5 };

/** the keep's door: where it's used, where he stands to use it, and how he comes out of it */
export const KEEP_DOOR = { at: [0, -15.9] as WardSpot, stand: [0, -14.9] as WardSpot, facing: 0 };

/** the Wayfarer's Arch back to the village: its middle, against the west wall between the smithy and the sand, clear of
 *  the gate, facing the ward */
export const WAY_BACK = { x: -16.9, z: 2.9, facing: Math.PI / 2 };
/** where he arrives, his back to it */
export const ARRIVE = { x: -14.4, z: 2.9, facing: Math.PI / 2 };

/** The village's arch: on the green east of the square, facing it (rad about y: its front to -x). */
export const VILLAGE_ARCH = { x: 13.6, z: 3, facing: -Math.PI / 2 };

/** what stands in the ward, by its middle (x, z) */
export const PLACES = {
  /** the watch-fire, lit the night the Marshal rode out */
  fire: [0, -7.6],
  well: [-5.6, 3.4],
  /** the smithy's lean-to against the west wall, its forge and its anvil out in front */
  smithy: [-16.7, -4.2],
  forge: [-17, -5.4],
  anvil: [-13.3, -3.6],
  /** the stable against the east wall: the front of its stalls */
  stable: [13.4, -1.2],
  /** the training ground's sand */
  sand: [-11.6, 10.4],
  /** the kitchen's cauldron and the herb beds */
  cauldron: [12.4, 9.4],
  garden: [15.4, 14.4],
  /** the mews' perches */
  mews: [12.6, -12.6],
  /** the castellan's table */
  table: [-11.2, -12.2],
} as const satisfies Record<string, WardSpot>;

/** the training ground's radius (m) */
export const SAND_R = 4.4;
/** the horses' stalls along the stable: each one's middle (z), the horse in it and its coat */
export const STALLS = [
  { z: -5.4, name: 'Bramble', coat: 'bay' },
  { z: -2.6, name: 'Old Pepper', coat: 'grey' },
  { z: 0.2, name: 'Sorrel', coat: 'chestnut' },
  // (the Marshal's own mare's: its straw kept fresh)
  { z: 3.0, name: 'Lantern', coat: null },
] as const;
/** a stall's width (m) */
export const STALL_WIDE = 2.8;

/** What one of the folk does at a stop of the day: what world/castle/acts.ts poses. */
export type Deed = 'stand' | 'guard' | 'hammer' | 'ledger' | 'groom' | 'falcon' | 'stir' | 'warm' | 'survey' | 'draw'
  | 'fold' | 'knead' | 'lay' | 'polish' | 'prune';
/** A stop of someone's round: where, facing which way (rad), doing what for how long (s). */
export interface Stop { at: WardSpot; facing: number; deed: Deed; secs: number }

/** Those who are talked to: each one's id is their object's and their talk's (data/castleTalk.ts). */
export type CastleSpeaker = 'castellan' | 'chronicler' | 'falconer' | 'gardener' | 'gateSergeant' | 'housekeeper' | 'quartermaster'
  | 'smith' | 'stablehand';

/** One of the castle's own: their name as it hangs over them, what using it says, and their round. */
export interface CastleFolk { id: CastleSpeaker; name: string; title: string; round: readonly Stop[] }

/** how far off one of them he's stood to talk (m) */
export const TALK_FROM = 1.3;

const EAST = Math.PI / 2, WEST = -Math.PI / 2, SOUTH = 0, NORTH = Math.PI;

/** The castle's own who are out in the ward, sorted by id (those inside: data/castleKeep.ts). A round's legs are straight: every stop is seen from the one before. */
export const CASTLE_FOLK: readonly CastleFolk[] = [
  { id: 'castellan', name: 'Isolde Marrin', title: 'Castellan of Highwarden', round: [
    { at: [-10.82, -11.46], facing: NORTH, deed: 'ledger', secs: 26 },
    { at: [-7.6, -9.2], facing: SOUTH + 0.5, deed: 'survey', secs: 9 },
    { at: [-2, -8.6], facing: EAST + 0.4, deed: 'warm', secs: 12 },
    { at: [-7.6, -9.2], facing: SOUTH, deed: 'survey', secs: 5 },
  ] },
  { id: 'falconer', name: 'Wren Tallis', title: 'Falconer', round: [
    { at: [11.2, -11.2], facing: SOUTH - 0.6, deed: 'falcon', secs: 24 },
    { at: [9.4, -9.6], facing: WEST + 0.5, deed: 'falcon', secs: 14 },
  ] },
  { id: 'gateSergeant', name: 'Joss Carrow', title: 'Gate Sergeant', round: [
    { at: [3.4, 14.2], facing: WEST - 0.7, deed: 'stand', secs: 22 },
    { at: [4.6, 9.4], facing: NORTH + 0.4, deed: 'survey', secs: 10 },
  ] },
  { id: 'smith', name: 'Maud Ferrier', title: 'Smith and Farrier', round: [
    { at: [-13.95, -3.6], facing: EAST, deed: 'hammer', secs: 30 },
    { at: [-15.6, -5.2], facing: WEST, deed: 'warm', secs: 7 },
  ] },
  { id: 'stablehand', name: 'Tobin Reed', title: 'Stable Hand', round: [
    { at: [12.63, -2.58], facing: EAST, deed: 'groom', secs: 18 },
    { at: [10.9, 2.0], facing: EAST, deed: 'stand', secs: 7 },
    { at: [12.63, 0.22], facing: EAST, deed: 'groom', secs: 15 },
    { at: [10.9, 0.2], facing: WEST, deed: 'survey', secs: 6 },
  ] },
];

/** Where one of them is and where he's stood to talk to them (their place's frame). */
export interface Now { at: [number, number]; stand: [number, number] }
/** Where each of them is now, moved with them as they go about their day (world/castle/company.ts): the arrays their
 *  objects hold (`folkObjects`), so what's used is where they are. */
export const FOLK_NOW: Partial<Record<CastleSpeaker, Now>> = {};

/** those of them who are in their place: one whose head is still being made comes in when it's done (company.ts) */
export const FOLK_THERE = new Set<CastleSpeaker>();

/** `folk` as what's used in their place: each talked to where they are, on the floor they walk (`floor`, m: where
 *  there's another over it, or they're talked to through it). */
export const folkObjects = (folk: readonly CastleFolk[], floor?: number): Omit<VillageObject, 'room'>[] =>
  folk.map(({ id, name, round: [{ at, facing }] }) => ({
    id, use: 'talk', reach: 2.1, label: 2.05, tall: 1.9, name, verb: 'Talk', floor, away: () => !FOLK_THERE.has(id),
    ...(FOLK_NOW[id] ??= {
      at: [at[0], at[1]], stand: [at[0] + Math.sin(facing) * TALK_FROM, at[1] + Math.cos(facing) * TALK_FROM],
    }),
  }));

/** The rest of the garrison and the household, unnamed: what each wears and their round. */
export type Livery = 'carrier' | 'cook' | 'guard' | 'page' | 'recruit';
export interface Hand { livery: Livery; round: readonly Stop[]; /** how high they stand, on the wall-walk (m) */ up?: number }

export const CASTLE_HANDS: readonly Hand[] = [
  // the keep's door
  { livery: 'guard', round: [{ at: [-2.5, -15.5], facing: SOUTH, deed: 'guard', secs: 60 }] },
  { livery: 'guard', round: [{ at: [2.5, -15.5], facing: SOUTH, deed: 'guard', secs: 60 }] },
  // the ward's round
  { livery: 'guard', round: [
    { at: [6.6, 11.6], facing: NORTH, deed: 'guard', secs: 5 },
    { at: [7.4, -3.6], facing: EAST, deed: 'guard', secs: 5 },
    { at: [4.4, -11.4], facing: SOUTH, deed: 'guard', secs: 7 },
    { at: [7.4, -3.6], facing: WEST, deed: 'guard', secs: 3 },
  ] },
  // the walls
  { livery: 'guard', up: WARD.high, round: [{ at: [-WARD.half - 0.7, 4], facing: WEST, deed: 'guard', secs: 60 }] },
  { livery: 'guard', up: WARD.high, round: [{ at: [WARD.half + 0.7, 7], facing: EAST, deed: 'guard', secs: 60 }] },
  { livery: 'cook', round: [
    { at: [11.43, 9.4], facing: EAST, deed: 'stir', secs: 24 },
    { at: [12.2, 12.2], facing: EAST, deed: 'survey', secs: 7 },
  ] },
  { livery: 'carrier', round: [
    { at: [-4.1, 3.4], facing: WEST, deed: 'draw', secs: 9 },
    { at: [2.4, 5.4], facing: EAST, deed: 'survey', secs: 2 },
    { at: [10.3, 7.6], facing: EAST + 0.3, deed: 'stand', secs: 5 },
    { at: [2.4, 5.4], facing: WEST, deed: 'survey', secs: 2 },
  ] },
];

/** the two recruits sparring on the sand (world/castle/spar.ts): their middle, and how far apart they stand (m) */
export const SPAR = { at: PLACES.sand, apart: 1.75 };
