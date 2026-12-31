// Highwarden, the castle over the village (world/castle/ builds it, data/houses/castle.ts makes a place of it): its
// ward's plan and the folk who live there. Its story: Wardenhollow is the hollow its wardens watched over. The Marshal,
// whose medallion the War Table gives, rode out of its gate and hasn't come back; her castellan keeps the castle and
// the watch-fire burns till she does. The wagon road leads here from Wardenhollow's east gate.
//
// Its plan (the ring of walls, the two courts, the keep) is data/castlePlan.ts: x east, z south, y up from the lower ward.

import {
  byWall, FRONT, GATE, GATE_AT, inFrame, KEEP, KEEP_ROOF, onWatch, RING, ROOFED, WALLS, within, type Frame, type Spot,
} from './castlePlan';
import { ROOF_ARCHERS, ROOF_WATCH } from './castleRoof';
import type { VillageObject } from './village';

/** a point of the ward's floor (x, z) */
export type WardSpot = Spot;

export const CASTLE_NAME = 'Highwarden';

/** the keep's door: where it's used, where he stands to use it on the landing before it, and how he comes out of it */
export const KEEP_DOOR = { at: [KEEP.x, FRONT.wall - 0.1] as WardSpot, stand: [KEEP.x, FRONT.wall + 1.15] as WardSpot, facing: 0 };

const { thick } = WALLS;
/** against the wall's inner face by the `nth` stretch of the ring, `along` it, turned to the ward */
const against = (nth: number, along: number, off = 0): Frame => byWall(nth, along, thick / 2 + off);

/** the Wayfarer's Arch back to the village: against the wall east of the gate and clear of it, midway between the two buttresses
 *  the wall has from the gatehouse to the tower (curtain.ts) */
export const ARCH = against(4, 12.17, 1.05);
/** the flags laid under it and before it: half their width, and how far back and out from its middle they go (m) */
export const ARCH_FLAGS = { half: 1.75, back: 0.75, out: 2.1 };
export const WAY_BACK = { x: ARCH.x, z: ARCH.z, facing: ARCH.turn };
/** where he arrives, his back to it */
export const ARRIVE = ((): { x: number; z: number; facing: number } => {
  const [x, z] = inFrame(ARCH, 0, 2.5);
  return { x, z, facing: ARCH.turn };
})();

export { VILLAGE_ARCH } from './villageGrown';

const standing = (x: number, z: number, turn = 0): Frame => ({ x, z, turn });
/** What stands in the ward, each by its own frame: its middle and the way it faces, or where its back is to the wall. */
export const PLACES = {
  // --- the upper court, before the keep ---
  /** the watch-fire, lit the night the Marshal rode out */
  fire: standing(0, -7.4),
  /** the castellan's table */
  table: standing(-9.4, -11.3),
  // --- the kitchen's court, at the keep's kitchen door ---
  well: standing(-25.6, -9.4),
  /** the kitchen's cauldron, its oven, the store against the wall and the herb beds */
  cauldron: standing(-24.6, -23.6),
  oven: standing(-24.35, -32.88),
  stores: against(1, 12.4),
  herbs: standing(-26.6, -35.4),
  /** the wagon that brings what they can't grow, by the head of the carts' ramp */
  wagon: standing(-26.7, -4.8, 0.42),
  // --- the Marshal's own court, on the way to her garden ---
  /** the mews against the wall, and Wren's block before it */
  mews: against(6, 22.4),
  orchard: standing(25.4, -40.4),
  /** the archers' range behind the keep: the butts at its east end, shot at from the west */
  range: standing(18.4, -49.6, -Math.PI / 2),
  // --- the lower ward ---
  /** the smithy's lean-to against the west wall */
  smithy: against(2, 13.6),
  /** the training ground's sand, and the arms and the bench by it against the wall */
  sand: standing(-12.2, 10),
  arms: against(3, 5.7),
  /** the garrison's quarters */
  barracks: against(3, 13.4),
  /** the stable against the east wall */
  stable: against(5, 9.9),
  /** the traders by the way up from the gate */
  provisions: standing(13.6, 6.4, -Math.PI / 2 + 0.12),
  dyer: standing(13.4, 11.2, -0.12),
  bowyer: standing(-4.2, 14.8, 0.55 + Math.PI / 2),
  /** the watch's board by the gate */
  orders: standing(2.5, 19.3, 2.1),
} as const satisfies Record<string, Frame>;

/** where the walls are taken by what's built or stood against them: a stretch, and from where to where along it (m) */
export const LEANT: readonly (readonly [nth: number, from: number, to: number])[] = [
  [1, 8.4, 16.6], [2, 6.8, 20.4], [3, 3.4, 20], [4, 9.6, 14.6], [5, 3.6, 16.2], [6, 19.2, 25.6],
];

/** the smith's anvil, out before the forge, and Wren's falcon's block, before the mews: how far along the wall and out from it */
export const ANVIL = { left: -0.6, out: 5.7 };
export const FALCON = { left: -2.6, out: 4.2 };
export const ANVIL_AT = within(PLACES.smithy, ANVIL.left, ANVIL.out), FALCON_AT = within(PLACES.mews, FALCON.left, FALCON.out);

/** the training ground's radius (m) */
export const SAND_R = 4.4;
/** the horses' stalls along the stable: how far each one's middle is along it, the horse in it and its coat */
export const STALLS = [
  { left: -4.2, name: 'Bramble', coat: 'bay' },
  { left: -1.4, name: 'Old Pepper', coat: 'grey' },
  { left: 1.4, name: 'Sorrel', coat: 'chestnut' },
  // (the Marshal's own mare's: its straw kept fresh)
  { left: 4.2, name: 'Lantern', coat: null },
] as const;
/** how far the stable's front is from the wall it's built against (m) */
export const STABLE_DEEP = 5.6;
/** a stall's width (m) */
export const STALL_WIDE = 2.8;

/** What one of the folk does at a stop of the day: what world/castle/acts.ts poses. */
export type Deed = 'stand' | 'guard' | 'hammer' | 'ledger' | 'groom' | 'falcon' | 'stir' | 'warm' | 'survey' | 'draw'
  | 'fold' | 'knead' | 'lay' | 'polish' | 'prune';
/** A stop of someone's round: where, facing which way (rad), doing what for how long (s). */
export interface Stop {
  at: WardSpot; facing: number; deed: Deed; secs: number;
  /** Corners on the walk from this stop to the next. They take no time from either task. */
  via?: readonly WardSpot[];
}
/** A stop in `frame`, `left` and `out` of it, facing `turn` from its own way. */
const by = (frame: Frame, left: number, out: number, turn: number, deed: Deed, secs: number): Stop => {
  const { x, z, turn: facing } = within(frame, left, out, turn);
  return { at: [x, z], facing, deed, secs };
};

/** Those who are talked to: each one's id is their object's and their talk's (data/castleTalk.ts). */
export type CastleSpeaker = 'castellan' | 'chronicler' | 'falconer' | 'gardener' | 'gateSergeant' | 'housekeeper' | 'quartermaster'
  | 'smith' | 'stablehand';

/** One of the castle's own: their name as it hangs over them, what using it says, their round, and how high the floor of it
 *  is, up the keep's stairs (m). */
export interface CastleFolk { id: CastleSpeaker; name: string; title: string; round: readonly Stop[]; up?: number }

/** how far off one of them he's stood to talk (m) */
export const TALK_FROM = 1.3;

const EAST = Math.PI / 2, WEST = -Math.PI / 2, SOUTH = 0, NORTH = Math.PI;

/** The castle's own who are out in the ward, sorted by id (those inside: data/castleKeep.ts). A round's legs are straight: every stop is seen from the one before. */
export const CASTLE_FOLK: readonly CastleFolk[] = [
  { id: 'castellan', name: 'Isolde Marrin', title: 'Castellan of Highwarden', round: [
    by(PLACES.table, 0.38, 0.74, NORTH, 'ledger', 26),
    { at: [-5.8, -8.8], facing: SOUTH + 0.5, deed: 'survey', secs: 9 },
    { at: [-2, -8.4], facing: EAST + 0.4, deed: 'warm', secs: 12 },
    { at: [-5.8, -8.8], facing: SOUTH, deed: 'survey', secs: 5 },
  ] },
  { id: 'falconer', name: 'Wren Tallis', title: 'Falconer', round: [
    by(PLACES.mews, -4, 5.6, -0.6, 'falcon', 24),
    by(PLACES.mews, -5.6, 7, WEST + 0.5, 'falcon', 14),
  ] },
  { id: 'gateSergeant', name: 'Joss Carrow', title: 'Gate Sergeant', round: [
    { at: [9.6, 18.2], facing: WEST - 0.5, deed: 'stand', secs: 22 },
    { at: [8.6, 13.4], facing: NORTH + 0.4, deed: 'survey', secs: 10 },
  ] },
  { id: 'smith', name: 'Maud Ferrier', title: 'Smith and Farrier', round: [
    by(PLACES.smithy, -0.6, 5.05, SOUTH, 'hammer', 30),
    by(PLACES.smithy, 1, 3.4, NORTH, 'warm', 7),
  ] },
  { id: 'stablehand', name: 'Tobin Reed', title: 'Stable Hand', round: [
    by(PLACES.stable, -1.38, STABLE_DEEP + 0.77, NORTH, 'groom', 18),
    by(PLACES.stable, 3.2, STABLE_DEEP + 2.5, NORTH, 'stand', 3.5),
    by(PLACES.stable, 1.42, STABLE_DEEP + 0.77, NORTH, 'groom', 18.5),
    by(PLACES.stable, 1.4, STABLE_DEEP + 2.5, SOUTH, 'survey', 6),
  ] },
];

/** Where one of them is and where he's stood to talk to them (their place's frame). */
export interface Now { at: [number, number]; stand: [number, number] }
/** Where each of them is now, moved with them as they go about their day (world/castle/company.ts): the arrays their
 *  objects hold (`folkObjects`), so what's used is where they are. */
export const FOLK_NOW: Partial<Record<CastleSpeaker, Now>> = {};

/** those whose bodies and talk targets are ready before the room opens (company.ts) */
export const FOLK_THERE = new Set<CastleSpeaker>();

/** `folk` as what's used in their place: each talked to where they are, on the floor they walk (`floor`, m: where
 *  there's another over it, or they're talked to through it). */
export const folkObjects = (folk: readonly CastleFolk[], floor?: number): Omit<VillageObject, 'room'>[] =>
  folk.map(({ id, name, up, round: [{ at, facing }] }) => ({
    id, use: 'talk', reach: 2.1, label: 2.05, tall: 1.9, name, verb: 'Talk', floor: up ?? floor, away: () => !FOLK_THERE.has(id),
    ...(FOLK_NOW[id] ??= {
      at: [at[0], at[1]], stand: [at[0] + Math.sin(facing) * TALK_FROM, at[1] + Math.cos(facing) * TALK_FROM],
    }),
  }));

/** The rest of the garrison and the household, unnamed: what each wears and their round. */
export type Livery = 'carrier' | 'cook' | 'guard' | 'page' | 'recruit';
export interface Hand {
  livery: Livery;
  round: readonly Stop[];
  /** how high they stand, on the walls or in the keep (m) */
  up?: number;
  /** a guard who watches with a bow */
  bow?: boolean;
}

/** one who keeps a post, looking out from `frame` */
const post = ({ x, z, turn }: Frame, up?: number, bow = false): Hand =>
  ({ livery: 'guard', up, bow, round: [{ at: [x, z], facing: turn, deed: 'guard', secs: 60 }] });
/** where the walk is kept: a stretch of the ring, and how far along it */
const WATCH = [[0, 9.5], [1, 13], [2, 12.6], [3, 14], [5, 11.6], [6, 22.5], [7, 9], [8, 12], [9, 19]] as const;
/** the archers' towers: every one that's open, out by its parapet */
const LOOKOUTS: readonly Frame[] = RING.flatMap(([x, z], nth) => {
  if (nth === GATE_AT || ROOFED.has(nth)) return [];
  const turn = byWall(nth, 0).turn + Math.PI;
  return [within({ x, z, turn }, -0.6, 1.9)];
});

export const INNER_WATCH = post(standing(-9.4, -0.9));
/** The carrier stands here to tip both pails over the cook's trough. */
export const WATER_STOP = by(PLACES.cauldron, -2.1, 1.8, EAST + 0.6, 'stand', 8);
// Turn outside the sweep of a hanging pail, then come straight in to the pipes.
const WELL_TURN: WardSpot = [PLACES.well.x + 2.25, PLACES.well.z];

export const CASTLE_HANDS: readonly Hand[] = [
  // the keep's door, the inner gate and the ramp's
  post(standing(-2.75, FRONT.edge - 0.75)),
  post(standing(2.75, FRONT.edge - 0.75)),
  INNER_WATCH,
  post(standing(-20.9, -2.2)),
  // the ward's round
  { livery: 'guard', round: [
    { at: [8.6, 13.2], facing: NORTH, deed: 'guard', secs: 8 },
    { at: [9.4, 4.4], facing: WEST, deed: 'guard', secs: 5 },
    { at: [0.6, 5.2], facing: NORTH, deed: 'guard', secs: 8 },
    { at: [9.4, 4.4], facing: SOUTH, deed: 'guard', secs: 5 },
  ] },
  // the walls, and the gatehouse's roof
  ...WATCH.map(([nth, along]) => post(onWatch(nth, along), WALLS.walk)),
  // The east drum archer shares this watch. Stop short of the drum
  // itself, close enough to exchange news without calling across the roof.
  { livery: 'guard', up: WALLS.top, round: [
    { at: [GATE.x, GATE.z + 2.6], facing: SOUTH, deed: 'guard', secs: 46 },
    { at: [GATE.x + 2.6, GATE.z + 2.6], facing: 0.5, deed: 'guard', secs: 13 },
  ] },
  ...LOOKOUTS.map((frame) => post(frame, WALLS.top, true)),
  ...[-1, 1].map((side) => post(standing(GATE.x + side * GATE.drum.apart, GATE.drum.z + 1.1, side * 0.4), WALLS.top, true)),
  // the keep's roof, and its open turrets
  ...ROOF_WATCH.map((frame) => post(frame, KEEP_ROOF)),
  ...ROOF_ARCHERS.map(({ at, up }) => post(at, up, true)),
  { livery: 'cook', round: [
    by(PLACES.cauldron, -0.97, 0, EAST, 'stir', 24),
    by(PLACES.cauldron, 0.6, 2.8, WEST, 'survey', 7),
  ] },
  { livery: 'carrier', round: [
    { ...by(PLACES.well, 1.5, 0, WEST, 'draw', 12), via: [WELL_TURN] },
    { at: [-22.3, -14.6], facing: EAST, deed: 'survey', secs: 4 },
    WATER_STOP,
    { at: [-22.3, -14.6], facing: SOUTH, deed: 'survey', secs: 4, via: [WELL_TURN] },
  ] },
];

/** the two recruits sparring on the sand (world/castle/spar.ts): their middle, and how far apart they stand (m) */
export const SPAR = { at: [PLACES.sand.x, PLACES.sand.z] as WardSpot, apart: 2.239 };

/** The orchard's trees, and the two that shade the court (x, z). */
export const ORCHARD = [[27.2, -36.4], [28.2, -41], [24.4, -42.4], [-14.6, -3.5], [15.6, -3.7]] as const;
