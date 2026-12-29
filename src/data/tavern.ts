// The Ember & Oak's keeper, his mugs and his ale (from play: "add NPC to tavern that you can talk to, and he can give
// you a free beer that you drink for 5 seconds with a nice animation. Guy at tavern must be unique, not like the other
// ones"; then, "All cups should be accounted for... he has some standing on the side, he actually grabs one... pours
// some beer, and gives it to you... the bartender comes to wherever the cup was left, and washes it, and after places
// it back with the other cups... if you keep asking for drinks you could run out of cups. Give him more tasks to do").
// Where everything he works at stands, in the tavern's room (m: x across it, west to east, z from back to front; the
// bar runs down its east side, he works behind it), how long each of his tasks takes, and the ale as a skill every hero
// knows off his bar (combat/skills/ale.ts). His day is world/tavern.ts, his mugs game/mugs.ts.
import type { SkillDef } from '../types';

/** Depth measured from the centre. Keep the hearth, tools and work positions aligned with the rear wall. */
export const TAVERN_HALF_DEPTH = 5.4;
const BACK_WALL = -TAVERN_HALF_DEPTH;

/** the keeper's name, and what he is (the talk's, the guide's and the village object's) */
export const KEEPER = { name: 'Bertram Tunwell', title: 'Keeper of the Ember & Oak' } as const;

/** how much larger his head is than it's made (from play: "too small" for his body), and how much higher its middle
 *  stands for it and his longer neck (m): his model's, and what the greeting's lens is framed for */
export const KEEPER_HEAD_SIZE = { times: 1.22, higher: 0.035 } as const;

/** The first welcome. Seconds in the final MP3, including the pauses between takes. */
export const KEEPER_WELCOME = {
  lines: [
    { at: 0, words: 'Welcome, my friend.' },
    { at: 2.2, words: 'Lovely to see a new face in here.' },
    { at: 4.85, words: 'You look like you could use a drink.' },
    { at: 6.87, words: 'It’s on the house.' },
    { at: 8.65, words: 'Ale to keep you standing.' },
    { at: 10.32, words: 'Cider to keep you moving.' },
    { at: 12.28, words: 'Bitter if you mean to hit hard.' },
    { at: 15.3, words: 'My father called it bad business.' },
    { at: 17.97, words: 'I call it looking after my regulars.' },
  ],
  end: 21.1,
} as const;

/** His face in his oval, drawn from his model looking at the camera (Kenneth's round 3; the village folk's
 *  portraits, `ui/guide/folkPortraits.ts`, which stage him and square his head and eyes to the camera themselves): his
 *  neck's and head's turns over that (rad: his head a little down, as a man looks at one across his bar), and a framing
 *  kept for a picture of his own (m over his feet it looks at, how far before his face, its field of view in degrees;
 *  the folk share `FOLK_SHOT`'s now). */
export const KEEPER_PORTRAIT = { neck: { pitch: 0, yaw: 0 }, head: { pitch: -0.04, yaw: 0 }, frame: { at: 1.66, far: 0.62, fov: 26 } } as const;

/** a place on the room's floor: where he stands for a task, and which way he faces (rad: 0 to +z, a quarter to +x) */
export interface Spot { x: number; z: number; facing: number }
const WEST = -Math.PI / 2, EAST = Math.PI / 2, NORTH = Math.PI;

/** where he serves from behind the bar, facing west across it (and where a hero asks him) */
export const KEEPER_SPOT = { x: 4.62, z: -0.7 } as const;
/** the bar: its middle line, its top, how far each of its edges is from that line, and how far along the room it runs */
// (81 cm before the back counter: he's 34 to 36 cm from his middle to his knee, apron or elbow as
// he walks and turns there, and with the bar 23 cm nearer the counter, at 4.1, no way of his fitted: his apron went 14 cm
// into the counter and his sleeve 8 into the bottles' shelf, seen by the owner, `lab keeperday --parts drawn`)
export const BAR = { x: 3.87, top: 1.07, half: 0.35, from: -3.1, to: 1.0 } as const;
/** the house's own cups standing on it, no one's to take (room m) */
export const BAR_CUPS: readonly { x: number; z: number; metal: boolean }[] = [
  { x: BAR.x - 0.1, z: -1.9, metal: false }, { x: BAR.x - 0.1, z: -1.4, metal: true },
  { x: BAR.x - 0.1, z: 0.25, metal: false }, { x: BAR.x - 0.1, z: 0.6, metal: false },
];
/** the back counter behind him against the east wall, under the bottles' shelves: its front edge, its top, and how far
 *  along the room it runs (his clean mugs and his wash tub stand on it) */
// (its top under his elbows as they swing walking the aisle behind the bar, which holds him nearer it than the bar: at
// 0.9 his left elbow's ball went 2.2 cm into its edge, `lab tavern`)
export const BACK = { front: 5.03, wall: 5.4, top: 0.86, from: -1.95, to: 0.75 } as const;
/** how far its foot is set back under it, and how high (m): room for his boots, as any counter worked at has. Straight
 *  down, his toes went 4 cm into it as he turned */
export const BACK_FOOT = { back: 0.07, high: 0.12 } as const;

/** the kegs lying on their rack past the back counter's end, and the bottles' shelves hung over the counter: each
 *  one's footprint as it's drawn (room m; world/houses/tavern.ts builds them) */
export const KEG_RACK = { x0: 4.65, x1: 5.35, z0: BACK_WALL + 0.1, z1: BACK_WALL + 1.6 } as const;
// (as deep as the bottles' two rows and no more: at 0.3 m his elbow met it as he turned with an arm raised)
export const BOTTLE_SHELVES = { x0: 5.17, x1: 5.4, z0: -2.3, z1: 0.3 } as const;

/** how many mugs the tavern has, every one of them somewhere at all times (game/mugs.ts) */
// (ten, from Kenneth's round 3: "10 cups")
export const MUG_COUNT = 10;
/** where each clean mug stands on the back counter (z), in a row, mouth up: a mug's width and a finger apart */
export const SHELF_SLOTS: readonly number[] = Array.from({ length: MUG_COUNT }, (_, i) => -1.86 + i * 0.1);
/** the wash tub on the back counter: its middle (z) and its radius (m), and how high its water stands over the counter */
// (wider, open: a mug and both his hands go in it; Kenneth's round 4)
export const TUB = { z: 0.3, r: 0.2, water: 0.1, high: 0.15 } as const;
/** his row of clean mugs on the back counter: how far before the counter's middle each stands, and how far round and how
 *  high it is with its handle (m: the lab keeps his free hands out of it) */
export const MUG_ROW = { before: 0.06, r: 0.055, high: 0.16 } as const;

/** the long table's middle and half sizes (room m), by the stair up the west wall, its one bench on its open side: 1.02 m
 *  between it and the stair and 1.5 m past its end to the front wall, and the bench clear of the round the keeper walks
 *  past the chess table with his broom. (It was 0.9 by 2.2 m and 80 cm off the stair: room for the keeper, 0.52 m
 *  across, and none for a hero, 0.9 m: "having trouble sometimes going through here", Kenneth's) */
export const LONG_TABLE = { x: -2.52, z: 1.5, hx: 0.36, hz: 0.95 } as const;
/** how far along the room he stands at the back counter, its tub and its shelves (m: his knee, lifted as he steps up to
 *  it, clear of its front) */
const AT_COUNTER = BACK.front - 0.41;
/** his places: the tap (his serving spot), the clean mugs, the tub, the bottles' shelf, the cask's tap, the bar's
 *  end where he comes out into the room, and in the room the hearth, the two tables he wipes and the broom's and
 *  the poker's corners */
export const PLACES = {
  tap: { x: KEEPER_SPOT.x, z: KEEPER_SPOT.z, facing: WEST },
  mugs: { x: AT_COUNTER, z: -1.41, facing: EAST },
  tub: { x: AT_COUNTER, z: TUB.z, facing: EAST },
  bottles: { x: AT_COUNTER, z: -0.6, facing: EAST },
  cask: { x: BAR.x + BAR.half + 0.36, z: -0.36, facing: WEST },
  // (a long arm's and a poker's length back from the fire: at 2.75 his boots were nearly in it, "he is too close to
  // that fire, distance him a bit")
  hearth: { x: 0.6, z: BACK_WALL + 1.55, facing: NORTH },
  // (between two of the four stools round it: at 0.82, -0.68 he stood in the fourth, set there for chess of four)
  smallTable: { x: 1.06, z: -0.34, facing: Math.atan2(-0.76, 0.14) },
  // (the long table wiped from each of its ends, close in: from 0.45 m past its end, his rag went into the air)
  longTable: { x: LONG_TABLE.x + 0.18, z: LONG_TABLE.z + LONG_TABLE.hz + 0.31, facing: NORTH },
  longTableFar: { x: LONG_TABLE.x, z: LONG_TABLE.z - LONG_TABLE.hz - 0.28, facing: 0 },
  // (the broom's corner at his left hand, which holds it: with the corner 10 cm to his right it crossed his face and
  // shins on its way there and back)
  broom: { x: 4.85, z: 1.52, facing: EAST },
  // (a step along from the fire, facing the stone from half a metre back, the poker's place before his right hand: from
  // 31 cm his wrist went 8 cm into the stone as he turned away, and stood alongside it he had to walk past it and come
  // back, "like a lost NPC" to a reviewer)
  poker: { x: 1.2, z: BACK_WALL + 1.44, facing: NORTH },
  // (round 7: past the bar's end in his own aisle, before the plates' shelf on the back wall, x 3.2 to 4.8, 1.95 up)
  plates: { x: 4.65, z: BACK_WALL + 0.65, facing: NORTH },
} as const satisfies Record<string, Spot>;
/** the chimney's stone as it faces the room (room m; world/tavernJoinery.ts `fireside` dresses it): from side to side,
 *  its face, how wide it is either side of the fire, how high the fire's opening is, and the keystone hung lower in its
 *  middle */
export const CHIMNEY = {
  x0: -0.42, x1: 1.62, face: BACK_WALL + 0.84, back: BACK_WALL, side: 0.44, opens: 1,
  key: { x0: 0.47, x1: 0.73, from: 0.97, face: BACK_WALL + 0.89 },
} as const;
/** where the broom leans against the east wall by the bar's end, and the poker against the chimney's face by the fire
 *  (m, where its grip rests) */
// (its handle's end on the plaster: at 5.32 it stood 3 cm in the wall, seen by the last pose review of #1689)
export const BROOM_AT = { x: 5.28, z: 1.3 } as const;
// (its grip's ring clear of the stone: at -3.45 it leant inside the chimney, put away it was gone, and his hand went
// 9 cm into the stone after it, seen by the pose review of #1689)
export const POKER_AT = { x: 1.46, z: CHIMNEY.face + 0.05 } as const;
/** the tables he wipes: their middle and their top (m), how far across its top his rag goes (m), and its edge (a round
 *  one's radius, a long one's half sizes across and along the room, m) */
export const TABLES = {
  smallTable: { x: 0.3, z: -0.2, top: 0.76, reach: 0.32, r: 0.45 },
  longTable: { ...LONG_TABLE, top: 0.76, reach: 0.38 },
  // (the party's round table by the hearth, its map on it: a mug is set down on it and he collects it from there)
  partyTable: { x: -3.2, z: -1.6, top: 0.76, reach: 0.6, r: 0.75 },
} as const;
/** the floor he sweeps in front of the bar: the way his broom goes (m), out and back */
// (clear of the bar stools by 30 cm and more, his body and his broom's head, as he sweeps past them: along them at
// 2.7, 25 cm from their middles, "the broom and parts of him pass through the bar stools", Kenneth's round 8; at 1.95
// its head swung to 23 cm from one; 15 cm nearer the room's middle since the bar and they moved out into it)
export const SWEEP: readonly [number, number][] = [[1.59, 1.6], [1.59, -1.4], [1.5, -2.3], [1.1, -1.0], [1.2, 1.6]];
/** the stools before the bar (their middles' z, all `BAR_STOOL_X` along the room): world/houses/tavern.ts builds them,
 *  his ways keep off them (world/tavernNav.ts) */
// (back from the bar's front by what a body sat facing it needs, his knees and shins clear of the counter and his feet
// set between, his forearm on the bar: 0.4 m off it, a sat body facing the bar had his knees in its front; Kenneth's
// round 4, "move the chairs back a bit to have enough space")
export const BAR_STOOL_X = BAR.x - 1.15;
export const BAR_STOOLS: readonly number[] = [-2.2, -1.2, -0.2, 0.7];
/** how high the bar stools' tops stand, and their rung round the legs (m) */
export const BAR_STOOL_HIGH = 0.66, BAR_STOOL_RUNG = 0.25;

/** how fast he walks (m/s) and turns (rad/s: about 170° a second, as a person turns on the spot), and how quickly he
 *  comes up to his pace and down from it (m/s²: over a walker's first step or two, not at full pace in a frame) */
// (turned on the spot no faster than his feet step round under him: at 3 rad/s they fell behind and crossed)
export const WALK = { speed: 1.05, turn: 2.2, accel: 2.2 } as const;
/** how fast he turns on the spot (rad/s: as fast as his feet step round under him, a few steps to a half turn) */
// (1.5 led his feet: the heroes' gait steps round under a turning body, and faster his pelvis turned past his planted
// feet and they read crossed, "when he turns, his feet end up crossing each other")
// (2.4: about round in 1.3 s, brisk as a man turns about, "when he turns around (in the same spot), its very slow",
// Kenneth's round 4; slowed while a planted foot lags, `feetCaughtUp`)
export const TURN_ON_SPOT = 2.4;
/** how far ahead along his way he looks to steer (m), how far from its end he turns to the place's facing as he comes
 *  in (m), how far off his way's heading it must set off for him to turn on the spot before he walks, and how far
 *  behind him his way must turn as he walks for him to stop and turn back on the spot (rad) */
export const STEER = { look: 0.42, arrive: 0.35, turnFirst: 1.1, back: 1.9 } as const;

/** how near the bar's front a hero comes (m, from the stand before the tap) before he leaves what he's doing and comes
 *  to serve, and how long he lingers there after the hero has gone (s) */
export const COME_TO_BAR = { near: 2.6, linger: 4 } as const;
/** how far from the bar's front edge a hero may stand to set his empty mug down on it (m); further, he sets it on the
 *  nearest table */
export const SET_DOWN_WITHIN = 1.4;

/** each of his tasks' time at its place (s), the walk to it aside */
export const TASK = {
  // (the empty one taken quicker, "faster and natural", Kenneth's round 3: drawn in 1.4 s and lifted in 0.8 before)
  take: 0.7, reachTap: 0.45, pour: 1.35, slide: 0.9, collect: 0.55, drawIn: 0.9, wash: 4.4, dry: 1.8, shelve: 0.7,
  wipeBar: 9, wipeTable: 9, sweep: 1.4, stoke: 5, cask: 4, bottles: 6, fetch: 0.8,
  // (round 7's quiet tasks: the bottles looked over, the clean mugs counted, the counter's shelves checked, the plates
  // studied)
  lookBottles: 7, count: 6, checkStock: 6, plates: 7,
} as const;
/** a wash's parts (shares of it): the mug lowered into the water by the first, scrubbed inside until the second,
 *  rinsed with two dips until the third, and shaken off over the tub after */
export const WASH = [0.12, 0.6, 0.8] as const;
/** his serving's beats, from the mug taken off the back counter at the tap (s): the pour, the slide */
export const SERVE = { fill: [0.3, 1.7], slide: [1.9, 2.6], long: 2.9 } as const;
/** how far the hero may have walked from the bar's front (m) when the mug reaches him, or it waits on the bar */
export const SERVED_WITHIN = 1.8;

/**
 * The ale: drunk over `castTime` (s), standing still (`still`: nothing cast over it, no step taken), its gulps and its
 * last sigh played by the skill (`fireAt` early, so the gulps can be timed from it). Free; drunk to the end it
 * fortifies him for his next run (`ALE_BOOST`, game/aleBoost.ts), with foam on his lips and a contented "Ahh".
 */
/** what the ale gives, drunk to the end (game/aleBoost.ts): his life's most this share more in his next run, for
 *  its first `waves` waves at most; one at a time, never stacked (from Kenneth's round 3) */
export const ALE_BOOST = { life: 0.05, waves: 5 } as const;
/** his three brews: Oakheart Ale (`ale`), Quickstep Cider and Bramblebite Bitter (Kenneth's picks) */
export type BrewId = 'ale' | 'cider' | 'bitter';
export const BREW_IDS: readonly BrewId[] = ['ale', 'cider', 'bitter'];
/** what Quickstep Cider and Bramblebite Bitter give, as the ale gives its health: his walking this share quicker, or
 *  every hit of his this share harder, in his next run, for its first `waves` waves at most. One beer at a time: a
 *  different one replaces it (game/aleBoost.ts) */
export const CIDER_BOOST = { speed: 0.05, waves: 5 } as const;
export const BITTER_BOOST = { damage: 0.05, waves: 5 } as const;
/** the share of his pace a hero walks at drinking the ale, the mug at his lips ("allow to move while drinking, just
 *  .5 of normal speed", Kenneth's round 6) */
export const ALE_DRINK = { pace: 0.5 };
export const ALE: SkillDef = {
  key: 'q', impl: 'ale', name: 'Oakheart Ale', desc: 'A mug of the Ember & Oak\'s ale, on the house.', tags: ['consumable'],
  cost: 0, cooldown: 0, castTime: 5, fireAt: 0.01, still: true, ale: 'ale',
  icon: { glyph: '🍺', color: '#d8a040' },
};
/** the other two brews, drunk as the ale is: skills of their own, so a co-op partner's game knows which is drunk */
export const CIDER: SkillDef = {
  ...ALE, impl: 'cider', name: 'Quickstep Cider', desc: 'A mug of Bertram\'s cider, on the house.', ale: 'cider',
  icon: { glyph: '🍺', color: '#9ad85a' },
};
export const BITTER: SkillDef = {
  ...ALE, impl: 'bitter', name: 'Bramblebite Bitter', desc: 'A mug of Bertram\'s bramble bitter, on the house.',
  ale: 'bitter', icon: { glyph: '🍺', color: '#c878e0' },
};
/** each brew's skill, and what it gives in a few words */
export const BREWS: Readonly<Record<BrewId, { def: SkillDef; gives: string; waves: number }>> = {
  ale: { def: ALE, gives: `+${Math.round(ALE_BOOST.life * 100)}% max health`, waves: ALE_BOOST.waves },
  cider: { def: CIDER, gives: `+${Math.round(CIDER_BOOST.speed * 100)}% walking speed`, waves: CIDER_BOOST.waves },
  bitter: { def: BITTER, gives: `+${Math.round(BITTER_BOOST.damage * 100)}% damage`, waves: BITTER_BOOST.waves },
};

/** The drink's beats (shares of its time): the hand takes the mug off the bar, lifts it to the lips, three long
 *  swallows with the mug tipped up and a breath between, lowers it to his chest and breathes out, content, and sets
 *  it down on the bar before him. */
export const ALE_BEATS = {
  /** each swallow's middle (a gulp heard there) */
  gulps: [0.3, 0.46, 0.62],
  /** his contented breath out, the mug at his chest */
  sigh: 0.8,
  /** the empty mug set down on the bar (its hand's out to it): the ledger's mug from his hand to the bar */
  setDown: 0.95,
} as const;
