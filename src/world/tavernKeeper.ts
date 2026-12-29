// The Ember & Oak's keeper at his day's work (world/rooms.ts builds the tavern and calls this; data/tavern.ts has where
// everything stands and how long each task takes; game/mugs.ts is the ledger of his mugs; his body is
// entities/models/keeper.ts, posed each frame from what this asks of it).
// From play: "Why is he holding the cup the entire time... if he did not pour beer into the cup yet then it should be
// empty... All cups should be accounted for. If he needs a cup, he has some standing on the side, he actually grabs one
// (and now there is one less from the bunch), he pours some beer, and gives it to you... you place it down on the table
// (when character is done drinking)... the bartender comes to wherever the cup was left, and washes it, and after
// places it back with the other cups... if you keep asking for drinks you could run out of cups. Give him more tasks to
// do. He is wiping the same place over and over, have him wipe all spots."
// - His mugs stand clean on the back counter. Asked for ale, he takes one (empty), fills it at the cask's tap, sets it
//   down and pushes it across the bar to the hero, who takes it up as it stops and drinks it (`Player.drinkAle`), and
//   sets it down empty on the bar before him (on the nearest table if he's walked off from the bar).
// - A mug left about is his to clear: he goes to it, takes it, washes it in the tub on the back counter, dries it and
//   stands it back with the rest. Asked for ale with none clean, he says so and washes one first; with none to wash
//   (every one in a hero's hand) he says so and serves as soon as one comes back.
// - Between times he works: wipes the bar in passes along its length, checks the cask, tidies the bottles, sweeps the
//   floor before the bar, wipes the tables, stokes the fire. A hero coming to the bar has him leave it (putting his
//   broom or poker back) and come to the tap.
// - In co-op the host's game runs him and the ledger (`tv`: the ledger as it changes and his body ten times a second),
//   and a guest's asks go to it (`tv?`: ale, a mug taken up, a mug set down): two heroes can't take one mug.
// Everything that comes and goes is drawn at no size when it isn't there, never hidden: the room's warm-up draws it.
import { AT_COUNTER_WITHIN } from '../data/talkShots';
import {
  Color, DoubleSide, floats, Geometry, LitMaterial, Material, mergeGeometries, Mesh, Node, Quat, Vec2, Vec3,
} from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { G } from '../state';
import { createKit } from '../core/materials';
import { sfx } from '../core/audio';
import { anchorLabel, floatText, promptArt } from '../ui/floaters';
import { ORDER, type Label } from '../ui/overlay/layer';
import { particles, col } from '../fx/particles';
import { GRIPS, keeperSteps, KEEPER_STANCE_HALF, KEEPER_STEADY, type FootSpot, type HandGoal, type Keeper, type KeeperPose, restingAt } from '../entities/models/keeper';
import { FOOT_BALL, FOOT_LAGS } from '../entities/models/ik';
import { buildMug, setMugBrew, setMugFill, MUG } from '../entities/models/flask';
import { fistAxisLocal } from '../entities/models/hands';
import {
  ALE_BEATS, BACK, BACK_FOOT, BAR, BAR_STOOL_HIGH, BOTTLE_SHELVES, CHIMNEY, KEG_RACK, BAR_STOOL_X, BAR_STOOLS, BROOM_AT, COME_TO_BAR, PLACES, POKER_AT, SET_DOWN_WITHIN, SHELF_SLOTS,
  STEER, SWEEP, TABLES, TASK, TUB, TURN_ON_SPOT, WALK, WASH, type Spot, type BrewId, BREW_IDS, } from '../data/tavern';
import { besideTable, downBetween, HANGS, heldIn, KEEPER_EDGE, liftingOff, offTop, OVER, downOnto, overEdge, RAG_READY, roundBelly, swingHeld, WIDE, type Top } from './keeperEdge';
import { KEG, reachedOnBar, slideTime, slidShare, standsOnBar, wayOnBar, type BarWay } from './mugOnBar';
import { sidleSpots } from './keeperSidle';
import { onOneSpot, ownCircles } from './seatKit';
import { occupiedSeat } from './wordwatchSeats';
import { TableService, type TableOrder, type CupState, type CupAction } from './tableService';
import { MugLedger, type Mug, type MugPlace } from '../game/mugs';
import { isGuest, isHost } from '../net/role';
import { tavernLink } from '../net/tavernLink';
import { onMessages } from '../net/messages';
import { cursorRay, input, overPanels, spendPress, wasPressed } from '../core/input';
import { outline } from '../ui/overlay/outline';
import { claimPointWhen, objectNearAt, objectPointed, takeClickWhen, takeKeyWhen } from '../game/keyTakers';
import { drinkChoice, type DrinkPick } from '../game/drinkChoice';
import { dialogOpen } from '../ui/dialogs';
import { tunable } from '../core/tuning';
import { box, drum, piece, type Build } from './rooms';
import { standing } from './solids';
import { buildBroom } from './tavernBroom';
import { choreTraces } from './tavernChores';
import type { ShelfBottle } from './tavernDressing';
import { TavernNav, type NavBox, type Point } from './tavernNav';
import { barSpills } from './tavernSpills';
import { edgeNear, edgesOf, keepOffTop, nearestTop, pastEdge, TABLE_TOPS, TOP_THINGS, type Edge, type TableTop } from './tavernTables';
import { ToolLeaning } from './toolLeaning';
import { HOUSES } from '../data/houses';
import { TAVERN_LOFT } from '../data/houses/tavern';
import { addressing } from '../audio/speech';
import { offDuty } from '../chess/villagers';
import { KeeperTold, type KeeperFrame } from './keeperTold';
import { storeyApart } from './ground';
import { hostAsleep } from '../game/hostHours';
import { stepVelocity } from '../entities/movement';
import type { Player } from '../entities/player';
import { clamp, damp, lerp, smooth } from '../util';

/** how he walks his ways (`lab tavern --canary` plants each fault: ways planned straight through the furniture (the planned-way check's), a stop and a
 *  turn at each bend), which its checks must catch */
export const KEEPER_WAYS = { planned: true, stopToTurn: false };

/** the keeper talked to: he looks into the talk's camera (main.ts sets it as the talk opens and closes) */
export const keeperTalk = {
  talking: false,
  supper: false,
  /** called to the tap (his welcome's film, a harness's): a talk alone finds him where he is */
  toBar: false,
};

/** (switches for `lab tavern --canary`: his wipe reaching past the table's top, his broom's head swept 6 cm low) */
export const KEEPER_WIPES = { offTop: false, broomDip: false, ragLetGo: false };
// (The switches below are `lab tavern --canary`'s: each puts back a way he had before Kenneth's notes on him, which
// its check must catch. Each holds one kind of his work.)
/** his broom: `sweepTogether`, swept with both fists together before his belly; `carrySweeping`, carried in the
 *  sweep's hold on his way to it; `lowerFloats`, his lower hand sent a fixed way down its handle, past his reach (with
 *  keeper.ts's `KEEPER_FIST_SEAT.back`, his fist seated by its back); `uprightAtOnce`, stood upright under his hand the
 *  moment he leaves off sweeping, wherever his hand still is; `acrossKnees`, its foot then brought to his side straight
 *  across his bent knees */
export const KEEPER_BROOM = { sweepTogether: false, carrySweeping: false, lowerFloats: false, uprightAtOnce: false, acrossKnees: false };
/** his rag: `padEarly`, shown flat on a top before his hand laid it there; `attendBunched`, held bunched in his hand
 *  as he waits at the bar; `leftBehind`, left where it was as he's called to a game of chess */
export const KEEPER_RAG = { padEarly: false, attendBunched: false, leftBehind: false };
/** his free hand: `caskSteady`, held on the cask's hoop as he wipes it; `leftOnBar`, pressed on the bar as he wipes it
 *  standing; `bottlesBothHands`, the bottles tidied with both hands, crossed before his face */
export const KEEPER_FREE_HAND = { caskSteady: false, leftOnBar: false, bottlesBothHands: false };
/** a dirty mug taken up from a table: `intoTable`, from the table's middle as he stood in its top; `pickBentOver`, bent
 *  right over the long table's bench from beyond it; `benchMiddles`, a bench kept off by the one circle round its middle
 *  as he stands to take it up; `braceFist`, his hand braced on the table a fist beside the one reaching for it */
export const KEEPER_PICKUP = { intoTable: false, pickBentOver: false, benchMiddles: false, braceFist: false };

/** how high over the water's top he holds the mug he washes (m): held at it, the little finger of a hand let hang from
 *  a straight wrist went through the tub's floor, 3 cm into the counter */
const WASH_HIGH = 0.035;
/** the wash tub: `darkWater`, its water dark, a disc read as the tub's lid */
export const KEEPER_WASH = { darkWater: false };
/** the bar's call: `servedCalls`, a hero already served at the bar calling him back to it */
// (`talkUnheard`: a talk opened with him not calling him, his work gone on with; `unservedBreaks`: an ask he can't
// serve yet, every mug out, breaking off his work; `askedAfterWork`, an ask kept waiting till his work is done)
export const KEEPER_CALLS = { servedCalls: false, talkUnheard: false, unservedBreaks: false, askedAfterWork: false };
/** the bar wiped: `paper`, the cloth under his hand a pale flat sheet of its own; `fist`, his hand a fist on it;
 *  `small`, his circles a hand's width; `edge`, his hand on its edge, not laid flat; `blink`, the towel hidden two
 *  frames in every second of a wipe; `underCask`, his hand wiped straight along the bar through the cask lying on it, not round it; `nonstop`, his
 *  wipe at the counter going on without a rest */
export const KEEPER_BAR_WIPE = { paper: false, fist: false, small: false, edge: false, blink: false, underCask: false, nonstop: false };
/** his turns: `settleFirst`, his feet settled under him before he turns at a walk's end (he stood a second or two
 *  first); `arcBack`, his way turned back behind him walked round in an arc; `shortTurn`, a half turn on the spot always
 *  the shorter way round; `leadsPlanted`, a planted foot's place turned as far ahead of it as a stepping one's */
export const KEEPER_TURNS = { settleFirst: false, arcBack: false, shortTurn: false, pause: false, leadsPlanted: false };
/** his ways: `shelfAtKegs`, the plates' shelf looked at from beside the kegs; `sweepByStools`, his sweep along the
 *  stools; `cutCorners`, a point of his way passed before the next is in sight; `oneWay`, every walk the shortest way,
 *  the floor swept down and back past the small table's stool and walked straight home after */
export const KEEPER_ROUTES = { shelfAtKegs: false, sweepByStools: false, cutCorners: false, oneWay: false };
/** a turn on the spot this near a half turn (rad) goes the way round that keeps his front off the seats round him,
 *  read `TURN_FRONT` (m) ahead of his middle at `TURN_READS` of the way through it: the shorter way, a half turn
 *  taking him off from the long table's east side swung his right knee 2.9 cm into the bench behind him (`lab tavern
 *  --parts touch,pickups`, his facing as the touch part left it; 0.9 cm in an earlier round) */
const HALF_TURN = 2.6, TURN_FRONT = 0.35, TURN_READS = [0.25, 0.5, 0.75] as const;
/** a half turn by a seat: how far out from his middle his knees swing as his feet step round (m), the room they're
 *  given off the seat, and the most he shuffles away from it as he turns (m). Either way round, his knees sweep the
 *  same circle: stood his 28.5 cm off the long table's bench (`BENCH_STAND`, as near as his braced hand lets him), the
 *  roomier way still took his left knee 0.3 cm into it, so he eases his middle off it as he goes round */
const KNEE_SWING = 0.31, KNEE_ROOM = 0.02, SHUFFLE_MOST = 0.06;
/** how far he moves off what he turns by (room m), and whether at the turn's start */
interface Shuffle { x: number; z: number; early?: boolean }
/** how far off the back counter he turns round (m: at 45 cm the hand at his other side hung in the bar), and the share
 *  of a turn he has eased back that far by */
const COUNTER_TURN = 0.43, COUNTER_EASED = 0.35;
/** His watch on his own walks (round 5, "Got stuck while walking back"): a walk with no progress for `replanAfter` s
 *  is planned again round the heroes about, up to `replans` times, then given up for `resetAfter` s of no progress in
 *  all, when he's put back at his stand behind the bar, what he held put right (`resets` counts them, `lastReset` the
 *  last's cause). `wall`: the canary's wall dropped across the way in behind the bar's end. */
/** His own footwork on the spot (Kenneth's round 5, as a man moves): at a walk's end his feet settled under him, the
 *  trailing one stepped up beside the other, before he turns (`settle`: the most it waits on a foot, s; `near`: how
 *  near its place a foot is set down, m); set off only once he's turned (`setOff`); a way shorter than `shortest` (m)
 *  isn't walked, his body eased to its end at `edge` (m/s) as his feet settle; a turn smaller than `small` (rad) is
 *  his hips' alone, eased round; `sidle`, along his work sideways his leading foot goes first (keeperSidle.ts). `on`
 *  off: his hips turned over his feet as the gait left them. */
export const KEEPER_STEPS = { on: true, sidle: true, setOff: true, shortest: 0.35, edge: 0.5, settle: 0.7, small: 0.25, near: 0.07 };
/** His turn on the spot (Kenneth's round 6: "he turns in two steps, and it looks bad", "un natural... sluggish"): one
 *  pivot, its pace gathering and easing off, over `base` + `per` s a radian (a quarter turn in 0.41 s, a half in
 *  0.64), his head turned ahead to where he'll face by `lead` of the turn left, his feet stepped round under him by his
 *  legs as his hips go. `on` 0: the turn main had before round 5, eased round at `TURN_ON_SPOT`, slowed while a foot
 *  lags (`lab tavern --tune keeperPivot.on=0`, for its pictures side by side). */
// (`feetAhead`: how far ahead of his hips his feet's places are turned through a pivot (rad), so his legs step round
// before his hips leave them behind; under the legs' own turn of a planted foot, 0.5)
export const KEEPER_PIVOT = tunable('keeperPivot', { on: 1, base: 0.17, per: 0.15, lead: 0.6, feetAhead: 0.45 });
export const KEEPER_STUCK = { replanAfter: 2, replans: 3, resetAfter: 10, resets: 0, lastReset: '', wall: false, asTheCrowFlies: false, leansInHand: false };
/** (switches for `lab tavern --canary`: a mug never taken by standing close, nor by a click, nor lost at the door; E the
 *  drink's behind an open window) */
export const KEEPER_TAKE = { near: true, click: true, door: true, toCounter: false, bothE: false, sitLate: false, behindDialog: false };
/** a mug put down by a hero (round 5): how far past a top's edge his middle may be for it (m), how far in from the
 *  edge it's set (m), the shifts along the edge tried for a clear spot (m), how far from another mug or a candle it
 *  stands, and how long it takes from his hand to its place (s) */
const PUT_DOWN = { reach: 1.0, inset: 0.1, shifts: [0, 0.12, -0.12, 0.24, -0.24, 0.36, -0.36, 0.48, -0.48], apart: 0.12, takes: 0.3 };
/** how far along the broom from his upper hand its bristles' lowest tips reach (m: its head's foot and its splayed
 *  tufts, read by `lab tavern`), and how far into the floor they press as they sweep (m: the bristles bending) */
const BROOM_REACH = 1.41, BROOM_TOUCH = 0.002;
/** and how far they reach as it leans in its corner (m: tipped, its head's one side is lower than its middle; at the
 *  reach it's swept by, its straw stood 3 cm in the floor there) */
const BROOM_LEANS = BROOM_REACH + 0.03;
/** the broom carried upright at his side: his fist's place in his chest's frame (x to his left, y up, z ahead, m),
 *  the way its head hangs from it, and how far down the handle from its top he holds it (m: near its middle, its head
 *  just off the floor by his foot) */
// (his fist high enough that the broom hangs straight: tipped out from a lower fist, its handle's top tipped in at his
// head, `lab tavern`)
// (out past his thigh, its foot tipped a little further out: straight down by his side, his stride's thigh met it)
// (a little further out and less ahead: walked round a table with it, his left thigh met it, 6 cm, Kenneth's round 9; at
// 0.42 out, the broom crossed that thigh as he took it from his side into his sweeping hands)
export const BROOM_CARRY = tunable('keeperBroom', { at: [0.39, -0.28, 0.13], dir: [0.2, -1, 0.04], along: 0.62 });
/** how far out his right elbow hangs as he works the cask's tap (`HandGoal.elbowOut`), and his left with the `mug` under
 *  it: lifted to his shoulder's height it wrung his forearm, and hung straight down his forearm went 4 cm through his
 *  belly on its way there */
/** the tap's lever (m: its shape from its foot up, radius and height), and where up it his fist closes: a peg 7 cm tall
 *  was lost under his hand, which looked to be held over nothing */
const REACH_TAP = 'reach tap', REACHES_FROM = 0.5;
const TAP_LEVER = {
  /** how far short of it his open hand waits as he walks up (m), and the share of his reach over which it goes on to it
   *  from there: sent the last of it at once as he stopped, his hand's speed snapped 4.6 cm in a frame */
  short: 0.07, on: 0.4,
  /** and how far ahead of him the lever is by then (m): reached for at his side as he turned to it, his forearm went 3 cm
   *  into his belly */
  ahead: 0.42,
  shape: [[0.0005, 0], [0.007, 0], [0.007, 0.018], [0.0095, 0.03], [0.0105, 0.07], [0.0095, 0.105], [0.007, 0.114], [0.0125, 0.122],
    [0.0145, 0.132], [0.0115, 0.143], [0.0005, 0.147]] as const,
  held: 0.066, r: GRIPS.poker,
};
/** how he leans over a table he wipes: his free palm on it (m ahead of him and to his left, its fingers turned out by
 *  `turned`), his trunk's bend and his knees', and the hand he wipes with: how far ahead of him its circles go round
 *  (`wipes`) and to his left (`rag`). His free palm goes no nearer his middle: 30 cm to his left, it lay 3 cm in the
 *  tankard at the table's far end, and 1 cm before he leaned further over (`lab keeperday --parts tasks`) */
const TABLE_LEAN = tunable('keeperTable', { ahead: 0.56, aside: 0.37, turned: 0.35, bend: 0.95, crouch: 0.16, rag: -0.1, wipes: 0.35 });
const TAP_ELBOW = tunable('keeperTap', { out: 0.5, mug: 0.5 });
/** the poker in his right hand: carried (`at` and `dir` in his chest's frame, x to his left; `out` and `hung` how much
 *  further out and how much further ahead as it hangs steep by the chimney), and stoking with it: where his fist is (m
 *  ahead of him, up, to his left), how far he bends and his knees give */
const POKER_HOLD = tunable('keeperPoker', {
  at: [-0.3, -0.14, 0.22], dir: [-0.6, 0.78], out: 0.04, hung: 0, stoke: [0.41, 1.12, -0.2], bend: 0.45, crouch: 0.2, coals: 0.28,
});
/** the broom as he sweeps with it: his top hand's place (m ahead of him, up, to his left), how far it's drawn across
 *  against the stroke, where the head sweeps from (ahead, to his left: below 0 his right) and how far across it swings
 *  either way, how far down the handle his lower hand is from his top one, how far down from its end his top hand
 *  holds it (m), how far out his left elbow hangs (`HandGoal.elbowOut`), and how far he bends to it and how much his
 *  knees give (keeper.ts `KeeperPose`) */
// (crouched lower, his right shoulder near enough the handle for his lower hand round it: at 0.12 it hung 3 to 4 cm
// short, Kenneth's round 9)
// (his top hand a little further out, the handle's end clear of his chest as he draws it across: at 0.3 it went 2.6 cm
// into it; his lower hand further down, his arm short of where it was sent: sent 42 cm down, it held 28, `lab tavern`)
export const SWEEP_HOLD = tunable('keeperSweep', { top: [0.36, 1.17, 0.2], draw: 0.05, head: [1.04, -0.37], across: 0.14, apart: 0.5, grip: -0.1, elbow: 0.2, bend: 0.63, crouch: 0.2 });
/** a walk with his broom this long or longer (m, straight there) is sent round one side of what stands between, or the other, in
 *  turn round `sides` (`TavernNav.path`'s side: 1 the right of his way there, -1 its left): planned the shortest
 *  way every time, he walked the same line past the same stools every time (from play: "vary his route, sometimes
 *  clockwise and sometimes counter-clockwise"). It changes a way only where something stands between: his walk back
 *  from sweeping has nothing, and asked round either side it was the same line; it goes by set points round the
 *  small table instead (`ROUND_TABLE`), one side and the other in turn (`sweepsDone`) */
const WAY_ROUND = { from: 2.5, sides: [1, -1, -1, 1, -1, 1, 1, -1] as const };
/** his walk back to the broom's corner after sweeping, round the small table and its stools on the outside, one side
 *  and the other in turn (`sweepsDone`): set points the walk passes (room m). East: down between the table's stool and
 *  the bar stools, his broom (carried at his left) towards the bar's, 33 cm off their feet. West: round the table's
 *  far side on a circle 1.97 m round its middle, the broom towards the table, its head 30 cm outside the stools'
 *  feet between the points (carried 0.65 m out at most), the party table's stools on his other side. Both come in to
 *  the bar's end along 1.95, the broom 30 cm and more off the end bar stool's feet (along 1.5 it came 18 cm). Planned the
 *  shortest way, his last stroke back went down between the table's stool and the bar stools, 20 to 30 cm from its
 *  middle, and his broom's head went 26 to 29 cm into it, his left ankle 11 to 20 (from play: "he stumbles on the chair
 *  walking back with the broom"; "go round the table"; `lab tavern --parts broomback`) */
/** the strokes of `SWEEP` he sweeps (its points: up by the bar stools to its north end) */
const SWEPT_UP = 3;
const ROUND_TABLE = {
  east: [[1.72, 1.95], [3.4, 1.95]],
  west: [[0.3, -2.21], [-1.11, -1.63], [-1.67, -0.2], [-1.09, 1.19], [0.3, 1.95], [3.4, 1.95]],
} as const satisfies Record<string, readonly (readonly [number, number])[]>;
/** collecting a mug from a table, the least his right hand's brace on its edge lies to his right (m) */
const BRACE_ASIDE = 0.18;
/** how far out to his right he plants his hand on a table to lean on it (m, from his middle) */
const BRACE_OUT = 0.36;
/** how far over a table's top his planted palm's middle is (m: on the bare wood, no towel under it) */
const BRACE_PALM = 0.002;
/** the least room between his planted hand and the mug he reaches for (m) */
const BRACE_FROM_MUG = 0.45;
/** leaning on a hand, how far he bends by how far from his middle it's planted (m, as `PICK_BEND`: his trunk turns
 *  0.6 of his bend and lean together, so 1.5 with his lean's most is some 70 degrees, as a man leans across a bench;
 *  at 0.85 his planted hand hung 6 to 8 cm over the table at the long table's sides) */
const BRACE_BEND = { from: 0.4, to: 0.9, least: 0.65, most: 1.5 };
/** Over a bench the feet must stay well back. Transfer weight onto the planted palm before lifting
 *  the mug, then rock back over the feet before walking away. Distances in metres, time in seconds. */
const BENCH_REACH = { easy: 0.7, shift: 0.34, duration: 2 };
/** his lower hand on the broom's handle: the least it's down from his top hand (m), and the most its grip is from his
 *  right shoulder (m: his arm a little bent; at 0.62 his fist, slantwise on the handle, fell 2 cm short of it), and how
 *  fast its place along the handle follows (per s). Sent `SWEEP_HOLD.apart` down the handle wherever that was, the handle crossing to his
 *  left below his reach, his arm hung straight at his side and his fist 25 to 30 cm off the handle (from play: "his
 *  lower hand floats in the air") */
const LOWER_GRIP = tunable('keeperLowerGrip', { least: 0.34, reach: 0.58, ease: 6 });
/** how far along its handle the canary's broom slides on in its corner (m: `KEEPER_TOOLS.hovers`, the old sweep's hold) */
const HOVERS_AT = 0.06;
/** how far over the floor a carried broom's lowest point is kept (m) */
const BROOM_CLEAR = 0.04;
/** how near its carrying place his fist is (m, across the floor) for the broom to hang straight from it, and how far off
 *  for its foot to be kept wholly at its own place there */
const BROOM_HUNG = { near: 0.12, far: 0.24 };
/** the fastest the carried broom's foot is brought in to his side (m/s, about him) */
const BROOM_BROUGHT = 3.5;
/** how far from his middle that foot is kept on its way (m): at his `side`, before his knees (`front`), and the turn from
 *  his side it's wholly the one `by` and the other `from` (rad). Brought straight across, its head went through his
 *  apron's skirt, his knees still bent under it (a reviewer of #1689) */
const BROOM_ROUND = { side: 0.395, front: 0.555, from: 0.2, by: 0.9 };
/** how fast his fist slides along the broom's handle (m/s), and over how long it comes to that, from a quarter of it (s:
 *  at its fastest at once, more of the broom hung under his fist than there was room for, and it tipped 16 degrees over
 *  in a frame) */
const BROOM_SLIDE = 2.5, BROOM_SLIDES_UP = 0.15;
/** how long he takes the broom from his carry into his sweeping hands before his first stroke (s) */
const BROOM_READIED = tunable('keeperReady', { dur: 1.2, out: 1 });
/** a lab's hop's wait at its end (s) */
const HOP_WAIT = 1;
/** how far down its handle he takes the leaning broom (m: higher than he carries it, then let slide; reached for lower
 *  on it, his forearm crossed his belly) */
const BROOM_TAKEN_AT = 0.5;
/** how high a broom just taken up is lifted as he swings it to his side (m), and for how long (s) */
const BROOM_LIFT = 0.3, BROOM_LIFT_FOR = 0.6;
/** how far over a top the flat rag lies under his palm (m) */
const PAD_ON = 0.003;
/** a top he wipes: its height, and its edge (a disc's radius, or a box's half sizes), in the room */
/** the bar's top as he wipes it */
const BAR_TOP: Top = { x: BAR.x, z: (BAR.from + BAR.to) / 2, y: BAR.top, hx: BAR.half, hz: (BAR.to - BAR.from) / 2 };
/** a table's top as he wipes it */
const tableTop = (name: keyof typeof TABLES): Top => ({ ...TABLES[name], y: TABLES[name].top });
/** how far inside a top's edge the rag's middle is kept (m: to its corners, so all of it lies on the top however it's
 *  turned) */
const PAD_INSIDE = 0.19;
/** the back counter's top behind him, as a top his rag may hang over */
const BACK_TOP: Top = { x: (BACK.front + BACK.wall) / 2, z: (BACK.from + BACK.to) / 2, y: BACK.top, hx: (BACK.wall - BACK.front) / 2, hz: (BACK.to - BACK.from) / 2 };
/** every top his rag may hang over: the bar, the back counter and the tables */
const TABLES_WIPED: readonly Top[] = (Object.keys(TABLES) as (keyof typeof TABLES)[]).map(tableTop);
/** what stands either side of the aisle behind the bar */
const AISLE_TOPS: readonly Top[] = [BAR_TOP, BACK_TOP];
const TOPS_UNDER: readonly Top[] = [BAR_TOP, BACK_TOP, ...TABLES_WIPED];
/** how far past a top's edge his rag's bunch reaches from his fist (m), and how far over his fist a top is still one
 *  it's gathered up from (m) */
const RAG_REACH = 0.06, RAG_OVER = 0.03;
/** a mug carried off a top: how far past its edge his fist is before it may come down (m), over how much of the way
 *  there it does, and how high over the top the mug's foot is kept till then */
const MUG_OFF = { clear: 0.14, over: 0.07, high: 0.02 };
/** the highest top under `at` (room) and below it, its height (-Infinity where none is) */
function topUnder(at: Vec3): number {
  let most = -Infinity;
  for (const top of TOPS_UNDER) {
    // (and one up to a little over it: tucked at his hip level with the back counter's top, 5 cm over its edge, the
    // bunch hung its whole length into it, `lab tavern`)
    if (top.y >= at.y + RAG_OVER || top.y <= most) continue;
    if (offTop(at, top) < RAG_REACH) most = top.y;
  }
  return most;
}
/** `at` (room) brought within `top`, the rag's half width inside its edge */
function onTop(at: Vec3, top: Top): Vec3 {
  const out = at.clone();
  if (top.r !== undefined) {
    const dx = out.x - top.x, dz = out.z - top.z, d = Math.hypot(dx, dz), most = top.r - PAD_INSIDE;
    if (d > most) {
      out.x = top.x + (dx / d) * most;
      out.z = top.z + (dz / d) * most;
    }
  } else {
    out.x = clamp(out.x, top.x - top.hx! + PAD_INSIDE, top.x + top.hx! - PAD_INSIDE);
    out.z = clamp(out.z, top.z - top.hz! + PAD_INSIDE, top.z + top.hz! - PAD_INSIDE);
  }
  return out;
}
/** the way down a broom's handle from its upper hand at `grip` (world) so a point `reach` along it meets the floor,
 *  towards `toward` across the floor */
function broomDown(grip: Vec3, toward: Vec3, reach: number): Vec3 {
  const drop = Math.min(grip.y, reach * 0.999), out = Math.sqrt(reach * reach - drop * drop);
  const way = new Vec3(toward.x - grip.x, 0, toward.z - grip.z).normalize();
  return way.multiplyScalar(out).add(new Vec3(0, -drop, 0)).normalize();
}
/** how far under his palm the flat rag lies (m: the palm's place is 2.6 cm over the top, the cloth 4 mm on it) */
const PAD_UNDER = 0.022;
/** his rag laid on a top: how high over it his hand brings it from (m), how long his hand takes to come down (s), and
 *  how near the top his palm must be for the cloth to spread under it, and to stay spread (m) */
// (`edgeKeep` once laid: his open hand's grip reaches past a fist's, and at a wide stroke's far end it was 3 cm past the
// bar's edge, the towel let go two frames in three and the bunch came back in his hand, `lab tavern --looks --moments barWipe`)
// (`held`: once laid, how far over or under the rag's height his hand may be and it stays down, its edge aside)
// (at 0.1, his hand lifting off a table left the towel lying spread 9 cm under it, `lab tavern`)
// (`lay`: at 0.045, his hand coming down as slowly as it does called back to the bar, the cloth lay spread 6 cm under it,
// and at 0.038, his hand flat sooner on its way down, 6.6)
// (`lifts`: his wipe over, how far over the rag his palm was the frame before it's bunched in his hand: it comes up 2 to
// 3 cm a frame, and by 3 cm the rag lay spread with his hand 8 cm over it)
// (`opens`: the share of its way down from which his hand is open: at 0.15 his fingertips, still unrolling from his
// fist, went 2.4 cm into the bar called to it; `from`: how much further over the top its way down begins)
// (`overTable`: the same as he wipes a table, where he comes down unhurried: opened at once there, his cloth hung from a
// flat hand holding nothing; at the bar, opened at 0.2, his fingertips went 2.1 cm into it)
const RAG_LAY = tunable('ragLay', { high: 0.14, takes: 0.4, lay: 0.026, keep: 0.05, across: 0.18, edge: 0.03, edgeKeep: 0.08, held: 0.055, lifts: 0.016, opens: 0.02, overTable: 0.35, from: 0.05 });
/** how far his rag's bunch hangs below his fist (m), and the least share of it kept gathered up over a top */
// (gathered nearly flat into his fist: at 0.15, held a centimetre over the back counter's edge, 91% of it hung into it)
const RAG_HANG = 0.16, RAG_GATHERED = 0.03;
/** his rag spread on a top: a cloth twice a hand across, its edges round his fingers from any view, rumpled, one
 *  corner turned over (seeded) */
function padGeometry(): Geometry {
  const geo = shapes.plane(0.3, 0.22, 12, 9).rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const rumple = 0.003 * Math.sin(x * 61 + z * 23) + 0.002 * Math.sin(z * 83 - x * 17);
    const fold = x + z > 0.19 ? (x + z - 0.19) * 0.25 : 0;
    pos.setY(i, Math.max(0, rumple + 0.002) + fold);
  }
  geo.computeVertexNormals();
  return geo;
}
/** his towel bunched under his palm as he wipes: the striped towel of his shoulder folded over once, its folds heaped
 *  up round where his hand presses, a rolled edge on one side, thick enough to read as cloth (a pale flat sheet of its
 *  own read as paper, "a sheet of paper, not as the red-striped towel", Kenneth's clip of round 7) */
function towelPadGeometry(): Geometry {
  const geo = shapes.plane(0.26, 0.17, 20, 14).rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), r = Math.hypot(x / 0.13, z / 0.085);
    // (heaped under the palm and falling away to its edges, in ridges across it as a pushed towel gathers)
    const heap = 0.012 * Math.max(0, 1 - r * r);
    const ridges = 0.006 * Math.max(0, Math.sin(x * 48 + 0.6 * Math.sin(z * 31))) * (1 - 0.5 * r);
    const rolled = z > 0.06 ? 0.012 * Math.sin(Math.min(1, (z - 0.06) / 0.025) * Math.PI * 0.5) : 0;
    const rumple = 0.002 * Math.sin(x * 71 + z * 29) + 0.0015 * Math.sin(z * 97 - x * 13);
    pos.setY(i, Math.max(0.001, 0.004 + heap + ridges + rolled + rumple) * Math.min(1, 1.6 - r * 0.6));
  }
  geo.computeVertexNormals();
  return geo;
}
/** how near his apron's tie his right hand comes for the rag to go in or out (m): at 0.25 it was from the one to the other
 *  in a frame, 20 to 26 cm, his hand on its way still */
const RAG_NEAR = 0.11;
/** his hand brought down to his hip from up at a shelf: from this far over it, all of it by `over` more (m), sent wide
 *  of him to his right and ahead (m), and how long it may take (s; `early` the canary's) */
const RAG_DOWN = { from: 0.2, over: 0.2, aside: 0.2, ahead: 0.12, most: 1.4, early: 0.35 };
/** a hand coming down from a counter: the share of his turn's pace he turns at meanwhile, how fast that comes and goes
 *  (1/s), and how lately he was posed for it to count (s) */
const HAND_DOWN = { pace: 0.6, ease: 14, seen: 0.1 };
/** the wash tub's shape, its radius's shares: its outside at its rim and its foot, its inside at its rim and its foot,
 *  and its height (m) */
const TUB_SHAPE = { rim: 1, foot: 0.85, inRim: 0.9, inFoot: 0.78, high: TUB.high };
/** the share of the tub's radius its inside has at the water's level (`TUB.water` up its side) */
const TUB_INSIDE_AT_WATER = TUB_SHAPE.inFoot + (TUB_SHAPE.inRim - TUB_SHAPE.inFoot) * (TUB.water / TUB_SHAPE.high);

/** The wash tub of radius `r`, open (its foot at 0): its outside, its inside (facing in) and the ring of its rim. */
function tubGeometry(r: number): Geometry[] {
  const { rim, foot, inRim, inFoot, high } = TUB_SHAPE;
  const outside = shapes.cylinder(r * rim, r * foot, high, 18, 1, true).translate(0, high / 2, 0);
  const inside = facingIn(shapes.cylinder(r * inRim, r * inFoot, high, 18, 1, true).translate(0, high / 2, 0));
  const top = shapes.ring(r * inRim, r * rim, 18).rotateX(-Math.PI / 2).translate(0, high, 0);
  const floor = shapes.circle(r * inFoot, 18).rotateX(-Math.PI / 2).translate(0, 0.005, 0);
  return [outside, inside, top, floor];
}

/** `geo` turned inside out: its faces wound the other way and its normals reversed, so it's seen from within. */
function facingIn(geo: Geometry): Geometry {
  const index = geo.index!;
  for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i + 1);
    index.setX(i + 1, index.getX(i + 2));
    index.setX(i + 2, a);
  }
  const normal = geo.attributes.normal;
  for (let i = 0; i < normal.count; i++) normal.setXYZ(i, -normal.getX(i), -normal.getY(i), -normal.getZ(i));
  return geo;
}

/** the share of its soapy tint the tub's water gives of itself: a little, so it reads as water in the bar's dim light
 *  and not as a hole (the room's lamps are warm and low, and the counter's top shades it) */
const WATER_GLOW = 0.22;
/** the tub's water's colours: under the tub's wall, its open middle, and the sheen of the lamps laid across it */
const WATER_SHADE = new Color(0x56675f), WATER_OPEN = new Color(0x9fb3ab), WATER_SHEEN = new Color(0xdde8e2);

/** The tub's water, a disc of radius `r` (its middle at 0) in rings, coloured by them: darker toward its rim where
 *  the tub's wall shades it, paler in the open, and a soft sheen off-middle where a lamp catches it. */
function waterGeometry(r: number): Geometry {
  const geo = shapes.ring(r * 0.02, r, 28, 6).rotateX(-Math.PI / 2);
  const pos = geo.attributes.position, colours: number[] = [], colour = new Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) / r, z = pos.getZ(i) / r;
    const out = Math.hypot(x, z);
    colour.copy(WATER_OPEN).lerp(WATER_SHADE, Math.max(0, (out - 0.55) / 0.45) ** 1.5);
    const sheen = Math.exp(-(((x + 0.3) ** 2) + ((z - 0.15) ** 2)) / 0.08);
    colour.lerp(WATER_SHEEN, sheen * 0.8);
    colours.push(colour.r, colour.g, colour.b);
  }
  geo.setAttribute('color', floats(colours, 3));
  return geo;
}

/** the suds on the tub's water: a ring of small heaps round its rim and a few clumps on it (its middle at 0, its
 *  radius `r`, seeded) */
function sudsGeometry(r: number): Geometry {
  const parts: Geometry[] = [];
  let seed = 11;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const heap = (x: number, z: number, size: number) => parts.push(shapes.sphere(size, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.55, 1).translate(x, 0, z));
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2 + random() * 0.2;
    heap(Math.cos(a) * r * (0.84 + random() * 0.1), Math.sin(a) * r * (0.84 + random() * 0.1), 0.014 + random() * 0.012);
  }
  for (let i = 0; i < 9; i++) {
    const a = random() * Math.PI * 2, at = r * Math.sqrt(random()) * 0.6;
    heap(Math.cos(a) * at, Math.sin(a) * at, 0.01 + random() * 0.016);
  }
  return mergeGeometries(parts);
}
/** how long the mug glides on across the bar after his hand lets it go (s, to a hero near him: mugOnBar.ts) */
const GLIDE = 0.3;
/** how far in from the bar's front edge a mug stands, slid to a hero or set down by one (m) */
const REST_IN = 0.09;
/** how far his middle keeps from the bar's and the back counter's faces and a table's edge (m: his hips and belly
 *  clear of them as he leans over; from play, "when he leans in to grab the cup, he goes through the table") */
const BODY_CLEAR = 0.3;
/** how far in from his edge of the bar he draws a far mug before taking it up (m), and the draw's parts (shares of
 *  its step): his hand come behind the mug by the first, the mug drawn in by the second */
// (drawn to a forearm's length from his edge of the bar: drawn nearer, taken round its body, his forearm met his belly)
const DRAWN_IN = 0.22, DRAW_IN = [0.4, 0.95] as const;
/** how near his way's end he stops turning to his way as he walks (m) */
const HOLD_HEADING = 0.18;
/** how far along the bar from a mug he stands to take it in his left hand (m: facing west across the bar his left is
 *  towards +z, the room's front), and the furthest along the bar towards its back he can stand behind it (m, z: the
 *  floor's plan ends past it, and the kegs lie on their rack: at 0.9 from the bar's end his free hand hung 9 cm into
 *  the nearer keg's end as he drew a mug in, Kenneth's round 8, `lab tavern`) */
const MUG_ASIDE = 0.14, BEHIND_BAR_FROM = BAR.from + 1.15;
/** how much higher a flat hand is brought in over a table's edge than one that closes round a thing (m) */
const FLAT_OVER = 0.025;
/** how high over a mug his hand comes as it reaches for it, before it comes down round it (m) */
const REACH_OVER = 0.14;
/** how far his hips may turn past a planted foot before he slows his turn for it (rad) */
const FEET_LAG_MOST = 0.45;
const _hipsAhead = new Vec3(), _hipsQ = new Quat(), _roomQ = new Quat(), _chestQ = new Quat();
/** each planted foot out to its own side of his hips (m: the stance's 11): at `free` or more a pivot goes at its pace,
 *  at `held` or less at `PIVOT_HELD` of it; and his feet squared before a pivot nearer together than `square`,
 *  or one ahead of the other by more than `stride` (its leg swung across the other's as he turned), and level again once
 *  neither's ahead by more than `level` (m) */
// (never held to a near stop: at 0.05 of its pace his hips hardly moved, so his legs never stepped round under them,
// and a pivot of 1.66 rad took 3.18 s, "sluggish", Kenneth's round 6, `lab tavern --looks --moments turn`)
const PIVOT_FEET = { free: 0.08, held: 0.04, square: 0.14, stride: 0.14, level: 0.08 }, PIVOT_HELD = 0.6;
/** a settle with both feet continuously planted and comfortably apart this long (s) is done */
const SETTLED_STILL = 0.15;
/** how fast his turn gathers speed (rad/s²), and how near his heading it eases off (per s: its speed this times the
 *  angle left) */
const TURN_ACCEL = 10, TURN_EASE = 5;
/** a small turn (rad) one way as he walks, within so long (s) of a turn the other way faster than `from` (rad/s), is made
 *  no faster than `most`: curving off to the bar and called to a mug, he swung right and at once left again */
const TURN_AGAIN = { small: 0.5, within: 0.7, from: 1, most: 0.7 };
/** how much nearer his way's end counts as progress (m), how often he looks for a hero on his way (s), and how far
 *  ahead along it (m) */
const STUCK_PROGRESS = 0.1, STUCK_LOOK_EVERY = 0.5, STUCK_AHEAD = 1.2;
/** his hips' half width (m): how far from a counter his middle may come at the closest */
const HIPS_HALF = 0.12;
/** how far out from a table's edge he stands to take up a mug at its side (m: his middle) */
const TABLE_STAND = 0.32;
/** how much further he stands from the party table, no bench round it holding him off (m): his knee, lifted on his last
 *  step up to it, came to its rim (`lab wordwatch --service --late 120`) */
const PARTY_STAND = 0.015;
const GUEST_SPACE = .79;
/** how far his middle keeps off a table's top whatever his way (m: his thigh clear of its edge as he turns from it; at
 *  his hips' half width, his thigh went 3 cm into the small table's top walking off from it, `lab tavern`) */
const TABLE_KEEP = 0.3;
/** how far his middle keeps off a table's top as his ways pass it (m: his striding thigh clear of its edge) */
const TABLE_WALK = 0.3;
/** how far his middle keeps from a stool's or a bench's circle where he stands at a table (m: his way's room) */
const SEAT_ROOM = 0.4;
/** how near a seat he stands to collect a mug from a table (m off its circle: his shins at a bench, past the walk check's
 *  13 cm) */
const SEAT_STAND = 0.2;
/** and off a stool's circle (m: its legs splay some 8 cm past its seat, and his knee swings out stepping off; at 0.36,
 *  turned on the spot to walk off from the party table, his knee went 1.3 cm into a stool, `lab tavern --parts pickups`) */
const STOOL_STAND = 0.4;
/** how far his ways keep from a bench's footprint (m: his knee's swing past his middle, short of where he stands by
 *  one to collect a mug, `BENCH_STAND`) */
const BENCH_WALK = 0.25;
/** and off the stair's side, its rail and its newel (m) */
const STAIR_WALK = 0.38;
/** and off a bench's footprint (m: his feet step in ahead of his middle as he comes to a stand, and his knee swings
 *  out as he turns to walk off; at 0.2, his ankle went 10 cm into the long table's bench, Kenneth's round 9: "he still
 *  goes through the bench to pick up the dirty cup", `lab tavern --parts pickups`; at 0.38 he stood so far back from
 *  a bench's middle that his hand planted on the table came 11 to 14 cm short of it at his deepest lean, and at 0.27
 *  his right knee touched the bench, 0.9 cm in, as he turned to walk off from the long table's east side: at 0.285,
 *  0.9 cm clear through every pickup, his palm 7.7 cm short; after round 10, his day run on from the touch part,
 *  his left ankle went 0.8 cm into the long table's bench at its east side's middle as he leaned in for the mug, his
 *  palm 5.9 cm short there. At 0.295 his last step or turn into place still caught the bench by 1.1 cm.
 *  With the weight transfer onto his bracing hand he can stand the full knee swing and its margin away.) */
const BENCH_STAND = KNEE_SWING + KNEE_ROOM;
/** how much wider than its seat his ways keep a stool (m: past it, a stand by a table his ways must reach is cut off) */
const STOOL_FEET = 0.05;
/** (switches for the canaries: his poker leant into the chimney's stone; his tools leapt to their corners; the broom
 *  in its corner slid on up its stick) */
export const KEEPER_TOOLS = { inStone: false, leaps: false, hovers: false };
/** how far out from where its grip rests the leaning poker's foot stands (m) */
const POKER_FOOT = 0.09;
/** how far off the wall he lets a tool go, its foot down (m: his opening fingers' room; its top falls the rest) */
const LEANT_OFF = 0.08;
/** the poker carried by the chimney hangs steeper, its end under his hand, so it clears the stone as he turns there: how
 *  near the stone's face he hangs it so and from how far off he begins to, and how far past the stone's sides (m); how far
 *  ahead its end hangs then at most (of its length), and how far off the stone it's kept (m) */
const POKER_STEEP = { at: 0.75, from: 1.3, beside: 0.8, ahead: 0.26, clear: 0.09 };
/** from the poker's grip to its point (m) */
const POKER_LONG = 0.82;
/** its handle in his fist (m: its radius, and its half length), the ring at its end clear of his thumb, and how high it
 *  stands leaning in its corner */
const POKER_HANDLE = { r: GRIPS.poker, half: 0.058 }, POKER_HIGH = 0.92;
/** how far under a mug's middle his fist closes (m): at its middle, his thumb came over its rim */
const MUG_LOW = 0.02;
/** how he bends to the clean mugs on the back counter (`KeeperPose`), and the share of the step his weight takes to come
 *  over it: near upright, his arm reached them at its full stretch and his wrist folded to the thumb */
const SHELVES = tunable('keeperShelves', { bend: 0.2, crouch: 0.12, weightForward: 0.08, comes: 0.4 });
const toShelf = (k: number): Pick<KeeperPose, 'bend' | 'crouch' | 'weightForward'> => {
  const { bend, crouch, weightForward, comes } = SHELVES;
  // (upright again as he turns to go: still bent, his apron's hem went 2 to 3 cm into the back counter)
  const over = smooth(clamp(Math.min(k, 1 - k) / comes, 0, 1)), leaves = smooth(clamp((1 - k) / comes, 0, 1));
  return { bend: bend * leaves, crouch: crouch * leaves, weightForward: weightForward * over };
};
/** how far back and up his hand comes off one stood there (m), its fingers `cup`ped: opened out as it let go, they hung
 *  2.5 cm into the wood */
const LET_GO = tunable('keeperLetGo', { back: 0.07, up: 0.08, cup: 1 });
/** how long he draws the poker out of the fire to his side before he turns (s), called off, how near his place there
 *  he does (m), and how long he takes over it at the chimney, half of it reaching (s: he stands half a metre from it, and
 *  in the broom's 0.4 s of reaching his hand was still on its way as it closed, and was pulled back 5 cm in a frame).
 *  `crouch`: how far his knees bend to lean it back, `down` how soon (1 at its middle): his hand at the grip before his
 *  knees had bent, his forearm ran down the stick and folded his wrist; `rises` how soon he's up, once it's let go (of
 *  the step); `above` how high over its place his hand begins (m), and `lowers` when it's down there (of the step): called
 *  off as he took it, his hand was there already, and folded for a quarter of a second, `--parts alewaits` */
const POKER_OUT = tunable('keeperPokerOut', { near: 0.3, takes: 0.4, fetches: 1.5, crouch: 0.3, down: 2, rises: 0.3, above: 0.2, lowers: 0.4 });
/** a table's edge further from his middle than this is out of his hands' way whatever they do (m) */
const TABLE_REACHED = 1.3;
/** how far out from the poker his palm comes to it (m: his fingers' room round it) */
const POKER_PALM = 0.085;
/** how much further his way keeps off a stool with the broom in his hand (m: its head is out past his foot, and going
 *  home round the small table's other side it passed a stool at just under 30 cm, `lab tavern --parts tasks`) */
const BROOM_ROOM = 0.04;
/** the least his middle comes to a stool's middle, wherever his steps take him (m: its legs' feet some 0.25 out, his
 *  knee 0.19 from his middle as he strides) */
export const STOOL_BODY = 0.45;
/** collecting from a table: his reach from his spot to the mug (m) at which he bends his least and at which his most,
 *  and the two */
// (a little bent however near the mug: stood upright over a near one, his forearm folded into his belly to take it,
// 2.9 cm, `lab tavern`)
const PICK_BEND = tunable('keeperPicks', { from: 0.45, to: 0.95, least: 0.32, most: 0.5, crouch: 0.22, seats: 0.3, over: 0.68, elbow: 0.2, low: 1 });
/** how far his middle keeps off a stool's or a bench's circle as he leans in to reach a mug (m: by his hips' half width,
 *  he stood 12 cm off the long table's bench and walked off from there, `lab tavern`) */
const SEAT_KEEP = 0.17;
/** and off a stool's, stepped in to reach a mug (m) */
const STOOL_KEEP = 0.33;
/** the bar's and the back counter's footprints (room m), and how far his middle keeps from each: the bar's top is at
 *  his elbows' height, so his elbows' half width (walking by it at his hips' half width, his elbow brushed its top's
 *  corner, `lab tavern`); the back counter's is under them, so his hips' */
const COUNTERS = [
  { x0: BAR.x - BAR.half, x1: BAR.x + BAR.half, z0: BAR.from, z1: BAR.to, keep: 0.36 },
  { x0: BACK.front, x1: BACK.wall, z0: BACK.from, z1: BACK.to, keep: 0.34 },
] as const;
/** the share of the hero's drink at which his hand has the mug (models/flask.ts `ALE_KEYS.out`) */
const TAKEN = 0.085;
/** the share of the drink it's held at while he chooses to drink or put it down (the mug lifted off the top before
 *  him), and how far from a mug's middle he takes it up (m, from his feet) */
const HOLD_AT = 0.16, MUG_REACH = 1.3;
/** how far to his right (m, along the bar) his left hand follows a mug it pushes across, slowing as it gets there */
const PUSH_ACROSS = 0.2;
/** how far off a mug the pointer is on may be to be outlined and walked to by a click (m), and how near he stands to
 *  one to take it by E with the pointer on nothing (m) */
const POINTED_MOST = 8, MUG_NEAR = 1;
/** how near the pointer a mug is drawn for it to be the one pointed at (a share of the window's height) */
const MUG_PICK = 0.035;
/** how far his middle keeps from the kegs' rack and from the bottles' shelves as he walks (m: an arm's swing off the
 *  kegs; under the shelves, a chest's depth) */
const RACK_WALK = 0.3, SHELF_WALK = 0.14;
/** how far short of where he'll stand his planned way may end before he walks on to it (m), and the furthest it's
 *  walked to straight */
const STAND_SHORT = 0.01, STAND_FAR = 0.5;
/** how fast what he stopped short by is made up as he sets off along his work (a second) */
const ON_LINE = 6;
/** how far to his right his bar wipe's circles are centred (m, `ahead`'s side: + his left) */
const WIPE_SIDE = -0.14;
/** and the side he takes his cloth over the cask by, as it comes level with it: his right shoulder. By his hand, 10 cm
 *  nearer his middle, the cloth was kept to the cask's one side till it was 45 cm across him, his arm out of length and
 *  his palm 2.8 cm up off it */
const WIPE_CROSSES = tunable('keeperCrosses', { side: -0.24 });
/** his bar wipe's strokes: how far along the bar either way (m), how far out and in as each turns (m), and how long a
 *  stroke there and back takes (s) */
// (slower stood at the counter: at 1.8 s a stroke, "slow the wipe strokes", Kenneth's round 9)
const WIPE_STROKE = { along: 0.2, out: 0.05, period: 2.6 };
/** how near a point of his way he must be to have passed it, its next not yet in sight (m) */
const AT_CORNER = 0.12;
/** how far round a bar stool's middle his ways keep his body off it, past his own width (m: its seat 0.17 round, its
 *  feet splayed to some 0.25) */
const BAR_STOOL_KEEP = 0.4;
/** at a wipe, the least share of its length the bunch in his fist is gathered to (`lab tavern` reads it gone under
 *  0.3) */
const RAG_WIPING_LEAST = 0.32;
/** how near over a top he wipes his fist must be for the bunch in it to be gathered up against it (m) */
const PAD_OVER_TOP = 0.05;
/** the most his feet are squared under him before a pivot (s: under the lab's 0.15 s of standing before a turn) */
const SQUARE_BEFORE_TURN = 0.1;
/** the floor he swept before round 8, along the bar stools 25 cm from their middles (the canary's) */
const SWEEP_BY_STOOLS: readonly [number, number][] = [[2.7, 1.6], [2.7, -1.4], [2.1, -2.3], [1.5, -1.0], [1.6, 1.6]];
/** where along the back wall he stands at the plates' shelf (room m: the kegs' rack's barrels lie at 5.0 with their
 *  bellies 0.31 round; at 4.65 his right leg and hip were in one) */
export const PLATES_X = 4.05;
/** the cask lying across the bar at his left as he pours (room m): its drum's radius and length, how far either side
 *  of its middle his towel's middle keeps along the bar (its radius, the towel's half length turned a little, and the 5 cm
 *  his walk carries his hand on past where it's sent: without them the towel went 2 cm into the cask's stand),
 *  and how high over the bar his hand carries the towel over it */
const CASK = { r: KEG.r, long: KEG.long, keep: 0.37, over: 0.48 };
/** how far inside `CASK.keep` his hand may stray before it's taken up over the cask, and how near it is let down on the
 *  far side (m: read by the back of his hand, which lies a few cm off his palm's place) */
const CASK_STRAYS = { up: 0.12, down: 0.06 };
/** the cask's middle (room m: `near - 0.38` across the bar, the tap's z) */
const CASK_AT = { x: KEG.x, z: KEG.z };
/** the cask as it's built (room m: its drum lying across the bar, along x, its two stands under it and its tap's lever
 *  up over its near end), for what reads a hand against it (`lab tavern`): the room merges its still meshes, so it can't
 *  be found by name as drawn */
export const KEEPER_CASK = {
  x: CASK_AT.x, y: BAR.top + 0.17, z: CASK_AT.z, r: CASK.r, long: CASK.long,
  stands: [BAR.x + BAR.half - 0.26, BAR.x + BAR.half - 0.5].map((x) => ({ x, y: BAR.top, z: CASK_AT.z, w: 0.05, h: 0.05, d: 0.3 })),
  lever: { x: BAR.x + BAR.half - 0.11, z: CASK_AT.z, from: BAR.top + 0.232, to: BAR.top + 0.379, r: 0.0145 },
} as const;
/** his right hand drawn back off the cask, beside its tap's lever, as he turns from it (`waits` 0, the canary's: he
 *  turns at once, as he did). Where it goes (m, from him): `first` ahead till it's `by` the lever's side, then `ahead`;
 *  `aside`, or `wide` from beside the drum. How high: `over` the drum, `tap` over the lever within `round` of it,
 *  coming there `quick` times as fast as it goes across; he keeps `leant` of his lean in meanwhile, as straightened at
 *  once he took his hand up by his face. His turn waits till his hand is no more than `past` the lever from him (m),
 *  `most` at the longest (s), and goes on at `slow` of its pace till it's `clear` nearer him than the lever, or
 *  `beside` the drum (m) */
export const OFF_CASK = tunable('keeperOffCask', {
  waits: 1, first: 0.4, by: 0.1, ahead: 0.15, aside: 0.36, wide: 0.42,
  over: 0.05, tap: 0.06, round: 0.08, quick: 3, leant: 0.9,
  past: 0.09, most: 0.7, slow: 0.4, clear: 0.05, beside: 0.14,
});
/** waiting at the bar, his strokes there: how far ahead of him (m), along it either way (m), out and in (m), and a
 *  stroke's time (s) */
// (well onto the bar, his towel's middle where it may lie, `PAD_INSIDE` in from the bar's edge: at 0.44 and 0.54 his
// hand went over the towel's room on his side of it, and the towel lay spread two frames in five, `lab tavern --looks
// --moments barWipe`)
// (slower stood at the counter: at 2.2 s a stroke, "slow the wipe strokes", Kenneth's round 9)
// (`bend`, his lean over it: 2 cm further out and leaning 0.1, his arm was out of length at the strokes' ends and his
// palm hung 1.7 cm over the bar)
const ATTEND_STROKE = tunable('keeperAttend', { ahead: 0.6, along: 0.2, out: 0.04, period: 3.0, bend: 0.16 });
/** waiting at the bar, his wiping in spells (s): a wipe, a rest, a wipe... in turn round this list, and how long his
 *  strokes take to come and to go at a spell's ends (from play: "he wipes nonstop while standing at the counter. He
 *  should wipe for a while, then stop: stand, look round, rest a hand on the counter, then maybe wipe again") */
const ATTEND_SPELLS = [6.5, 4, 5, 6, 8, 3.5], ATTEND_EASE = 0.8;
/** where his wiping at the bar is at `at` on his clock: how much of a stroke he wipes (0 to 1, eased at a spell's
 *  ends) and, resting, how long he's rested (s; 0 wiping) */
export function attendSpell(at: number): { wiping: number; resting: number } {
  if (KEEPER_BAR_WIPE.nonstop) return { wiping: 1, resting: 0 };
  const whole = ATTEND_SPELLS.reduce((sum, s) => sum + s, 0);
  let into = at % whole;
  for (const [i, length] of ATTEND_SPELLS.entries()) {
    if (into >= length) {
      into -= length;
      continue;
    }
    if (i % 2) return { wiping: 0, resting: into };
    const eased = Math.min(1, Math.min(into, length - into) / ATTEND_EASE);
    return { wiping: eased * eased * (3 - 2 * eased), resting: 0 };
  }
  return { wiping: 1, resting: 0 };
}
/** resting at the bar, how far round the room he looks either way (m beside him, 3.2 m ahead) and how fast (rad/s) */
const REST_LOOK = { side: 1.8, ahead: 3.2, rate: 0.7 };
/** how near the tap he stands to be there still, waiting on (m) */
const AT_TAP = 0.05;
/** how far his flat palm's middle is from the rag's place, 2.6 cm over the top (m: the cloth is 5 mm thick under it. Laid
 *  on the towel's heap, the rag spread flat and his hand hung over it, `FlatHands` in the lab) */
const PALM_OVER = -0.021;
/** tidying the bottles, the front row's on the bottom shelf he wipes: how far along it from where he stands they may
 *  stand (m: + his right) and the middle of that, the most he wipes, and how long each */
// (before his right shoulder: 26 cm out, his arm stood straight out to his side, `lab tavern --looks --moments quiet`)
// (each a bottle that stands there: wiped at set points along the shelf, 1.53 m up, they moved with where he stood, one
// in the gap before the back row and one at a squat flask's stopper, #960)
const BOTTLE_REACH = { from: -0.06, to: 0.2, middle: 0.06 }, BOTTLES_WIPED = 4, BOTTLE_EACH = 1.5;
/** wiping a bottle, his rag's place in his fist: off its glass towards him (m: the fist round it against the glass),
 *  how high up it (a share of its height, and the least over the shelf: the bunch hangs 13 to 16 cm under his fist),
 *  how far his strokes go up and down it, and how far his hand comes off the shelf going from one to the next (m) */
const BOTTLE_RAG = { off: 0.023, up: 0.6, least: 0.17, stroke: 0.04, lift: 0.04 };
/** how long his eye rests on each mug he counts (s) */
const COUNT_EACH = 0.55;
/** how long a partner's talk with him calls him to the bar after it's told (s: it's told once, as it opens) */
const PARTNER_TALK = 3;
/** a guest's talk told the host this often while it's up (s), and how fast he comes to a stand as he's talked to */
const STAYS = { told: 1, stops: 9 };
/** his work with a mug: a step of it begun is finished before he turns to anything else */
const MUG_JOBS = ['serve', 'clear', 'wash for ale', 'shelve'];
/** `u` (0..1) along a row looked over in a few rests, the eye moving between them and resting on each a moment */
function glanceAlong(u: number): number {
  const rests = 4, at = clamp(u, 0, 1) * rests, i = Math.min(rests - 1, Math.floor(at));
  return (i + smooth(clamp((at - i - 0.55) / 0.45, 0, 1))) / rests;
}
/** how far behind the bar he stands to reach a mug at its front, or to wipe it (m: leaning over it) */
const REACH_X = BAR.x + BAR.half + 0.36;
/** how near his hand must come to a mug to take it up or let it go (m), and how long he leans and steps in for it
 *  before he does anyway (s) */
const HAND_AT = 0.04, REACH_LONGEST = 2.5;
/** how long he leans for it before he steps in (s) */
const STEPS_IN_AT = 0.15;
/** how far he may have moved since his body was last posed before his feet are set under him afresh (m: posed every
 *  frame he goes under 2 cm a frame, so this is a move made while the tavern wasn't shown) */
const STEPPED_AWAY = 0.06;
/** not posed for so long (s: nobody in the room), he lives his next so long (s) at once, a frame at a time, before he's
 *  seen: his body begun cold in mid-stride, his hips sank and his fingers were in the wash tub as a hero walked in. (At
 *  1 s his forearm was still in his belly at a wipe's start; at half the frames his hands sank into the tops.) `hitch`:
 *  not drawn for longer than this (s: a host's tab hidden and shown again), nobody saw him in the room or not */
const SEEN_AGAIN = { after: 0.25, lives: 1.5, step: 1 / 60, hitch: 1 };
/** the lab's canaries: his body begun cold as he's seen again; any late frame taken for one after nobody was there */
export const KEEPER_SEEN = { cold: false, byTime: false };
/** how fast his look-ahead lengthens again past a corner (m/s) */
const LOOK_EASE = 1;
/** the most his walk goes off the way he faces (rad) */
const SIDE_MOST = 0.35;
/** how often the host tells its guests where his body is (s) */
const TOLD_EVERY = 0.1;

/** A step of his work: a walk to a place, or something done at one (or along a way, `along`), over `dur` s. */
interface Step {
  name: string;
  /** a walk's end, or where the work is done (his feet there, turned its way) */
  spot: Spot;
  /** work done walking slowly from `spot` to here (the bar wiped along its length, the floor swept) */
  along?: Spot;
  walk?: boolean;
  /** a walk's set points (room m), passed in turn on the way to `spot`: each leg planned round everything in the room */
  via?: readonly (readonly [number, number])[];
  dur: number;
  /** his body over the step, at `k` (0..1) of it and `t` s in */
  pose?: (k: number, t: number) => Partial<KeeperPose>;
  /** what happens at a share of it (a mug taken, set down), each once */
  at?: [number, () => void][];
  /** where his left hand must be for what happens at its middle (a mug taken up or set down): held there, leaning
   *  and stepping in, till it is */
  reachFor?: () => Vec3;
  /** the hand it waits for, his left when not said */
  reachWith?: 'right';
}

/** A bench's footprint on the floor: its middle, its turn and its half sizes along and across it (room m). */
interface BenchFootprint { x: number; z: number; yaw: number; hx: number; hz: number }

/** a point (x, z) in a bench's own frame, x along it (as three turns a node about y) */
function inBench(bench: BenchFootprint, x: number, z: number): { x: number; z: number } {
  const dx = x - bench.x, dz = z - bench.z, c = Math.cos(bench.yaw), s = Math.sin(bench.yaw);
  return { x: dx * c - dz * s, z: dx * s + dz * c };
}

/** how far outside a bench's footprint a point on the floor is (m, less than 0 inside) */
function outsideBench(bench: BenchFootprint, x: number, z: number): number {
  const p = inBench(bench, x, z), ox = Math.abs(p.x) - bench.hx, oz = Math.abs(p.z) - bench.hz;
  return ox > 0 || oz > 0 ? Math.hypot(Math.max(ox, 0), Math.max(oz, 0)) : Math.max(ox, oz);
}

/** the box round a bench's footprint on the room's axes (room m) */
function benchBox(bench: BenchFootprint): { x0: number; x1: number; z0: number; z1: number } {
  const c = Math.abs(Math.cos(bench.yaw)), s = Math.abs(Math.sin(bench.yaw));
  const ax = bench.hx * c + bench.hz * s, az = bench.hx * s + bench.hz * c;
  return { x0: bench.x - ax, x1: bench.x + ax, z0: bench.z - az, z1: bench.z + az };
}

/** `p` moved straight out from a bench's nearest side to `keep` from its footprint, if nearer */
function offBench(bench: BenchFootprint, p: { x: number; z: number }, keep: number): void {
  if (outsideBench(bench, p.x, p.z) >= keep) return;
  const q = inBench(bench, p.x, p.z), hx = bench.hx + keep, hz = bench.hz + keep;
  // (out across it unless it's past its end: the nearer way out)
  if (hx - Math.abs(q.x) < hz - Math.abs(q.z)) q.x = Math.sign(q.x || 1) * hx; else q.z = Math.sign(q.z || 1) * hz;
  const c = Math.cos(bench.yaw), s = Math.sin(bench.yaw);
  p.x = bench.x + q.x * c + q.z * s;
  p.z = bench.z - q.x * s + q.z * c;
}

/** The tavern's keeper as the room holds him. */
export interface TavernKeeper {
  /** him built and stood behind the bar (once) */
  /** him seated a piece at a time (models/steps.ts), as the tavern is first walked into (game/rooms.ts `folkComing`) */
  seatSteps(): Generator<void | PromiseLike<unknown>, void, undefined>;
  /** his work moved on, whether the tavern is shown or not (the host serves a guest in it from outside) */
  always(dt: number): void;
  /** the keeper, once seated (tools/lab `tavern`) */
  keeper(): Keeper | undefined;
  /** a beer asked for by `hero` (this game's own): false if he isn't seated */
  serve(hero: Player, brew?: BrewId): boolean;
  orderAtSeat(brew: BrewId): boolean;
  cupState(): CupState | undefined;
  cupAction(action: CupAction): void;
  leaveSeat(): void;
  /** the mugs' ledger (tools/lab `tavern`) */
  readonly mugs: MugLedger;
  /** Send the current ledger to a newly welcomed guest, even if no mug has moved. */
  syncMugs(to: string): void;
  /** Release mugs owned by a guest who disconnected and discard their pending orders. */
  guestLeft(id: string): void;
  /** where he is at his work (none yet: a guest who hasn't been told) */
  workPlace(): Spot | undefined;
  /** What a visitor caught him doing, including carried tools on a guest's screen. */
  atWork(): 'hearth' | 'sweep' | 'table' | 'cellar' | null;
  /** whether mug `id` is on its way down from a hero's hand to the top he set it on (the lab's mugs in the air) */
  settles(id: number): boolean;
  /** what he's doing (the lab: its step's name, and the job's) */
  doing(): { job: string; step: string; wiping: number; jumped: string; where: string; offered: string; broom: string; sweepPosed: boolean; walking: boolean; speed: number; goal: [number, number] | null; reachWaited: number; wayLeft: number; downSaid: string; foot: string; pivoted: string; rag: string; facing: number; asked: number };
  /** what his body was last asked (the lab reads his hands against it) */
  body(): KeeperPose;
  /** where a mug is drawn now (world), and its mesh, for the lab */
  mugAt(id: number): Vec3;
  mugMesh(id: number): Node;
  /** the next of his idle tasks set (the lab's pictures of each) */
  setTask(name: string): void;
  /** the tasks set and not yet begun, let go (the lab's: one part's left the next part's waiting behind them) */
  dropTasks(): void;
  /** the heroes given an ale this visit, by id (a hero among them at the bar calls him no longer: a talk does) */
  served(): string[];
  /** a hop for the lab's footwork fixture: walked to `spot` (room m) and turned to its facing, then a moment's wait
   *  there (`hop wait`), his day going on after it */
  hop(spot: Spot): void;
  /** the way he'd walk from `from` to `to` (room m: the lab's paths against the furniture), sent round `side` of
   *  what stands between (`TavernNav.path`) */
  way(from: Point, to: Point, side?: number): Point[];
  /** whether his body fits standing at (x, z) (room m: the lab's search for the ways the furniture leaves open) */
  fits(x: number, z: number): boolean;
  /** the host's game tells its guests nothing more (the lab's canary: a guest's mug must then never reach it) */
  mute(): void;
  /** the bottles on the shelves behind the bar, each its foot's middle in the world (the lab's rag against them) */
  shelfBottles(): ShelfBottle[];
}

/** The keeper, his mugs, his tub, his broom and poker added to the tavern being built (`b`), and the bottles on its
 *  shelves (`shelf`, room m: `bottles` in tavernDressing.ts), which he wipes. */
export function tavernKeeper(b: Build, talking: () => boolean, shelf: readonly ShelfBottle[]): TavernKeeper {
  const { g, M } = b;
  const kit = createKit(0xffc27a);
  const V = (x: number, y: number, z: number) => new Vec3(x, y, z);
  /** a point of the room (its own metres) in the world */
  const W = (x: number, y: number, z: number) => g.localToWorld(new Vec3(x, y, z));
  const room = (v: Vec3) => g.worldToLocal(v.clone());

  // --- the bottles he wipes tidying them: the front row's on the bottom shelf within his reach, nearest first ---
  const lowest = Math.min(...shelf.map((one) => one.at.y));
  const front = shelf.filter((one) => !one.back && one.at.y < lowest + 0.01);
  const shelfAlong = (one: ShelfBottle) => one.at.z - PLACES.bottles.z;
  const inReach = front.filter((one) => shelfAlong(one) >= BOTTLE_REACH.from && shelfAlong(one) <= BOTTLE_REACH.to);
  // (none there, the one nearest it alone)
  const wiped = (inReach.length ? inReach : front)
    .sort((a, b) => Math.abs(shelfAlong(a) - BOTTLE_REACH.middle) - Math.abs(shelfAlong(b) - BOTTLE_REACH.middle))
    .slice(0, inReach.length ? BOTTLES_WIPED : 1);
  /** from a bottle's axis towards where he stands to tidy them (room, level) */
  const towardsHim = (one: ShelfBottle) => V(PLACES.bottles.x - one.at.x, 0, PLACES.bottles.z - one.at.z).normalize();
  /** his rag's place wiping a bottle (room m): at its side towards him, up its body */
  const ragOn = (one: ShelfBottle) => one.at.clone().addScaledVector(towardsHim(one), one.radius + BOTTLE_RAG.off)
    .add(V(0, Math.max(BOTTLE_RAG.up * one.high, BOTTLE_RAG.least), 0));

  // --- the cask on the bar at his left as he stands at the tap: lying across the bar, iron-hooped, its brass tap at his end ---
  const near = BAR.x + BAR.half, tap = V(near - 0.12, BAR.top + 0.22, PLACES.tap.z + 0.34);
  {
    const cask = drum(g, CASK.r, CASK.r, CASK.long, 0, 0, 0, M.oak, 16);
    cask.rotation.z = Math.PI / 2;
    cask.position.set(near - 0.38, BAR.top + 0.17, tap.z);
    for (const dx of [0.25, 0.38, 0.51]) {
      const hoop = new Mesh(shapes.torus(0.153, 0.006, 5, 24).rotateY(Math.PI / 2), M.iron);
      hoop.position.set(near - dx, BAR.top + 0.17, tap.z);
      g.add(hoop);
    }
    for (const dx of [0.26, 0.5]) box(g, 0.05, 0.05, 0.3, near - dx, BAR.top, tap.z, M.timber);
    const spout = new Mesh(shapes.cylinder(0.012, 0.014, 0.08, 10).rotateZ(Math.PI / 2), M.brass);
    spout.position.set(near - 0.16, tap.y + 0.012, tap.z);
    g.add(spout);
    const nozzle = new Mesh(shapes.cylinder(0.009, 0.011, 0.04, 8), M.brass);
    nozzle.position.set(tap.x, tap.y - 0.008, tap.z);
    g.add(nozzle);
    const handle = new Mesh(shapes.lathe(TAP_LEVER.shape.map(([r, y]) => new Vec2(r, y)), 14), M.brass);
    handle.position.set(KEEPER_CASK.lever.x, KEEPER_CASK.lever.from, KEEPER_CASK.lever.z);
    g.add(handle);
    b.obstacles.push({ x: near - 0.38, z: tap.z, r: 0.2, h: BAR.top + 0.33 });
  }
  // --- the back counter against the east wall under the bottles: his clean mugs in a row, the wash tub ---
  const backX = (BACK.front + BACK.wall) / 2;
  // (stood round: no circle kept bodies off it, and a hero walked into it behind the bar, `lab solids`)
  const back = piece(g, 'back counter');
  box(back, BACK.wall - BACK.front, BACK.top - 0.04 - BACK_FOOT.high, BACK.to - BACK.from, backX, BACK_FOOT.high, (BACK.from + BACK.to) / 2, M.panel);
  box(back, BACK.wall - BACK.front - BACK_FOOT.back, BACK_FOOT.high, BACK.to - BACK.from - BACK_FOOT.back * 2, backX + BACK_FOOT.back / 2, 0, (BACK.from + BACK.to) / 2, M.panel);
  box(back, BACK.wall - BACK.front + 0.04, 0.04, BACK.to - BACK.from + 0.04, backX, BACK.top - 0.04, (BACK.from + BACK.to) / 2, M.oak);
  for (const o of standing(back, g, b.obstacles)) o.aloft = false;
  // (open: a closed drum's oak lid stood 5 cm over the water and was the dark disc seen in the tub, Kenneth's round 4)
  for (const wall of tubGeometry(TUB.r)) {
    const mesh = new Mesh(wall, M.oak);
    mesh.position.set(backX, BACK.top, TUB.z);
    mesh.castShadow = mesh.receiveShadow = true;
    g.add(mesh);
  }
  for (const y of [0.03, 0.12]) {
    const hoop = new Mesh(shapes.torus(TUB.r * (0.88 + y * 0.8), 0.005, 5, 24).rotateX(Math.PI / 2), M.iron);
    hoop.position.set(backX, BACK.top + y, TUB.z);
    g.add(hoop);
  }
  // (open, its soapy water seen a hand below the rim from every view, its suds round the rim and a few heaps on it,
  // rippling and bubbling as he scrubs: "lets just have the lid removed the entire time. Should be able to see water
  // there", Kenneth's round 4; round 3's lid he lifted to wash is gone)
  // (a pale soapy grey-green, shaded darker under the tub's wall and lit by a sheen off the bar's lamps: a glossy dark
  // disc mirrors nothing here, the engine giving the room no sky to mirror, and read as a hole in the tub)
  const water = new Mesh(waterGeometry(TUB.r * TUB_INSIDE_AT_WATER), kit.std({
    color: 0xffffff, vertexColors: true, roughness: 0.32, metalness: 0,
    emissive: 0x6f8c84, emissiveIntensity: WATER_GLOW,
  }));
  water.position.set(backX, BACK.top + TUB.water, TUB.z);
  const suds = new Mesh(sudsGeometry(TUB.r * TUB_INSIDE_AT_WATER), kit.std({ color: 0xe8ecea, roughness: 0.35 }));
  suds.position.copy(water.position);
  /** how stirred the water is (1 as he scrubs, settling after), and its clock */
  let stirred = 0, waterT = 0;
  /** the water rippling while it's stirred, calm once it settles: its surface rocked and its suds turned a little */
  const waterLook = water.material as LitMaterial, waterWas = waterLook.color.getHex();
  const rippleWater = (dt: number) => {
    // (the canary's: the water dark as it was, a disc read as the tub's lid)
    waterLook.color.setHex(KEEPER_WASH.darkWater ? 0x2a3230 : waterWas);
    waterLook.emissiveIntensity = KEEPER_WASH.darkWater ? 0 : WATER_GLOW;
    stirred = Math.max(0, stirred - dt * 0.8);
    waterT += dt;
    const lap = stirred * 0.004 * Math.sin(waterT * 11);
    water.position.y = BACK.top + TUB.water + lap;
    water.rotation.set(stirred * 0.03 * Math.sin(waterT * 7), 0, stirred * 0.03 * Math.cos(waterT * 9));
    suds.position.y = water.position.y;
    suds.rotation.y += dt * stirred * 0.6;
  };
  /** his rag flat on a top as he wipes it, shown where the frame's pose asked (`padAt`, world) */
  // (a pale linen against the dark wood, and drawn from the first: hidden by its size, as a mug in a hand is, so its
  // pipeline is made with the room's)
  const pad: Mesh<Geometry, Material> = new Mesh(padGeometry(), kit.std({ color: 0xf2eadb, roughness: 0.95, side: DoubleSide }));
  /** the spread rag's two dresses: the pale sheet it was (the canary's, `KEEPER_BAR_WIPE.paper`) and his towel's */
  const padDress: { sheet: { geometry: Geometry; material: Material }; towel: { geometry: Geometry; material: Material } | null } = {
    sheet: { geometry: pad.geometry, material: pad.material }, towel: null,
  };
  /** the spread rag in the dress `KEEPER_BAR_WIPE` asks for (switched live, for the lab's canary) */
  const dressPad = (): void => {
    const dress = KEEPER_BAR_WIPE.paper || !padDress.towel ? padDress.sheet : padDress.towel;
    if (pad.geometry === dress.geometry) return;
    pad.geometry = dress.geometry;
    pad.material = dress.material;
  };
  pad.name = 'keeper rag flat';
  pad.scale.setScalar(0.0001);
  let padAt: Vec3 | null = null, padTurn = 0;
  /** the top this frame's pose wipes and where its palm goes on it (world), how far his hand has come down to it (0 to
   *  1), and whether the cloth lay spread under it last frame */
  let padWanted: { top: Top; at: Vec3 } | null = null, layShare = 0, padLaid = false;
  /** the top he wipes this frame, or last wiped */
  let wipes = false, wipedOn: Top | null = null;
  /** the top wiped this frame, for the partners' screens (`tellGuests`) */
  let padSaid: { top: Top; at: Vec3 } | null = null;
  const ragAt = new Vec3(), ragEnd = new Vec3();
  /** why his rag is spread or not this frame, said */
  let ragSaid = '';
  const padHands: [Vec3, Vec3] = [new Vec3(), new Vec3()];
  // --- the broom leaning by the bar's end, the poker against the hearth ---
  const wood = kit.std({ color: 0x6a4a2a, roughness: 0.75 });
  const straw = kit.std({ color: 0xb89a58, roughness: 1 });
  const iron = kit.std({ color: 0x2e2c2a, metalness: 0.8, roughness: 0.5 });
  /** the broom: its origin where his upper hand holds it, its bristles out along +y (world/tavernBroom.ts) */
  const broomBody = buildBroom({
    wood, straw, iron,
    worn: kit.std({ color: 0x8a6a44, roughness: 0.45 }),
    twine: kit.std({ color: 0x5a4430, roughness: 0.95 }),
  });
  /** the poker: its origin at its grip, its point out along +y */
  const poker = new Node();
  poker.name = 'poker';
  {
    const { r, half } = POKER_HANDLE, end = POKER_LONG + 0.05;
    const rod = new Mesh(shapes.cylinder(0.006, 0.006, end + half, 8).translate(0, (end - half) / 2, 0), iron);
    const hook = new Mesh(shapes.torus(0.03, 0.005, 5, 10, Math.PI).translate(0.03, end, 0), iron);
    // (a thicker handle in his fist and a ring past it: a bare rod with its ring 5 cm from his grip, his fingers closed
    // round nothing and the ring stood in the back of his hand)
    const handle = new Mesh(shapes.lathe([
      [0.0005, -half - 0.004], [r * 0.8, -half - 0.003], [r, -half + 0.004], [r * 0.94, 0], [r, half - 0.006], [r * 0.9, half], [0.006, half + 0.01],
    ].map(([x, y]) => new Vec2(x, y)), 12), iron);
    const ring = new Mesh(shapes.torus(0.02, 0.005, 6, 14).translate(0, -half - 0.02, 0), iron);
    poker.add(rod, hook, handle, ring);
  }
  const stand = (thing: Node, foot: { x: number; z: number }, top: Vec3, length: number, facing = 0) => {
    // (leaning: its far end on the floor at `foot`, its near end against `top`; its origin `length` back from its foot;
    // turned about its stick as he leaves it, `facing` there: its hook went a third round in his hand as he took it else)
    const down = new Vec3(foot.x, 0, foot.z).sub(top).normalize(), him = new Quat().setFromAxisAngle(V(0, 1, 0), facing);
    thing.quaternion.setFromUnitVectors(V(0, 1, 0), down.clone().applyQuaternion(him.clone().invert())).premultiply(him);
    thing.position.set(foot.x, 0, foot.z).addScaledVector(down, -length);
  };
  /** the broom as his hand holds it: the broom itself within, slid along its handle so his fist is at its top as he
   *  sweeps and near its middle as he carries it (`broomGrip`, eased), and leaning in its corner at its top */
  const broom = new Node();
  broom.name = 'broom grip';
  broom.add(broomBody);
  let broomGrip = 0, broomHeldFor = 0, frameFor = 1 / 60, slidFor = 0;
  /** where along the broom his fist is (m from its top, eased towards `want` at a hand's slide) */
  const slideBroom = (want: number, dt: number) => {
    slidFor = Math.abs(want - broomGrip) > 0.001 ? slidFor + dt : 0;
    const most = BROOM_SLIDE * lerp(0.25, 1, smooth(clamp(slidFor / BROOM_SLIDES_UP, 0, 1))) * dt;
    broomGrip += clamp(want - broomGrip, -most, most);
    broomBody.position.y = -broomGrip;
  };
  /** his hold moved along the broom to `along` from its top at once, the broom where it is (the holder moved with it):
   *  taken from its corner and put back there at its middle */
  const regripBroom = (along: number) => {
    broom.position.add(V(0, 1, 0).applyQuaternion(broom.quaternion).multiplyScalar(along - broomGrip));
    broomGrip = along;
    broomBody.position.y = -broomGrip;
  };
  /** the leaning broom's point `along` from its top (room) */
  const leaningAt = (along: number) => {
    const foot = V(BROOM_AT.x - 0.18, 0, BROOM_AT.z), down = foot.clone().sub(V(BROOM_AT.x + 0.06, 1.42, BROOM_AT.z)).normalize();
    return foot.addScaledVector(down, along - BROOM_LEANS);
  };
  /** how far his broom was made ready the frame before (the share of `BROOM_READIED.dur`), and where its foot hung from his
   *  fist as that began (m ahead and to his left) */
  let readied = 1, hungAt: [number, number] = [0, 0];
  const _broomQ = new Quat();
  /** The broom held as a sweeper holds it, its head `swing` across (-1 to 1) a pace before him: his left hand at its top
   *  before his chest, his right a forearm's length down it, both well out before him (his right hand crossed his chest
   *  to reach it at 0.28 ahead, `lab tavern`); laid so its bristles' lowest tips just meet the floor from where his fist
   *  is (aimed at a point on the floor nearer than its length, its head went 17 cm into the boards, "too low to the
   *  ground", Kenneth's round 4; laid from where his fist was sent, it rose and sank 30 cm as his hand lagged). */
  // (as a man sweeps: his top hand near the handle's end before his chest to his left, his lower hand well down it, the
  // broom across him to its head on the floor before his right foot, the stroke from his arms swinging the head across
  // and his top hand drawn the other way a little: held with both fists a hand apart before his belly, one elbow out,
  // "That's not how you hold a broom during brooming", Kenneth's round 5)
  /** `ready`: taking it up from his side, how far on (0 to 1; under 0 sweeping) */
  const sweepHold = (swing: number, dt = 1 / 60, ready = -1): Pick<KeeperPose, 'left' | 'right'> => {
    const [topAhead, topHigh, topAside] = SWEEP_HOLD.top, [headAhead, headAside] = SWEEP_HOLD.head;
    const together = KEEPER_BROOM.sweepTogether;
    sweepPosed = true;
    const grip = together ? ahead(0.45, 1.12, 0.16) : ahead(topAhead, topHigh, topAside - SWEEP_HOLD.draw * swing);
    const head = together ? ahead(0.85, 0, 0.26 * swing) : ahead(headAhead, 0, headAside + SWEEP_HOLD.across * swing);
    const fist = holding === 'broom' ? broom.getWorldPosition(new Vec3()) : grip;
    // (taken up from his side, its head first aimed straight ahead of his fist and swung to its place as his fist comes
    // before him: laid towards its place at once, the handle crossed his left thigh, 2 to 3 cm, `lab tavern`)
    if (ready >= 0 && !together && !KEEPER_BROOM.lowerFloats) {
      const inRoom = g.worldToLocal(fist.clone()), sin = Math.sin(me.facing), cos = Math.cos(me.facing);
      const fistSide = (inRoom.x - me.x) * cos - (inRoom.z - me.z) * sin;
      const fistAhead = (inRoom.x - me.x) * sin + (inRoom.z - me.z) * cos;
      // (out ahead from where it hung at his side: set ahead at once, the stick swung 16 degrees in a frame)
      if (ready < readied) {
        const way = V(0, 1, 0).applyQuaternion(broom.getWorldQuaternion(_broomQ)).applyQuaternion(g.getWorldQuaternion(_roomQ).invert());
        const far = inRoom.y / Math.max(0.5, -way.y);
        hungAt = [(way.x * sin + way.z * cos) * far, (way.x * cos - way.z * sin) * far];
      }
      readied = ready;
      const k = smooth(clamp(ready, 0, 1)), out = smooth(clamp(ready / BROOM_READIED.out, 0, 1));
      const [hungAhead, hungAside] = hungAt;
      head.copy(ahead(
        lerp(fistAhead + hungAhead, headAhead, out), 0,
        fistSide + hungAside * (1 - out) + (headAside - fistSide) * k,
      ));
    }
    const dir = broomDown(fist, head, BROOM_REACH - broomGrip);
    const floor = { reach: BROOM_REACH - broomGrip, level: W(0, 0, 0).y - BROOM_TOUCH - (KEEPER_WIPES.broomDip ? 0.06 : 0), touch: true };
    const apart = together ? 0.12 : lowerGripAlong(fist, dir, dt);
    return {
      left: { at: grip, held: broom, r: GRIPS.broom, dir, floor, elbowLow: SWEEP_HOLD.elbow > 0, elbowOut: SWEEP_HOLD.elbow },
      right: { at: grip.clone().addScaledVector(dir, apart), r: GRIPS.broom, on: { thing: broom, along: apart } },
    };
  };
  /** where down the handle from his top hand (`top`, the handle's way `dir`) his lower hand holds it: as far down as
   *  `SWEEP_HOLD.apart` while his right shoulder reaches it, nearer his top hand where it doesn't, eased along */
  let lowerAlong = SWEEP_HOLD.apart;
  const lowerGripAlong = (top: Vec3, dir: Vec3, dt: number): number => {
    if (KEEPER_BROOM.lowerFloats || !keeper) return SWEEP_HOLD.apart;
    const shoulder = keeper.joints.shoulderR.getWorldPosition(new Vec3());
    // (the point down the handle at `LOWER_GRIP.reach` from his shoulder, the furthest of the two: the handle's line
    // against the sphere of his reach)
    const from = shoulder.sub(top), mid = from.dot(dir), off2 = from.lengthSq() - mid * mid;
    const within = LOWER_GRIP.reach * LOWER_GRIP.reach - off2;
    const want = within > 0 ? Math.min(SWEEP_HOLD.apart, mid + Math.sqrt(within)) : Math.max(LOWER_GRIP.least, mid);
    lowerAlong += (clamp(want, LOWER_GRIP.least, SWEEP_HOLD.apart) - lowerAlong) * Math.min(1, LOWER_GRIP.ease * dt);
    return lowerAlong;
  };
  const leanBroom = () => {
    broomGrip = 0;
    broomBody.position.y = 0;
    // (its head's face that his hand holds foremost to the wall: half round from it, it was swept with half round)
    stand(broom, { x: BROOM_AT.x - 0.18, z: BROOM_AT.z }, V(BROOM_AT.x + 0.06, 1.42, BROOM_AT.z), BROOM_LEANS, Math.PI);
  };
  const leanPoker = () => stand(poker, { x: POKER_AT.x, z: POKER_AT.z + POKER_FOOT }, V(POKER_AT.x, POKER_HIGH, POKER_AT.z - (KEEPER_TOOLS.inStone ? 0.3 : 0)), POKER_LONG + 0.08, PLACES.poker.facing);
  const leanTool = (tool: 'broom' | 'poker') => (tool === 'broom' ? leanBroom() : leanPoker());
  /** what he has just let go of, its top falling to the wall */
  const leaning = new ToolLeaning();
  // --- the beer running from the tap as he fills a mug: a thin stream, each brew's own colour ---
  const streamShape = shapes.cylinder(0.005, 0.006, 0.12, 8).translate(0, -0.06, 0);
  const streamOf = (color: number, emissive: number): Mesh => {
    const run = new Mesh(streamShape, kit.std({ color, emissive, emissiveIntensity: 0.4, roughness: 0.2 }));
    run.position.set(tap.x, tap.y - 0.025, tap.z);
    run.scale.setScalar(0.001);
    return run;
  };
  const streams: Record<BrewId, Mesh> = {
    ale: streamOf(0xc07a18, 0x3a1c00), cider: streamOf(0xd8c028, 0x3a3000), bitter: streamOf(0x4a0c3c, 0x16021a),
  };
  // --- the mugs: one mesh each for the ledger's six ---
  const ledger = new MugLedger();
  const spills = barSpills(ledger, pad);
  const traces = choreTraces(g, broomBody, poker, BROOM_REACH, POKER_LONG);
  const meshes = ledger.mugs.map(() => buildMug(kit));

  let keeper: Keeper | undefined;
  /** the side his walk now is sent round (`WAY_ROUND`), and how many walks have been sent round one */
  let wayRound = 0, walksRound = 0;
  /** the sweeps he's finished (his broom put back): every other one goes round the swept floor the other way
   *  (`sweep`; counted as the broom leaves his hand: counted as its put back began, one called off and begun again
   *  counted twice, and two rounds running went the same way) */
  let sweepsDone = 0;
  /** his place on the floor (the room's) and his turn, the frame's speed and what his body is asked */
  const me: { x: number; z: number; facing: number; speed: number } = { x: PLACES.tap.x, z: PLACES.tap.z, facing: PLACES.tap.facing, speed: 0 };
  let body: KeeperPose = { speed: 0, bend: 0, crouch: 0, look: null, left: null, right: null };
  /** the steps ahead of him, the one under way and how far in, and the job they make */
  /** his walk's watch: the least of its way left so far, how long it's gone without progress since its last plan and
   *  in all, the plans tried again, and how long since he last looked for a hero in his way (s) */
  const stuck = { bestLeft: Infinity, nearest: Infinity, still: 0, lost: 0, tries: 0, since: 0, left: 0, replanned: false };
  let jumped = '', reaching = 0, plan: Step[] = [], step: Step | null = null, stepT = 0, pace = 0, job = 'attend', route: [number, number][] = [], routeAt = 0, steppingOut = false, lookLength = 0.16, fired = new Set<number>();
  /** the asks for ale waiting (heroes' ids), the mug in his hand, the one he's sliding, the tools he holds */
  const service = new TableService(ledger);
  const asked: { who: string; brew: BrewId; table?: TableOrder }[] = [];
  /** the velocity the brain is taking him to this frame (room m/s), told to his legs (`KeeperPose.goal`) */
  const goalV = { x: 0, z: 0 };
  /** his velocity over the floor (room m/s), moved on towards `goalV` as a hero's body is, pushing and braking
   *  against the ground (entities/movement.ts): the heroes' gait plans his strides by that same motion */
  const vel = { x: 0, z: 0 };
  /** a step's way along (sweeping, the bar wiped as he goes): its velocity this frame */
  const alongV = { x: 0, z: 0 };
  /** mugs a hero has just set down, carried from his hand (room m) to their place, and for how long so far (s) */
  const settling = new Map<number, { from: Vec3; t: number; delivered?: boolean }>();
  let inHand = -1, sliding: { id: number; way: BarWay; t: number; dur: number; for: string } | null = null;
  /** a mug on the bar drawn in across its top under his hand, where it is now (room m) */
  let drawing: { id: number; x: number; z: number } | null = null;
  let attendWiping = 1;
  let holding: 'broom' | 'poker' | null = null, attendFor = 0, saidAt = -99, clock = 0;
  /** whether he's swept a stroke since he took up the broom (his walks between strokes keep the sweep's hold) */
  let swept = false;
  /** whether this frame's pose held the broom as he sweeps (the lab reads it against his carry) */
  let sweepPosed = false;
  const forced: string[] = [];
  let toldAt = 0, guestFrame: KeeperFrame | null = null;
  /** what was last told of him, to whom, and how long ago (s); the ale running now */
  let toldSaid = '', sinceTold = 0, pouring: BrewId | null = null;

  // --- where things are drawn: each mug by the ledger (in his hand his own, in a hero's his model's) ---
  const shelfAt = (slot: number) => V(backX - 0.06, BACK.top + MUG.foot, SHELF_SLOTS[slot]);
  const tubAt = () => V(backX, BACK.top + 0.05, TUB.z);
  // Once Bertram releases a mug, keep drawing that very mesh. The player's
  // rig supplies its grip transform, including the tip at each swallow.
  const grips = new Map<number, Node>();
  const turn = new Quat(), handTurn = new Quat();
  function drawServed(m: Mug, mesh: Node): boolean {
    const order = service.forMug(m.id);
    if (m.place.at !== 'hero' || !order) {
      const old = grips.get(m.id);
      if (old) {
        delete old.userData.tableAt;
        grips.delete(m.id);
      }
      return false;
    }
    const hero = heroById(m.place.who);
    const { x, y, z } = order.spot;
    mesh.position.set(x, y + MUG.foot, z);
    if (!mesh.visible) mesh.visible = true;
    if (mesh.scale.x !== 1) mesh.scale.setScalar(1);
    if (!hero) return true;
    let hand = grips.get(m.id);
    if (!hand) {
      hand = hero.model.root.getObjectByName('mug');
      if (!hand) return true;
      const seat = hero.local ? hero.sitting.pose : hero.remote.sit;
      hand.userData.tableAt = { point: W(x, y + MUG.foot, z), hip: seat?.hip ?? .51 };
      grips.set(m.id, hand);
    }
    const c = hero.casting;
    if (!c?.skill.def.ale) return true;
    const k = c.t / c.dur;
    // Ease through the last few centimetres even on a short-armed hero.
    const share = smooth(clamp(Math.min((k - .09) / .045, (.95 - k) / .06), 0, 1));
    if (share > 0) {
      mesh.position.lerp(room(hand.getWorldPosition(new Vec3())), share);
      mesh.quaternion.slerp(g.getWorldQuaternion(turn).invert().multiply(hand.getWorldQuaternion(handTurn)), share);
    }
    return true;
  }
  function settleFromHand(id: number, delivered = false) {
    settling.set(id, { from: room(meshes[id].getWorldPosition(new Vec3())), t: 0, delivered });
  }
  function drawMug(m: Mug): void {
    const mesh = meshes[m.id];
    setMugBrew(mesh, m.brew ?? 'ale');
    setMugFill(mesh, m.full);
    if (m.id === inHand && keeper) {
      if (!mesh.visible) mesh.visible = true;
      if (mesh.scale.x !== 1) mesh.scale.setScalar(1);
      return;
    }
    if (sliding?.id === m.id) {
      if (!mesh.visible) mesh.visible = true;
      if (mesh.scale.x !== 1) mesh.scale.setScalar(1);
      return;
    }
    if (drawing?.id === m.id) {
      if (!mesh.visible) mesh.visible = true;
      if (mesh.scale.x !== 1) mesh.scale.setScalar(1);
      mesh.position.set(drawing.x, BAR.top + MUG.foot, drawing.z);
      return;
    }
    if (mesh.parent !== g) g.attach(mesh);
    if (mesh.quaternion.x !== 0 || mesh.quaternion.y !== 0 || mesh.quaternion.z !== 0 || mesh.quaternion.w !== 1) {
      mesh.quaternion.identity();
    }
    const p = m.place;
    if (drawServed(m, mesh)) return;
    const shown = p.at !== 'hero' || stillReached(m);
    if (mesh.visible !== shown) mesh.visible = shown;
    const wantScale = shown ? 1 : 0.0001;
    if (mesh.scale.x !== wantScale) mesh.scale.setScalar(wantScale);
    let tx = mesh.position.x, ty = mesh.position.y, tz = mesh.position.z;
    if (p.at === 'shelf') { tx = backX - 0.06; ty = BACK.top + MUG.foot; tz = SHELF_SLOTS[p.slot]; }
    else if (p.at === 'bar') { tx = p.x; ty = BAR.top + MUG.foot; tz = p.z; }
    else if (p.at === 'table') { tx = p.x; ty = p.y + MUG.foot; tz = p.z; }
    else if (p.at === 'tub') { tx = backX; ty = BACK.top + 0.05; tz = TUB.z; }
    // (set down from his hand: carried down to its place over a moment, never shown there at once)
    const settle = settling.get(m.id);
    if (settle && (p.at === 'bar' || p.at === 'table')) {
      // The short final descent finishes while his fingers are still around
      // the cup. The player's own longer set-down keeps its usual timing.
      const k = smooth(Math.min(1, settle.t / (settle.delivered ? .1 : PUT_DOWN.takes)));
      tx = settle.from.x + (tx - settle.from.x) * k;
      ty = settle.from.y + (ty - settle.from.y) * k;
      tz = settle.from.z + (tz - settle.from.z) * k;
      if (k >= 1) settling.delete(m.id);
    } else if (settle) settling.delete(m.id);
    if (mesh.position.x !== tx || mesh.position.y !== ty || mesh.position.z !== tz) mesh.position.set(tx, ty, tz);
  }

  // --- a step's body: his hands and lean, his feet where the step has them ---
  /** a body at rest, a step's pose spread over it */
  const BODY0: KeeperPose = { speed: 0, bend: 0, crouch: 0, look: null, left: null, right: null };
  const ahead = (fwd: number, y: number, side = 0) => {
    const f = me.facing;
    return W(me.x + Math.sin(f) * fwd + Math.cos(f) * side, y, me.z + Math.cos(f) * fwd - Math.sin(f) * side);
  };
  const towards = (from: { x: number; z: number }, to: { x: number; z: number }) => Math.atan2(to.x - from.x, to.z - from.z);
  // (along the bar's whole length behind it: held to the back counter's, a mug near the bar's far end lay at his right
  // and his left hand crossed his belly for it, `lab tavern`)
  const behindBar = (z: number, x: number = PLACES.tap.x): Spot => ({ x, z: clamp(z, BEHIND_BAR_FROM, BAR.to + 0.1), facing: -Math.PI / 2 });
  const mugHold = (at: Vec3): HandGoal => ({ at, held: meshes[inHand], r: MUG.gripR, below: MUG_LOW });
  /** a hand closing round a mug it hasn't taken yet, as it will hold it (at its middle, world) */
  const mugGrip = (at: Vec3): HandGoal => ({ at: at.clone().setY(at.y - MUG_LOW), grip: true, r: MUG.gripR });
  const ragHold = (at: Vec3, dir?: Vec3): HandGoal => ({ at, held: keeper!.rag, r: GRIPS.rag, dir });
  /** the way across him, his rag's along his fist on the cask (world) */
  const acrossHim = () => V(Math.cos(me.facing), 0, -Math.sin(me.facing));
  /** his rag pressed under his palm, his fist over it knuckles forward (its axis across him): wiping */
  /** his rag laid flat under his palm on a top he wipes (`at`, world, the palm's place), its bunch in his fist hidden
   *  meanwhile: held bunched, it went into the top out of sight ("the cloth visible", Kenneth's round 3) */
  // (brought down onto the top from a hand over it as he begins, the cloth spread under his palm once his hand is down
  // on it, and lifted off with it as his hand leaves: shown flat at once where his hand was going, it was on the table
  // before he'd put it there, "he should be the one placing the cloth on the table, not it just appearing", Kenneth's
  // round 5)
  const wiping = (at: Vec3, top: Top, opens = RAG_LAY.opens): HandGoal => {
    // (the canary's wipe past the table left where it reaches)
    const on = KEEPER_WIPES.offTop ? room(at) : onTop(room(at), top);
    on.y = top.y + PAD_UNDER + PAD_ON;
    padWanted = { top, at: W(on.x, on.y, on.z) };
    const handY = on.y + RAG_LAY.high * (1 - smooth(layShare)), hand = W(on.x, handY, on.z);
    // (spread under his hand, pressed on it open and flat, his fingers together, as a hand wipes: its bunch held in a
    // fist on the top, "a clenched fist, on a straight stiff arm", Kenneth's clip of round 7)
    // (open from when it's laid, and kept so while his hand is down, spread or not: shut again whenever the towel was let
    // go, his hand went from a palm's place to a fist's and back, 1.1 m a second where the stroke asks 0.3, and the towel
    // lay spread two frames in five, `lab tavern --looks --moments barWipe`)
    // (and opening as it comes down: from a fist at the top itself, its fingers went 6 cm down into it as they opened,
    // `lab keeperday --parts tasks`)
    if ((padLaid || layShare >= (KEEPER_EDGE.through ? 1 : opens)) && !KEEPER_BAR_WIPE.fist) {
      return { at: W(on.x, handY + PALM_OVER, on.z), flat: KEEPER_BAR_WIPE.edge ? undefined : W(Math.sin(me.facing), 0, Math.cos(me.facing)) };
    }
    // (its bunch in his fist as it rests there, seen as he lays it and lifts it: turned to the top's way, it spun round
    // in his fist as he walked off, `lab tavern`)
    return ragHold(hand);
  };
  /** The bar wiped where the cask lies across it: its towel kept to the cask's foot on the side he's on, and taken up
   *  over the cask to its far side as he passes it, lifted straight up first and set down there (Kenneth's round 8, "his
   *  hand and cloth go in under the barrel", wiped along the bar's length through the cask's drum and its stands). */
  const roundCask = (rag: Vec3): HandGoal => {
    // (over it as his hand comes level with it, not he: his right hand leading, it went up at the cask's near side and
    // waited in the air by his face till he was past, 2.6 s, as if he wiped a window, a reviewer's words on #1689)
    const at = room(rag), level = me.z - Math.sin(me.facing) * WIPE_CROSSES.side;
    const side = Math.sign(level - CASK_AT.z) || 1, edge = CASK_AT.z + side * CASK.keep;
    if (Math.abs(at.z - CASK_AT.z) >= CASK.keep && Math.sign(at.z - CASK_AT.z) === side && !caskCrossing) return wiping(rag, BAR_TOP);
    // (his hand on the cask's other side or over it: taken up and over to this side)
    keeper!.hands(padHands);
    const hand = room(padHands[1]);
    const strays = caskCrossing ? CASK_STRAYS.down : CASK_STRAYS.up;
    const onThis = Math.sign(hand.z - CASK_AT.z) === side && Math.abs(hand.z - CASK_AT.z) >= CASK.keep - strays;
    if (onThis) {
      caskCrossing = false;
      return wiping(W(at.x, at.y, Math.abs(at.z - CASK_AT.z) >= CASK.keep && Math.sign(at.z - CASK_AT.z) === side ? at.z : edge), BAR_TOP);
    }
    caskCrossing = true;
    const over = BAR.top + CASK.over;
    // (up first, then across over the cask's top, then down on its far side: straight across from the bar, his hand
    // went through the drum)
    return ragHold(W(at.x, over, hand.y < over - 0.05 ? hand.z : edge));
  };
  let caskCrossing = false;
  /** whether he's on his last steps to a wait at the bar, his hands free: his rag brought up as he comes, from when his
   *  hand hangs clear of the back counter (brought up from beside it, it came 12 cm through the counter's top) */
  let bringing = false;
  const ragReady = (): boolean => {
    const last = plan[0]?.name === 'attend' && stuck.left < RAG_READY.from && !holding && !KEEPER_EDGE.through;
    if (last && !bringing) {
      keeper!.hands(ragHands);
      bringing = offTop(room(ragHands[1]), BACK_TOP) > RAG_READY.clear;
    }
    bringing = bringing && last;
    return bringing;
  };
  /** what's left of how far short of his work's line he stopped (room m) */
  const onLine = new Vec3();
  /** where he stands to look over the plates' shelf: clear of the kegs lying on their rack against the wall by the
   *  bar's end (Kenneth's round 8, "his right leg and hip inside the barrel that lies against the wall") */
  const platesStand = (): Spot => (KEEPER_ROUTES.shelfAtKegs ? PLACES.plates : { ...PLACES.plates, x: PLATES_X });
  const say = (text: string) => {
    if (clock - saidAt < 1.5) return;
    saidAt = clock;
    const head = W(me.x, 2.15, me.z);
    floatText(head.x, head.y, head.z, text, 'info', '#ffe0a0');
  };

  /** his broom and poker carried as he walks: his hand at his side, the thing angled ahead and out past his leg, its
   *  end clear of the floor (the broom hung straight down before his thigh, its stick through his legs as he walked) */
  /** in his chest's frame (x to his left, y up, z ahead: keeper.ts `HandGoal.carried`), as a hero's weapon is held */
  const onChest = (x: number, y: number, z: number) => new Vec3(x, y, z);
  /** How far out from under his fist the carried broom's foot is (world, m), or none where it hangs straight: kept at
   *  its carrying place by his boot while his hand is still on its way to his side. Stood upright under his hand at once
   *  as he left off sweeping, his hand still before his chest, its handle came down through the thigh he stepped off
   *  with, up to 9.7 cm (`lab tavern`, #1689). */
  const broomAside = (): Vec3 | undefined => {
    if (holding !== 'broom' || KEEPER_BROOM.uprightAtOnce) return undefined;
    const [side, , front] = BROOM_CARRY.at;
    const aside = ahead(front, 0, side).sub(broom.getWorldPosition(new Vec3())).setY(0);
    const off = aside.length(), share = clamp((off - BROOM_HUNG.near) / (BROOM_HUNG.far - BROOM_HUNG.near), 0, 1);
    aside.multiplyScalar(share);
    // (brought in from where the stroke left it: from out before him to his side in a frame, its stick swung 49 to 66
    // degrees, `lab keeperday --parts tasks,sweepoff`)
    const foot = V(0, BROOM_REACH - broomGrip, 0).applyQuaternion(broom.getWorldQuaternion(new Quat())).setY(0);
    const brought = aside.sub(foot), most = BROOM_BROUGHT * frameFor;
    if (brought.length() > most) brought.setLength(most);
    foot.add(brought);
    if (KEEPER_BROOM.acrossKnees) return foot.length() > 0.01 ? foot : undefined;
    const out = broom.getWorldPosition(new Vec3()).add(foot).sub(ahead(0, 0)).setY(0);
    const before_ = out.dot(ahead(1, 0).sub(ahead(0, 0))), aside_ = out.dot(ahead(0, 0, 1).sub(ahead(0, 0)));
    const turned = Math.atan2(before_, aside_), before = smooth(clamp((turned - BROOM_ROUND.from) / (BROOM_ROUND.by - BROOM_ROUND.from), 0, 1));
    const least = lerp(BROOM_ROUND.side, BROOM_ROUND.front, before);
    if (out.length() < least && out.length() > 0.05) foot.add(out.setLength(least - out.length()));
    return foot.length() > 0.01 ? foot : undefined;
  };
  const CARRY = {
    // (upright at his side, its handle's top in his fist by his shoulder and its head just off the floor beside his foot,
    // as a broom is carried: held out before him down to the floor it was a cane, "Thats not how you carry a broom",
    // Kenneth's round 4)
    broom: (): HandGoal => ({
      // (lifted as it's first taken up and swung to his side, then let down there: brought straight across before him,
      // its foot swept through his thigh, `lab tavern`)
      at: onChest(BROOM_CARRY.at[0], BROOM_CARRY.at[1], BROOM_CARRY.at[2]).add(V(0, BROOM_LIFT * Math.max(0, 1 - broomHeldFor / BROOM_LIFT_FOR), 0)),
      held: broom, r: GRIPS.broom, dir: onChest(BROOM_CARRY.dir[0], BROOM_CARRY.dir[1], BROOM_CARRY.dir[2]).normalize(), carried: true,
      // (straight down wherever its foot clears the floor, tipped out only as far as it must where it wouldn't)
      floor: { reach: BROOM_REACH - broomGrip, level: W(0, 0, 0).y + BROOM_CLEAR, touch: false, aside: broomAside() }, swings: broomHeldFor < BROOM_LIFT_FOR,
    }),
    // (straight ahead by the chimney, `out` past his leg as he walks)
    poker: (out = -0.15): HandGoal => {
      // (hung steep by the way he faces, never his chest's: as he straightened up from the fire a stick that near straight
      // down went from pointing ahead of him to behind him, and its hook 196 degrees round in half a second)
      const inHandAt = g.worldToLocal(poker.getWorldPosition(new Vec3())).z - CHIMNEY.face;
      const lean = clamp((inHandAt - POKER_STEEP.clear) / POKER_LONG, 0.01, POKER_STEEP.ahead);
      // (always leant the same way, only more or less: leant ahead one moment and aside the next, its hook turned with it)
      const hung = ahead(lean, -0.9, -0.6 * lean).sub(ahead(0, 0, 0)).normalize();
      if (keeper) hung.applyQuaternion(keeper.joints.chest.getWorldQuaternion(_chestQ).invert());
      const steep = pokerSteep(), dir = onChest(out, POKER_HOLD.dir[0], POKER_HOLD.dir[1]).normalize().lerp(hung, steep).normalize();
      // (a little further out from his thigh as it hangs down past it, and no further than a bent arm reaches: 4 cm past
      // his arm's end, his fist landed up to 20 cm off, any way round it, and the poker in his thigh)
      const [side, high, front] = POKER_HOLD.at;
      return { at: onChest(side - POKER_HOLD.out * steep, high, front + POKER_HOLD.hung * steep), held: poker, r: POKER_HANDLE.r, dir, carried: true, hooked: true };
    },
    // (a mug at his left side, his forearm forward from the elbow: held before his belly, his forearm went through it,
    // "cup and arm goes through the body")
    // (before him a little to his left: at his side, his elbow brushed the bar walking behind it)
    // (carried a little higher, his elbow clear over the back counter's top walking the aisle: at 24 cm under his chest
    // joint his elbow hung at the top's height and went 3 cm into it, `lab tavern`)
    mug: (): HandGoal => ({ ...mugHold(onChest(0.17, -0.12 + (KEEPER_STEADY.shake ? 0.01 * (Math.floor(clock * 60) % 2 ? 1 : -1) : 0), 0.3)), carried: true, levelMug: true }),
  };

  /** The poker drawn out of the fire to his side before he turns (its end swung through the chimney's side else). */
  const drawOutPoker = (): Step =>
    ({ name: 'draw out poker', spot: PLACES.hearth, dur: POKER_OUT.takes, pose: () => ({ right: CARRY.poker(0) }) });
  /** how steeply the poker hangs from his hand where he is (0 as he walks the room, 1 before the chimney's stone) */
  const pokerSteep = (): number => {
    if (me.x < CHIMNEY.x0 - POKER_STEEP.beside || me.x > CHIMNEY.x1 + POKER_STEEP.beside) return 0;
    return 1 - smooth(clamp((me.z - CHIMNEY.face - POKER_STEEP.at) / (POKER_STEEP.from - POKER_STEEP.at), 0, 1));
  };
  // --- his steps ---
  const walkTo = (spot: Spot, name = 'walk'): Step => ({ name, spot, walk: true, dur: 0 });
  /** Mug `id` taken up in his left hand, if it's still where he went for it (`from`); else his job given up, to be
   *  thought again: handed to a hero or moved meanwhile, he took it from the hero's hand (`lab tavern`'s every mug
   *  out). */
  const takeUp = (id: number, from: readonly string[], set?: { full?: number; dirty?: boolean; brew?: BrewId }): void => {
    if (!from.includes(ledger.get(id).place.at) || inHand >= 0) {
      plan = [];
      step = null;
      return;
    }
    const empty = service.forMug(id);
    if (empty && ledger.get(id).dirty) service.release(empty.who);
    inHand = id;
    keeper!.carry('left', meshes[id]);
    ledger.move(id, { at: 'keeper' }, set);
  };
  /** a mug taken from the back counter (empty) */
  const takeFromShelf = (id: number, brew: BrewId): Step[] => {
    const slot = (ledger.get(id).place as { slot: number }).slot;
    const spot: Spot = { x: PLACES.mugs.x, z: SHELF_SLOTS[slot], facing: Math.PI / 2 };
    return [walkTo(spot), {
      name: 'take', spot, dur: TASK.take,
      pose: (k) => ({ ...toShelf(k), look: W(...shelfAt(slot).toArray()), left: inHand === id ? mugHold(shelfAt(slot).clone().setY(BACK.top + MUG.foot + 0.12 * smooth(k * 2 - 1)).applyMatrix4(g.matrixWorld)) : mugGrip(W(...shelfAt(slot).toArray())) }),
      at: [[0.5, () => takeUp(id, ['shelf'], { full: 0, dirty: false, brew })]],
      reachFor: () => W(...shelfAt(slot).toArray()),
    }];
  };
  /** a mug's hold with his elbow down, as it's filled and then set on the bar: raised between the two, his hand came
   *  2 cm behind the mug as he let it go */
  const atTap = (hold: HandGoal): HandGoal => ({ ...hold, elbowLow: TAP_ELBOW.mug > 0, elbowOut: TAP_ELBOW.mug });
  /** where he stands to pour: the cask's tap just at his left before him, so his right hand meets its handle without
   *  crossing his body (stood at his serving spot, the tap at his side, his right forearm went through his chest) */
  const pourAt: Spot = { ...PLACES.tap, z: tap.z - 0.12 };
  /** where his right fist closes on the tap's lever, and that hand there */
  const leverAt = () => W(tap.x + 0.01, tap.y + 0.012 + TAP_LEVER.held, tap.z);
  const onLever = (): HandGoal => ({ at: leverAt(), grip: true, r: TAP_LEVER.r, elbowLow: true, elbowOut: TAP_ELBOW.out });
  /** that hand on its way to it as he walks up: open, short of it on his own side, till he stands square to it (closed on
   *  it as he still turned, the lever lay further across his palm than a fist goes round, his thumb through it) */
  const toLever = (left = 1): HandGoal => ({
    ...onLever(), at: W(tap.x + 0.01 + TAP_LEVER.short * left, tap.y + 0.012 + TAP_LEVER.held, tap.z), open: left > 0.2,
  });
  const pour = (id: number, hero: string, brew: BrewId, order?: TableOrder): Step[] => {
    const atTheTap = (): Partial<KeeperPose> => ({
      bend: 0.1, look: W(tap.x, tap.y - 0.1, tap.z), left: atTap(mugHold(W(tap.x, tap.y - 0.05 - MUG.up, tap.z))), right: onLever(),
    });
    // (his hand on the lever before the ale runs: sent there as it began, it came to it as the mug was full. It sets
    // out over his last stride to the tap, and the ale waits for it)
    const ontoLever = (k: number): Partial<KeeperPose> => ({ ...atTheTap(), right: toLever(1 - smooth(clamp(k / TAP_LEVER.on, 0, 1))) });
    const open: Step = { name: REACH_TAP, spot: pourAt, dur: TASK.reachTap, pose: ontoLever, at: [[0.5, () => {}]], reachFor: leverAt, reachWith: 'right' };
    const fill: Step = {
      name: 'pour', spot: pourAt, dur: TASK.pour,
      pose: (k) => {
        const filling = clamp((k - 0.15) / 0.7, 0, 1);
        ledger.pour(id, brew);
        ledger.fill(id, filling);
        pouring = k > 0.15 && k < 0.85 ? brew : null;
        streams[brew].scale.setScalar(pouring ? 1 : 0.001);
        if (order && k >= .85) return { left: CARRY.mug() };
        return atTheTap();
      },
      at: [[0.15, () => sfx.alePour(TASK.pour * 0.7)], [0.9, () => { pouring = null; streams[brew].scale.setScalar(0.001); }]],
    };
    const slide: Step = {
      name: 'slide', spot: pourAt, dur: TASK.slide,
      pose: (k) => {
        const set = V(near - 0.1, BAR.top + MUG.foot, me.z);
        if (k < 0.35) return { bend: 0.2, look: W(...set.toArray()), left: atTap(mugHold(W(...set.toArray()))) };
        // (never ahead of the mug: slid far, it's still being shoved off as his arm runs out)
        const pushed = sliding ? Math.min(0.45 * smooth((k - 0.35) / 0.4), slidShare(Math.min(1, sliding.t / sliding.dur))) : 0;
        const push = sliding ? sliding.way.at(pushed) : set;
        // (his open hand behind it only as far across his front as his left arm reaches without crossing his chest, the
        // mug gliding on alone: followed all the way to a hero at his right, his forearm went into his chest, `lab tavern`)
        // (over the bar's top, its fingers in a C still from the mug's handle: opened straight behind it, their tips went
        // 2.5 to 3.5 cm into the bar)
        // (and higher the further to his left it goes: his arm reaching out there, his hand hangs 4 cm under its place)
        const up = 0.045 + 0.04 * clamp((push.z - me.z) / 0.5, 0, 1);
        // (slowing to its furthest as the mug runs on out of it: stopped short at 8 cm, his hand lay at his belly and the
        // mug seemed to go by itself, the last pose review of #1689)
        const over = me.z - push.z;
        const hand = V(push.x + 0.1, push.y + up, over > 0 ? me.z - PUSH_ACROSS * (1 - Math.exp(-over / PUSH_ACROSS)) : push.z);
        return { bend: 0.35 * smooth(Math.min(1, k * 2)), look: W(...push.toArray()), left: { at: W(...hand.toArray()), cup: true } };
      },
      at: [[0.35, () => {
        // (set down on the bar: from here his open hand pushes it, and it glides on to the bar's front before the hero)
        const towardsHero = heroById(hero), z = clamp(towardsHero?.pos.z ?? me.z, BAR.from + 0.2, BAR.to - 0.15);
        const x = BAR.x - BAR.half + REST_IN;
        const to = V(x, BAR.top + MUG.foot, standsOnBar(x, z, onBarNow(id)));
        keeper!.drop(meshes[id], g);
        inHand = -1;
        ledger.move(id, { at: 'bar', x: to.x, z: to.z }, { full: 1, for: hero });
        const from = V(near - 0.1, BAR.top + MUG.foot, me.z);
        const way = wayOnBar(from, to, onBarNow(id));
        sliding = { id, way, t: 0, dur: slideTime(way.long, TASK.slide * 0.4 + GLIDE), for: hero };
        sfx.mugSlide(sliding.dur);
      }]],
    };
    if (!order) return [walkTo(pourAt), open, fill, slide];
    order.id = id;
    return [walkTo(pourAt), open, fill, ...collect(id, order)];
  };
  /** where the mugs but this one stand on the bar */
  const onBarNow = (but: number) => ledger.mugs.flatMap(({ id, place }) => (id !== but && place.at === 'bar' ? [{ x: place.x, z: place.z }] : []));
  /** a left mug taken up from the bar or a table */
  const collect = (id: number, delivery?: TableOrder): Step[] => {
    const p0 = delivery ? { at: 'table', ...delivery.spot } : ledger.get(id).place as { at: string; x: number; z: number; y?: number };
    const onBar = p0.at === 'bar';
    // (on the bar, stood a hand's width along it so the mug is at his left hand: square behind it, his left forearm
    // crossed his belly to take it, `lab tavern`)
    const spot: Spot = onBar ? behindBar(p0.z - MUG_ASIDE, REACH_X) : KEEPER_PICKUP.intoTable ? { ...PLACES.longTable, x: p0.x, z: p0.z } : tableStand(p0.x, p0.z);
    // Keep the actual pickup point (including a mug drawn in along the bar). Once in his hand
    // the ledger only says 'keeper', so it no longer supplies coordinates for the lift.
    let pickup = p0;
    const where = () => {
      const p = ledger.get(id).place;
      if (p.at === 'bar' || p.at === 'table') pickup = p;
      return V(pickup.x, (onBar ? BAR.top : pickup.y ?? 0.76) + MUG.foot, pickup.z);
    };
    // (from a table, bent as far as the mug's reach asks and no further, his free hand braced on the table's edge where he
    // leans in: bent 0.6 whatever the reach, his free arm hung out limp with its palm turned out, from Victor's review)
    const reach = Math.hypot(p0.x - spot.x, p0.z - spot.z);
    const top = onBar ? null : nearestTop(p0.x, p0.z).top;
    const atSeats = top?.name === 'partyTable';
    // (his free hand on the table's edge whenever he bends over one: left to hang as his trunk bent, it hung out before
    // his thigh with its palm turned out, Victor's review of #1062)
    const braceAt = ((): { x: number; z: number; nx: number; nz: number; y: number } | null => {
      if (!top || KEEPER_PICKUP.pickBentOver) return null;
      // (the table's edge before his right side, a hand in from it, laid flat on its top, its fingers into the table,
      // well out to his right of the hand that reaches: a fist a forearm's width beside it, both hands read as going
      // to the mug together, from review of round 9's pictures; Kenneth: "He can lean on his hand to pick it up")
      const right = { x: -Math.cos(spot.facing), z: Math.sin(spot.facing) };
      const aside = KEEPER_PICKUP.braceFist ? 0.25 : BRACE_OUT;
      const e = edgeNear(top, spot.x + right.x * aside, spot.z + right.z * aside);
      const x = e.x - e.nx * 0.08, z = e.z - e.nz * 0.08;
      // (only where it lies out to his right: at a round table its edge nearest his right side came round before his
      // middle, and his right forearm went across his belly to it, 3.3 cm in, `lab tavern`)
      if ((x - spot.x) * right.x + (z - spot.z) * right.z < BRACE_ASIDE) return null;
      // (nor beside the mug: round a round table's edge his planted hand came to 19 cm from the reaching one)
      if (!KEEPER_PICKUP.braceFist && Math.hypot(x - p0.x, z - p0.z) < BRACE_FROM_MUG) return null;
      return { x, z, nx: e.nx, nz: e.nz, y: top.top };
    })();
    // (bent as far as the mug's reach asks, and, leaning on a hand, as far as that hand's reach asks: over a bench his
    // trunk bent for the mug alone, his planted hand hung 8 to 33 cm over the table, `lab tavern --parts pickups`;
    // stood beyond a bench's middle, the edge 0.9 m off, his trunk goes over some 70 degrees, as a man leans across one.
    // Laid on the bench's seat there instead, his hand hung 28 cm over it, a crouch he never makes)
    const leanOn = braceAt && !KEEPER_PICKUP.braceFist ? Math.hypot(braceAt.x - spot.x, braceAt.z - spot.z) : 0;
    const shift = top?.hx && leanOn ? clamp(reach - BENCH_REACH.easy, 0, BENCH_REACH.shift) : 0;
    const bend = onBar || KEEPER_PICKUP.pickBentOver ? (onBar ? 0.2 : 0.6)
      : Math.max(lerp(PICK_BEND.least, PICK_BEND.most, smooth(clamp((reach - PICK_BEND.from) / (PICK_BEND.to - PICK_BEND.from), 0, 1))),
        leanOn ? lerp(BRACE_BEND.least, BRACE_BEND.most, smooth(clamp((leanOn - BRACE_BEND.from) / (BRACE_BEND.to - BRACE_BEND.from), 0, 1))) : 0);
    const brace = (): HandGoal | null => {
      if (!braceAt) return null;
      const { x, z, nx, nz, y } = braceAt;
      if (KEEPER_PICKUP.braceFist) return { at: W(x, y + 0.03, z) };
      const palm = W(x, y + BRACE_PALM, z);
      return { at: palm, flat: W(x - nx, y + BRACE_PALM, z - nz).sub(palm) };
    };
    return [...(onBar ? [] : walkOut(spot)), walkTo(spot), ...(onBar ? drawIn(id, spot) : []), {
      // He arrives carrying the full mug. Coming back empty-handed, allow
      // the swinging arm time to lift over the rim before closing his grip.
      name: delivery ? 'deliver' : 'collect', spot, dur: delivery ? .74 : atSeats ? .92 : shift ? BENCH_REACH.duration : TASK.collect,
      pose: (k) => {
        const back = smooth(clamp((k - 0.55) / 0.45, 0, 1));
        // Finish the shift before take-up so both hands can settle as his chest comes to rest.
        const weightForward = shift * smooth(clamp((k - 0.04) / 0.3, 0, 1)) * (1 - back);
        const at = W(...where().toArray());
        // (his elbow down by his side, his forearm coming in level: out to the side, it sloped so steeply down to the
        // table that his wrist folded 39 degrees to the thumb round the mug, `lab keeperday --parts takes`; and stood at
        // a table, it was up at his shoulder's height, the forearm hung plumb from it)
        const elbow = { elbowLow: !!PICK_BEND.low, elbowOut: PICK_BEND.elbow };
        if (atSeats) {
          // Start the lean before the wrist descends. The hand follows on its
          // own spring, so lead the target and shift weight over planted feet.
          const out = smooth(clamp((k - .5) / .5, 0, 1));
          const lean = smooth(clamp(k / .22, 0, 1)) * (1 - out);
          const away = 1 - smooth(clamp(k / .32, 0, 1)) + out;
          const grip = at.clone().lerp(ahead(.3, 1.16, .17), away);
          // Give his knuckles room to roll open above the rim after releasing the handle.
          // For pickup, target the handle itself. An elevated target makes him
          // shuffle toward the guest while waiting to close his grip.
          grip.y += .045 * Math.sin(Math.PI * away);
          if (delivery) grip.y += (inHand === id ? .006 : .026) * (1 - away);
          const left = inHand === id ? { ...mugHold(grip), ...elbow } : delivery && k > .61
            ? { at: grip, cup: true, ...elbow } : { ...mugGrip(grip), ...elbow };
          return { bend: PICK_BEND.over * lean, crouch: PICK_BEND.seats * lean, weightForward: .08 * lean, look: at, left };
        }
        const up = delivery ? 1 - k : k;
        const lift = at.clone().add(V(0, 0.15 * smooth(clamp(up * 2 - 1, 0, 1)), 0));
        if (shift && back > 0) lift.lerp(ahead(0.34, 1.16, 0.17), back);
        const left = { ...(inHand === id ? mugHold(lift) : mugGrip(at)), ...(onBar ? {} : elbow) };
        // Keep enough bend to lay the palm flat even when both legs straighten together.
        const leaning = shift ? (bend - weightForward * 1.1) * (1 - back) : bend;
        return { bend: leaning, crouch: onBar || shift ? 0 : PICK_BEND.crouch * (1 - back), weightForward, look: at, left, right: shift && k > 0.72 ? null : brace() };
      },
      at: [[0.5, () => {
        if (!delivery) return takeUp(id, ['bar', 'table']);
        // If the guest left mid-walk, finish lowering the mug before clearing it.
        const present = service.forHero(delivery.who) === delivery;
        keeper!.drop(meshes[id], g);
        inHand = -1;
        settleFromHand(id, true);
        ledger.move(id, { at: 'table', ...delivery.spot },
          { full: present ? 1 : .03, for: present ? delivery.who : undefined, dirty: !present, held: false });
        sfx.mugSlide(.15);
      }]],
      reachFor: () => W(...where().toArray()),
    }, ...(onBar ? [] : walkBack())];
  };
  /** A mug at the bar's far side drawn in across its top to his edge of it under his cupped hand, before he takes it
   *  up: reached for where it stood, his near-straight arm lay on the bar's edge (`lab tavern`), as no barkeep's does. */
  const drawIn = (id: number, spot: Spot): Step[] => {
    const p = ledger.get(id).place as { x: number; z: number };
    // (drawn in to his edge of the bar and along it to his left hand: a mug past where he can stand along the bar
    // comes along it to him)
    const to = BAR.x + BAR.half - DRAWN_IN, toZ = spot.z + MUG_ASIDE;
    if (p.x > to - 0.05 && Math.abs(p.z - toZ) < 0.05) return [];
    const [reached, drawn] = DRAW_IN;
    let way: BarWay | null = null;
    // (only while it still stands where it was planned: taken by a hero meanwhile, or moved, it's left be)
    const standing = () => {
      const now = ledger.get(id).place;
      return now.at === 'bar' && Math.abs(now.x - p.x) < 0.01 && Math.abs(now.z - p.z) < 0.01;
    };
    return [{
      name: 'draw in', spot, dur: TASK.drawIn,
      pose: (k) => {
        // (gone from where it stood meanwhile: his hand rests on the bar's edge before him for what's left of the
        // step; left with no goal there, his arm drifted into his belly, `lab tavern`)
        if (!standing()) {
          drawing = null;
          return { ...BODY0, left: { at: W(BAR.x + BAR.half - 0.05, BAR.top + 0.03, me.z + 0.12) } };
        }
        const drawnShare = smooth(clamp((k - reached) / (drawn - reached), 0, 1));
        way ??= wayOnBar(V(p.x, BAR.top + MUG.foot, p.z), V(to, BAR.top + MUG.foot, toZ), onBarNow(id));
        const { x, z } = way.at(drawnShare);
        if (k >= reached) drawing = { id, x, z };
        // (taken round its body as he'll lift it, and drawn in so: a hand cupped over it turned over as it closed,
        // "no flipping", Kenneth's round 3)
        // (reached for over the bar's top, coming down onto it: sent straight to it from his side, his hand rose past
        // his belly and his forearm folded across it, `lab tavern`)
        const over = REACH_OVER * (1 - smooth(clamp(k / reached, 0, 1)));
        return { ...BODY0, bend: 0.1, look: W(x, BAR.top, z), left: mugGrip(W(x, BAR.top + MUG.foot + over, z)) };
      },
      at: [[1, () => {
        if (drawing?.id === id && standing()) ledger.move(id, { at: 'bar', x: to, z: toZ });
        drawing = null;
      }]],
    }];
  };
  /** washed in the tub and dried */
  const washAndDry = (id: number): Step[] => [walkTo(PLACES.tub), {
    name: 'wash', spot: PLACES.tub, dur: TASK.wash,
    pose: (k, t) => washPose(k, t),
    at: [[0.95, () => ledger.move(id, { at: 'keeper' }, { dirty: false, full: 0 })]],
  }, {
    name: 'dry', spot: PLACES.tub, dur: TASK.dry,
    pose: (_k, t) => {
      const held = ahead(0.36, 1.12, 0.05), rub = Math.sin(t * 5), side = -0.7 + 0.5 * rub, reach = MUG.rimR + 0.026;
      return { bend: 0.1, look: held, left: mugHold(held), right: ragHold(held.clone().add(new Vec3(Math.sin(side) * reach, 0.03 * Math.sin(t * 2.4), -Math.cos(side) * reach).applyAxisAngle(V(0, 1, 0), me.facing))) };
    },
  }];
  /** A mug washed in the tub (`k` the share of the step, `t` its time): lowered into the water, scrubbed inside with
   *  his rag, his wrist turning, while his other hand turns the mug; rinsed with two dips, and shaken off over the tub.
   *  From play: "the washing animation of the cup can be improved". */
  function washPose(k: number, t: number): KeeperPose {
    const over = tubAt().add(V(-0.04, 0.12, 0)), inWater = tubAt().add(V(-0.02, WASH_HIGH, 0));
    const look = W(...tubAt().toArray());
    const [dipIn, scrubTo, rinseTo] = WASH;
    if (k < dipIn) {
      const at = over.clone().lerp(inWater, smooth(k / dipIn));
      return { ...BODY0, bend: 0.35, look, left: mugHold(W(...at.toArray())), right: null };
    }
    stirred = 1;
    if (G.arena.room === 'tavern' && Math.random() < 0.3) bubble();
    if (k < scrubTo) {
      // (the mug held up out of the water, its mouth to him, turned in his hand; the rag worked round inside its rim)
      const held = inWater.clone().add(V(0, 0.05, 0)), spin = (k - dipIn) * 14, a = t * 9;
      const mouth = held.clone().add(V(0, MUG.up - 0.025, 0));
      const rag = mouth.add(V(0.014 * Math.cos(a), 0.006 * Math.sin(a * 2), 0.014 * Math.sin(a)));
      return { ...BODY0, bend: 0.35, look, left: { ...mugHold(W(...held.toArray())), spin }, right: ragHold(W(...rag.toArray()), V(0, -1, 0)) };
    }
    if (k < rinseTo) {
      const dips = Math.abs(Math.sin(((k - scrubTo) / (rinseTo - scrubTo)) * Math.PI * 2));
      const at = inWater.clone().add(V(0, 0.08 * (1 - dips), 0));
      if (dips < 0.5) drip(at, 0.25);
      return { ...BODY0, bend: 0.35, look, left: mugHold(W(...at.toArray())), right: null };
    }
    // (shaken off over the tub: short quick shakes, a few centimetres)
    const shake = 0.025 * Math.sin(t * 40) * (1 - smooth((k - rinseTo) / (1 - rinseTo)));
    const at = over.clone().add(V(0, shake, 0));
    drip(at, 0.5);
    return { ...BODY0, bend: 0.3, look, left: mugHold(W(...at.toArray())), right: null };
  }
  /** A soap bubble rising off the tub's water and bursting, as he scrubs: only while the tavern is shown. */
  function bubble(): void {
    const a = Math.random() * Math.PI * 2, r = Math.random() * TUB.r * 0.8;
    const w = W(backX + Math.cos(a) * r, BACK.top + TUB.water + 0.01, TUB.z + Math.sin(a) * r);
    particles.smoke.spawn({
      x: w.x, y: w.y, z: w.z, vx: (Math.random() - 0.5) * 0.05, vy: 0.08 + Math.random() * 0.08, vz: (Math.random() - 0.5) * 0.05,
      life: 0.7 + Math.random() * 0.5, size: 0.008 + Math.random() * 0.01, sizeEnd: 0.016, color: col(0xf0f6f8, 0.7), colorEnd: col(0xd8e8f0, 0.2), gravity: 0, drag: 0.5,
    });
  }
  /** A drop of water off the mug at `at` (room), falling back into the tub, now and then (`chance` a frame): only while
   *  the tavern is shown. */
  function drip(at: Vec3, chance: number): void {
    if (G.arena.room !== 'tavern' || Math.random() > chance) return;
    const w = W(at.x + (Math.random() - 0.5) * 0.06, at.y - 0.06, at.z + (Math.random() - 0.5) * 0.06);
    particles.smoke.spawn({
      x: w.x, y: w.y, z: w.z, vx: (Math.random() - 0.5) * 0.3, vy: 0.2 + Math.random() * 0.3, vz: (Math.random() - 0.5) * 0.3,
      life: 0.45, size: 0.012, sizeEnd: 0.008, color: col(0xb8d0e0, 0.9), colorEnd: col(0x90a8b8, 0.4), gravity: 6, drag: 0.1,
    });
  }
  /** stood back with the clean ones */
  const shelve = (id: number): Step[] => {
    const slot = Math.max(0, ledger.freeSlot());
    const spot: Spot = { x: PLACES.mugs.x, z: SHELF_SLOTS[slot], facing: Math.PI / 2 };
    return [walkTo(spot), {
      name: 'shelve', spot, dur: TASK.shelve,
      pose: (k) => ({ ...toShelf(k), look: W(...shelfAt(slot).toArray()), left: inHand === id ? mugHold(W(...shelfAt(slot).toArray()).add(V(0, 0.1 * (1 - smooth(k * 2)), 0))) : { at: W(...shelfAt(slot).toArray()).add(V(-LET_GO.back, LET_GO.up, 0)), cup: !!LET_GO.cup } }),
      at: [[0.5, () => { keeper!.drop(meshes[id], g); inHand = -1; ledger.move(id, { at: 'shelf', slot }, { full: 0, dirty: false }); }]],
      reachFor: () => W(...shelfAt(slot).toArray()),
    }];
  };
  /** his way about the room: every walk is planned from wherever he is (tavernNav.ts), so there's nothing to walk out
   *  by or back by before it (his ways were fixed points joined by straight lines: "it seems like he is following just
   *  1 path") */
  const walkOut = (_to: Spot): Step[] => [];
  const walkBack = (): Step[] => [];
  /** the room as he may walk it: its stools, tables, benches and barrels, the bar and the back counter (made once,
   *  as he first walks: everything in the room is built by then) */
  let navMade: TavernNav | null = null;
  /** the seats on his own floor: a lodger's stool over the bar held him where he stood behind it, never to wipe it */
  const ownSeats = () => b.seats.filter((seat) => !seat.circles.some((c) => c.aloft));
  let navWall = false, navBenches = false;
  const nav = (): TavernNav => {
    // (made again as the canary's wall comes or goes)
    if (navMade && navWall === KEEPER_STUCK.wall && navBenches === KEEPER_PICKUP.benchMiddles) return navMade;
    navWall = KEEPER_STUCK.wall;
    navBenches = KEEPER_PICKUP.benchMiddles;
    // (his middle further from the bar than `keepOut` holds it, as his elbows swing walking past its top's edge: 5 cm
    // into it at 0.28; the back counter is under them)
    const boxes: NavBox[] = COUNTERS.map((c, i) => ({ x0: c.x0, x1: c.x1, z0: c.z0, z1: c.z1, keep: i === 0 ? 0.36 : 0.31 }));
    // (the long table's top as a box, kept off a little further than `keepOut` keeps him: a way planned where he's
    // pushed back each frame is one he never walks to its end)
    for (const t of TABLE_TOPS) if (t.hx !== undefined) boxes.push({ x0: t.x - t.hx, x1: t.x + t.hx!, z0: t.z - t.hz!, z1: t.z + t.hz!, keep: TABLE_WALK });
    if (KEEPER_STUCK.wall) boxes.push({ ...stuckWall(), keep: HIPS_HALF + 0.03 });
    // (the kegs' rack and the bottles' shelves by their footprints: by the circles that keep a hero off them, the rack's
    // reach 50 cm past its end, and his lane behind the bar stopped 33 cm short of the mugs at the back counter's end)
    boxes.push({ ...KEG_RACK, keep: RACK_WALK }, { ...BOTTLE_SHELVES, keep: SHELF_WALK });
    // (each bench by its footprint, the box round it as turned: by the one circle round its middle, his way back from
    // the long table cut a bench's end and his knee went 10 cm into it, Kenneth's round 9, `lab tavern --parts pickups`)
    for (const bench of benchFootprints()) boxes.push({ ...benchBox(bench), keep: BENCH_WALK });
    // (and the stair by the box it fills: by its side's thin circles alone, his apron and knee went 12 cm into it)
    const { stair } = TAVERN_LOFT;
    boxes.push({ x0: -HOUSES.tavern.half[0], x1: stair.x1, z0: stair.head, z1: stair.foot, keep: STAIR_WALK });
    const inBox = (o: { x: number; z: number }) => boxes.some((bx) => o.x >= bx.x0 && o.x <= bx.x1 && o.z >= bx.z0 && o.z <= bx.z1);
    const circles = [
      // (none of the floor over his head: its beds and rails stood in his way behind the bar, and he never wiped it)
      ...b.obstacles.filter((o) => !o.aloft && !inBox(o)),
      // (the round tables' tops, beside what the room's obstacles have of them)
      ...TABLE_TOPS.filter((t) => t.r !== undefined).map((t) => ({ x: t.x, z: t.z, r: t.r! + TABLE_WALK - 0.26, h: t.top })),
      // (a stool's a little wider, its legs splayed past its seat: set off past one as he still turned, his knee went
      // 9 cm into its legs, Kenneth's round 8; every seat grown so, benches too, his ways to the long and party tables
      // closed)
      ...ownSeats().flatMap((seat) => ownCircles(seat).map((c) => (onOneSpot(seat) ? { ...c, r: c.r + STOOL_FEET } : c))),
      // (round their splayed feet and a stride's swing: round their seats alone, walking past one his ankle went 16 cm
      // into its legs, Kenneth's round 8, `lab tavern`)
      ...BAR_STOOLS.map((z) => ({ x: BAR_STOOL_X, z, r: BAR_STOOL_KEEP, h: BAR_STOOL_HIGH })),
    ];
    navMade = new TavernNav(HOUSES.tavern.half, circles, boxes);
    return navMade;
  };
  /** `p` pushed out of the bar, the back counter and the tables, grown by his hips' half width, to the nearest edge:
   *  whatever way he's sent, he never walks inside one (from Victor's review: "him walking inside the counter
   *  sometimes"; walked straight to the broom from the room, he went through the bar) */
  const keepOut = (p: { x: number; z: number }): void => {
    for (const b of COUNTERS) {
      const x0 = b.x0 - b.keep, x1 = b.x1 + b.keep, z0 = b.z0 - b.keep, z1 = b.z1 + b.keep;
      if (p.x <= x0 || p.x >= x1 || p.z <= z0 || p.z >= z1) continue;
      // (round its corner as his way is planned, `TavernNav.room`: kept off a square one, he caught on the back
      // counter's corner with a hero by it and slid along it sideways, his ankles 4.3 cm apart, `lab keeperday`)
      const cx = p.x - clamp(p.x, b.x0, b.x1), cz = p.z - clamp(p.z, b.z0, b.z1), off = Math.hypot(cx, cz);
      if (cx && cz) {
        if (off < b.keep) { p.x += cx * (b.keep / off - 1); p.z += cz * (b.keep / off - 1); }
        continue;
      }
      const out = [p.x - x0, x1 - p.x, p.z - z0, z1 - p.z], least = Math.min(...out);
      if (least === out[0]) p.x = x0; else if (least === out[1]) p.x = x1; else if (least === out[2]) p.z = z0; else p.z = z1;
    }
    // (each table's top as it's drawn: a circle of its reach round its middle, he stood in the long table's ends)
    // (the canary's walk into a table's top let be)
    if (!KEEPER_PICKUP.intoTable) for (const t of TABLE_TOPS) keepOffTop(t, p, TABLE_KEEP);
    // (and every stool, round its legs' splayed feet and his knee's swing: his ways keep off them, but set off at a pace
    // with his heading still coming round, he curved through one, his knee 10 cm into its legs, Kenneth's round 8)
    if (!KEEPER_ROUTES.cutCorners) {
      for (const c of stoolMiddles()) {
        const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz);
        if (d >= STOOL_BODY || d < 1e-6) continue;
        p.x = c.x + (dx / d) * STOOL_BODY;
        p.z = c.z + (dz / d) * STOOL_BODY;
      }
    }
    // His walk can round off a planned corner or pivot towards the stool.
    // Leave room for the seated guest's arms throughout that turn.
    const t = TABLES.partyTable;
    if (Math.hypot(p.x - t.x, p.z - t.z) < 2.2) for (const c of seatedGuests()) {
      const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz);
      if (d >= GUEST_SPACE || d < 1e-6) continue;
      p.x = c.x + dx / d * GUEST_SPACE;
      p.z = c.z + dz / d * GUEST_SPACE;
    }
    if (KEEPER_STUCK.wall) {
      const w = stuckWall();
      if (p.x > w.x0 - HIPS_HALF && p.x < w.x1 + HIPS_HALF && p.z > w.z0 - HIPS_HALF && p.z < w.z1 + HIPS_HALF) p.z = p.z - w.z0 < w.z1 - p.z ? w.z0 - HIPS_HALF : w.z1 + HIPS_HALF;
    }
  };
  /** `spot` moved back out of the bar, the back counter and the tables to `BODY_CLEAR` from them, as he'd stand */
  const clearOf = (spot: Spot): Spot => {
    let { x, z } = spot;
    const behind = x > BAR.x && z < BAR.to + 0.3;
    if (behind) x = clamp(x, BAR.x + BAR.half + BODY_CLEAR, BACK.front - BODY_CLEAR);
    const at = { x, z };
    for (const t of TABLE_TOPS) keepOffTop(t, at, BODY_CLEAR);
    // (and off the stools and benches round them: stood at a table's side he leans over the bench, never into it)
    // (a stool by its legs' splay and his knee's swing as he turns to walk off: stepped in 17 cm, then 27, off its seat for a
    // mug at the party table, his knee went 0.9 cm into it as he turned, `lab tavern --parts pickups`)
    for (const c of seatCircles()) {
      const dx = at.x - c.x, dz = at.z - c.z, d = Math.hypot(dx, dz), least = c.r + (c.stool ? STOOL_KEEP : SEAT_KEEP);
      if (d < least && d > 1e-3) { at.x = c.x + dx / d * least; at.z = c.z + dz / d * least; }
    }
    for (const bench of benchFootprints()) offBench(bench, at, BENCH_STAND);
    return { ...spot, x: at.x, z: at.z };
  };
  /** Where he stands to take up a mug at (x, z) on a table: at the side of its top nearest it, out past its edge, and
   *  out past the stools and benches there, facing it; reached from there by leaning over (one of the tables' own two
   *  spots, from the long table's end he reached for a mug at its middle and stepped in, through its top: "have him
   *  approach from the side", Kenneth's round 5). */
  const tableStand = (x: number, z: number): Spot => {
    const { top } = nearestTop(x, z);
    if (top.name === 'partyTable' && !KEEPER_PICKUP.intoTable) {
      const a = Math.atan2(x - top.x, z - top.z), radius = TABLES.partyTable.r + TABLE_STAND + PARTY_STAND;
      // Leave shoulder room on either side of the guest. A stool-only clearance
      // let his serving elbow cross the seated hero as he turned to leave.
      const guests = heroBodies();
      const spacing = Math.PI / 2;
      const gap = Math.round(a / spacing) * spacing;
      for (const space of [.91, GUEST_SPACE]) for (let i = 0; i <= 6; i++) for (const sign of [1, -1]) {
        const turn = gap + sign * i * .05;
        const p = { x: top.x + Math.sin(turn) * radius, z: top.z + Math.cos(turn) * radius };
        if (stoolMiddles().some(c => Math.hypot(c.x - p.x, c.z - p.z) < .57)) continue;
        if (guests.some(c => Math.hypot(c.x - p.x, c.z - p.z) < space)) continue;
        const reach = Math.hypot(x - p.x, z - p.z);
        return { ...p, facing: towards(p, { x, z }) - Math.asin(.18 / reach) };
      }
    }
    // (from whichever side of the table, its ends too, brings him nearest the mug: from the nearest edge alone, the long
    // table's bench held him 0.9 m off its side and he bent right over it to reach the mug, from Victor's review: "Lets
    // fix this")
    let best: Spot | null = null, bestReach = Infinity;
    for (const e of KEEPER_PICKUP.pickBentOver ? [edgeNear(top, x, z)] : edgesOf(top, x, z)) {
      const spot = standBy(e);
      const reach = Math.hypot(spot.x - x, spot.z - z);
      if (reach < bestReach) { best = spot; bestReach = reach; }
    }
    return best!;
  };
  /** where he stands to reach a mug at edge `e` of a table: square to it, a hand along it so the mug is at his left
   *  hand, as near it as the seats about let him stand (right against a bench: his shins at it) */
  const standBy = (e: Edge): Spot => {
    // (square to the table's side, stood a hand along it so the mug is at his left hand, as at the bar: square before
    // it, his left forearm crossed his belly to take it, `lab tavern`)
    const facing = Math.atan2(-e.nx, -e.nz), left = { x: Math.cos(facing), z: -Math.sin(facing) };
    const at = { x: e.x + e.nx * TABLE_STAND - left.x * MUG_ASIDE, z: e.z + e.nz * TABLE_STAND - left.z * MUG_ASIDE };
    // (a little along the edge either way first, then further out: pushed straight out from a stool beside his spot, he
    // stood by its side 12 cm off it, `lab tavern`)
    const room = KEEPER_PICKUP.pickBentOver ? SEAT_ROOM : SEAT_STAND;
    // (a stool's legs splay past its seat: stood its seat's 20 cm off it, he stepped off through its legs, his knee 13 cm
    // into them, Kenneth's round 8, `lab tavern --parts ways`)
    const clear = (x: number, z: number) => !seatCircles().some((c) => Math.hypot(x - c.x, z - c.z) < c.r + (c.stool ? Math.max(room, STOOL_STAND) : room))
      && !benchFootprints().some((bench) => outsideBench(bench, x, z) < Math.max(room, BENCH_STAND));
    for (let out = 0; out <= 0.8; out += 0.05) {
      for (const side of [0, 0.15, -0.15, 0.3, -0.3]) {
        const x = at.x + e.nx * out + left.x * side, z = at.z + e.nz * out + left.z * side;
        if (clear(x, z)) return { x, z, facing };
      }
    }
    return { x: at.x, z: at.z, facing };
  };
  /** every stool's middle in the room, the bar's and the tables' (made once: the room's stools don't move) */
  let stoolsAt: { x: number; z: number }[] | null = null;
  const stoolMiddles = () => (stoolsAt ??= seatCircles().filter((c) => c.stool).map(({ x, z }) => ({ x, z })));
  /** the stools' and benches' circles about the room, and the bar's stools */
  // (each seat's own: with its table's among them, every table was one more stool, and his ways round it and his place
  // beside it were kept a stool's room off its edge, `lab tavern`)
  const seatCircles = (): { x: number; z: number; r: number; stool: boolean }[] => [
    ...ownSeats().flatMap((seat) => ownCircles(seat).map((c) => ({ ...c, stool: onOneSpot(seat) }))),
    ...BAR_STOOLS.map((z) => ({ x: BAR_STOOL_X, z, r: 0.17, stool: true })),
  ];
  /** each bench's footprint as it's drawn (its group's `footprint`, room m): kept off by its length, where its one
   *  circle covered its middle alone and he stood in its length to take up a mug (Kenneth's round 9: "he still goes
   *  through the bench to pick up the dirty cup") */
  let benchesAt: BenchFootprint[] | null = null;
  const benchFootprints = (): BenchFootprint[] => {
    if (KEEPER_PICKUP.benchMiddles) return [];
    return (benchesAt ??= ownSeats().flatMap((seat) => seat.outline.map((o) => o.root))
      .filter((root) => root.userData.footprint)
      .map((root) => ({ x: root.position.x, z: root.position.z, yaw: root.rotation.y, ...root.userData.footprint as { hx: number; hz: number } })));
  };
  /** where a tool leans in its corner: where his fist has it, and its foot on the floor (room) */
  const leans = (tool: 'broom' | 'poker') => (tool === 'broom'
    ? { grip: leaningAt(BROOM_TAKEN_AT).add(V(-LEANT_OFF, 0, 0)), foot: leaningAt(BROOM_LEANS) }
    : { grip: V(POKER_AT.x, POKER_HIGH, POKER_AT.z + LEANT_OFF), foot: V(POKER_AT.x, 0, POKER_AT.z + POKER_FOOT) });
  /** it held just as it leans there, his fingers' room off the wall */
  const leant = (tool: 'broom' | 'poker'): HandGoal => {
    const { grip, foot } = leans(tool), at = W(...grip.toArray()), dir = W(...foot.toArray()).sub(at).normalize();
    const stands = new Quat().setFromUnitVectors(V(0, 1, 0), foot.sub(grip).normalize()).premultiply(g.getWorldQuaternion(new Quat()));
    return tool === 'broom'
      ? { at, held: broom, r: GRIPS.broom, dir, swings: true, stands, elbowLow: true }
      : { at, held: poker, r: POKER_HANDLE.r, dir, hooked: true, elbowLow: true };
  };
  /** a tool fetched from its corner (his rag tucked away) or put back (his rag taken out again) */
  const toolStep = (tool: 'broom' | 'poker', fetch: boolean): Step => {
    const spot = tool === 'broom' ? PLACES.broom : PLACES.poker, thing = tool === 'broom' ? broom : poker;
    // (the broom taken at its middle, where it's carried: at its top, his hand slid 60 cm down it as he walked and it
    // swung out into his chest and down into the floor meanwhile, `lab tavern`)
    const corner = tool === 'broom' ? leaningAt(BROOM_TAKEN_AT) : V(POKER_AT.x, POKER_HIGH, POKER_AT.z + POKER_PALM);
    return {
      name: fetch ? `fetch ${tool}` : `put back ${tool}`, spot, dur: tool === 'poker' ? POKER_OUT.fetches : TASK.fetch,
      ...(!fetch && !KEEPER_TOOLS.leaps && { reachFor: () => W(...leans(tool).grip.toArray()) }),
      pose: (k) => {
        // (once in his hand, held as he carries it, angled ahead and out past his leg: stood straight down from his hand,
        // or leaning as it stood against the wall, its foot towards him, the stick ran through his leg)
        const hand = tool === 'broom' ? 'left' : 'right', carried = tool === 'broom' ? CARRY.broom() : CARRY.poker(0.05);
        // (his knees bent to lean the poker, whose grip stands lower than his straight arm reaches: 6 cm short of it he waited)
        const crouch = !fetch && tool === 'poker' && !KEEPER_TOOLS.leaps ? POKER_OUT.crouch * Math.min(1, POKER_OUT.down * Math.sin(Math.PI * k)) * (1 - smooth(clamp((k - 0.5) / POKER_OUT.rises, 0, 1))) : 0;
        const bent = { bend: 0.1 + 0.2 * Math.sin(Math.PI * k), crouch, look: W(...corner.toArray()) };
        // (put back, leant in its place by his hand and only then let go: held at his side till it leapt there, his empty
        // hand reached after it, #1689)
        if (!fetch && !KEEPER_TOOLS.leaps) {
          if (holding !== tool) return { ...bent, [hand]: null };
          const goal = leant(tool);
          if (tool === 'poker') goal.at.y += POKER_OUT.above * (1 - smooth(clamp(k / POKER_OUT.lowers, 0, 1)));
          return { ...bent, [hand]: goal };
        }
        const goal: HandGoal = holding === tool ? carried : { at: W(...corner.toArray()) };
        return { ...bent, [hand]: goal };
      },
      at: [[0.5, () => {
        if (fetch) {
          holding = tool;
          if (tool === 'broom') regripBroom(BROOM_TAKEN_AT);
          leaning.taken(thing);
          keeper!.carry(tool === 'broom' ? 'left' : 'right', thing);
        } else {
          holding = null;
          keeper!.drop(thing, g);
          if (tool === 'broom') {
            sweepsDone++;
            regripBroom(0);
          }
          if (KEEPER_TOOLS.leaps) leanTool(tool);
          else leaning.letGo(thing, () => leanTool(tool));
        }
      }]],
    };
  };

  // --- his idle tasks ---
  const TASKS: Record<string, () => Step[]> = {
    wipeBar: () => {
      // (stood a little further back than to reach a mug, his rag's circles as far out on the top as they were: at the
      // circle's near side his right elbow came down onto the bar's back edge, 1.4 to 3.2 cm into it, `lab tavern`)
      const x = REACH_X;
      const back = me.z > -0.6, from = behindBar(back ? BAR.to - 0.15 : BACK.from + 0.2, x), to = behindBar(back ? BACK.from + 0.2 : BAR.to - 0.15, x);
      return [walkTo(from), {
        name: 'wipe bar', spot: from, along: to, dur: TASK.wipeBar,
        pose: (_k, t) => {
          // (wide circles, a forearm's sweep: "bigger circles", Kenneth's round 3; they were 10 by 12 cm)
          // (its sideways reach short of his elbow meeting the bar's edge: 18 cm across, his right elbow went into it)
          // (circled before his right shoulder, his other hand at his side, a slight lean: centred on his middle with his
          // left hand pressed on the bar, both elbows flared out wide, "the pose stiff", Kenneth's round 6)
          // (in long strokes along the bar and back, a little out and in as they turn, his shoulder and elbow taking them:
          // circles a hand's width round were all but still from the bar's front, "the hand barely travels", Kenneth's clip
          // of round 7)
          const a = t * 2.3, small = KEEPER_BAR_WIPE.small;
          const stroke = (t * 2 * Math.PI) / WIPE_STROKE.period;
          const rag = small ? ahead(0.55 + 0.1 * Math.sin(a), BAR.top + 0.026, WIPE_SIDE + 0.11 * Math.cos(a))
            : ahead(0.53 + WIPE_STROKE.out * Math.sin(2 * stroke), BAR.top + 0.026, WIPE_SIDE + WIPE_STROKE.along * Math.sin(stroke));
          const left = KEEPER_FREE_HAND.leftOnBar ? { at: ahead(0.35, BAR.top + 0.04, 0.3) } : null;
          // (straighter while he takes the towel over the cask: leant as he wipes, his forearm crossed his face)
          return { bend: caskCrossing ? 0.1 : 0.28, look: rag, right: KEEPER_BAR_WIPE.underCask ? wiping(rag, BAR_TOP) : roundCask(rag), left };
        },
      }];
    },
    cask: () => [walkTo(PLACES.cask), {
      name: 'check cask', spot: PLACES.cask, dur: TASK.cask,
      pose: (k, t) => {
        // (his knuckles knocked on its side to hear how full it is, then wiped over its top with the rag, palm down in
        // small strokes round its curve, his other hand on its hoop steadying it: his hand hung palm up over it, "Its
        // face up, place it face down at least, and resting on barrel", Kenneth's round 4)
        const cask = V(near - 0.38, BAR.top + 0.17, tap.z), r = 0.155;
        const knock = 0.025 * Math.max(0, Math.sin(t * 9));
        const side = W(cask.x + 0.05, cask.y + 0.02, cask.z + r + 0.02 + knock);
        // (from its side up round it to its top, wide of its staves as it goes: sent straight there, his hand went through
        // the drum, 8 cm in, `lab keeperday --parts offcask`)
        const goesOver = smooth(clamp((k - 0.4) / 0.12, 0, 1)), wide = 0.04 * Math.sin(goesOver * Math.PI);
        const round = lerp(Math.PI / 2, 0.55 * Math.sin(t * 2.4), goesOver), along = lerp(0.03, 0.1 * Math.sin(t * 1.1), goesOver);
        const off = r + wide + lerp(0.05 + knock, 0.028, goesOver);
        const over = W(cask.x + along, cask.y + lerp(0.02, 0, goesOver) + off * Math.cos(round), cask.z - off * Math.sin(round));
        const steady = W(cask.x - 0.12, cask.y + r + 0.01, cask.z + 0.04);
        const wipingIt = k > 0.4;
        // (his wiping hand alone at work, the other hanging at his side: held on the hoop or knocking it, it floated stiff
        // over the cask beside the rag, "just have the cleaning hand do it, other hand just is rested by his side",
        // Kenneth's round 5; the rag on the bar by the cask until he wipes, his knuckles knocking with it in his fist)
        void side;
        return {
          bend: 0.25, look: W(...cask.toArray()),
          left: KEEPER_FREE_HAND.caskSteady ? (wipingIt ? { at: steady } : { at: side, grip: true, r: GRIPS.loose }) : null,
          right: ragHold(over, acrossHim()),
        };
      },
    }],
    bottles: () => [walkTo(PLACES.bottles), {
      name: 'tidy bottles', spot: PLACES.bottles, dur: TASK.bottles,
      pose: (_k, t) => {
        // (the bottom shelf alone, within his reach: "clean only the bottom shelf", Kenneth's round 3)
        // (one hand, his rag's, wiping a bottle before his right shoulder down its side in slow strokes, then the next,
        // his other hand at his side: both hands on one bottle, his forearms crossed before his face, and the rag
        // shaken 8 times a second, "not both hands... his hands are crossed, and they are doing some weird motions",
        // Kenneth's round 7)
        if (KEEPER_FREE_HAND.bottlesBothHands) {
          const along = 0.3 * Math.sin(t * 0.9), bottle = W(5.25, 1.52, me.z + along);
          return { bend: 0, look: bottle, left: { at: bottle.clone().add(V(-0.02, -0.04, 0.05)) }, right: ragHold(bottle.clone().add(V(-0.05, 0.02 * Math.sin(t * 8), -0.03))) };
        }
        if (!wiped.length) return { bend: 0.05, look: W(5.25, 1.52, me.z), left: null, right: null };
        // (one real bottle after another, his rag at its side towards him, taken off the shelf a little between them)
        const which = Math.min(BOTTLES_WIPED - 1, Math.floor(t / BOTTLE_EACH));
        const into = t - which * BOTTLE_EACH, moving = which ? smooth(clamp(into / 0.5, 0, 1)) : 1;
        const was = wiped[Math.max(0, which - 1) % wiped.length], now = wiped[which % wiped.length];
        const at = ragOn(was).lerp(ragOn(now), moving);
        if (was !== now) at.addScaledVector(towardsHim(now), BOTTLE_RAG.lift * Math.sin(Math.PI * moving));
        const stroke = BOTTLE_RAG.stroke * Math.sin(into * 2.4) * smooth(clamp((into - 0.4) / 0.4, 0, 1));
        const look = W(now.at.x, now.at.y + now.high / 2, now.at.z);
        return { bend: 0.05, look, left: null, right: ragHold(W(at.x, at.y + stroke, at.z)) };
      },
    }],
    // (round 7's quiet tasks: "looking over the bottles behind him, counting something, checking whether anything is
    // missing, glancing at and studying the decor plates for a bit", Kenneth; calm, his hands at his sides)
    lookBottles: () => [walkTo(PLACES.bottles), {
      name: 'look over bottles', spot: PLACES.bottles, dur: TASK.lookBottles,
      pose: (k, t) => {
        // (along the bottom shelf and back along the one over it, his eyes resting on one now and then; one bottle
        // straightened with his rag hand on the way)
        const row = k < 0.55 ? 0 : 1, u = row ? (k - 0.55) / 0.45 : k / 0.55;
        const along = -0.45 + 0.9 * glanceAlong(row ? 1 - u : u);
        const look = W(5.25, 1.52 + row * 0.38, me.z + along);
        const reach = smooth(clamp((k - 0.3) / 0.08, 0, 1)) * (1 - smooth(clamp((k - 0.44) / 0.08, 0, 1)));
        const right = reach > 0.02 ? ragHold(W(4.8 + 0.37 * reach, 1.2 + 0.32 * reach, me.z + 0.16)) : null;
        return { bend: 0.03, look, left: null, right };
      },
    }],
    count: () => [walkTo(PLACES.mugs), {
      name: 'count mugs', spot: PLACES.mugs, dur: TASK.count,
      pose: (_k, t) => {
        // (the clean mugs on the back counter counted by eye, a nod for each, one after another along it)
        const i = Math.min(SHELF_SLOTS.length - 1, Math.floor(t / COUNT_EACH));
        const into = t - i * COUNT_EACH;
        const nod = 0.03 * Math.sin(Math.PI * clamp(into / 0.25, 0, 1));
        const z = lerp(SHELF_SLOTS[Math.max(0, i - 1)], SHELF_SLOTS[i], smooth(clamp(into / 0.2, 0, 1)));
        return { bend: 0.08, look: W(5.2, BACK.top + 0.06 - nod, z), left: null, right: null };
      },
    }],
    checkStock: () => [walkTo(PLACES.mugs), {
      name: 'check stock', spot: PLACES.mugs, dur: TASK.checkStock,
      pose: (k) => {
        // (down to look along the shelf under the back counter for what's missing, and up again)
        const down = smooth(clamp(k / 0.2, 0, 1)) * (1 - smooth(clamp((k - 0.8) / 0.2, 0, 1)));
        const along = -0.6 + 1.2 * smooth(clamp((k - 0.2) / 0.6, 0, 1));
        return { bend: 0.45 * down, crouch: 0.35 * down, look: W(5.15, 0.4 + 0.6 * (1 - down), me.z + along), left: null, right: null };
      },
    }],
    plates: () => [walkTo(platesStand()), {
      name: 'study plates', spot: platesStand(), dur: TASK.plates,
      pose: (k, t) => {
        // (his head turned slowly along the plates on their shelf, resting on one a moment, then another)
        const along = 3.35 + 1.3 * glanceAlong(k);
        return { bend: 0, look: W(along, 2.08, CHIMNEY.back + 0.12), left: null, right: null };
      },
    }],
    sweep: () => {
      // (swept up by the bar stools alone, his broom's head swung to his right, away from the small table: swept back
      // down beside it, his head swung into its stool going down and his ankle went into it coming back up, and he
      // walks back round the table instead, `ROUND_TABLE`; the canary's the old way, down and back, straight home)
      const way = KEEPER_ROUTES.sweepByStools ? SWEEP_BY_STOOLS : KEEPER_ROUTES.oneWay ? SWEEP : SWEEP.slice(0, SWEPT_UP);
      const steps: Step[] = [walkTo(PLACES.broom), toolStep('broom', true), ...walkOut({ x: way[0][0], z: way[0][1], facing: 0 })];
      for (let i = 0; i + 1 < way.length; i++) {
        const from = { x: way[i][0], z: way[i][1], facing: 0 }, to = { x: way[i + 1][0], z: way[i + 1][1], facing: 0 };
        from.facing = to.facing = towards(from, to);
        steps.push(walkTo(from));
        // (at his first stroke's place, the broom taken from his carry into his sweeping hands, his hold slid up its
        // handle: begun as he swept, its first strokes swept the air 12 cm over the floor, `lab tavern`)
        if (i === 0) {
          steps.push({
            name: 'ready broom', spot: from, dur: BROOM_READIED.dur,
            pose: (k) => ({ bend: SWEEP_HOLD.bend, crouch: SWEEP_HOLD.crouch, look: ahead(0.85, 0, 0), ...sweepHold(0, 1 / 60, k) }),
          });
        }
        steps.push({
          name: 'sweep', spot: from, along: to, dur: Math.hypot(to.x - from.x, to.z - from.z) * TASK.sweep,
          pose: (_k, t) => {
            const swing = Math.sin(t * 3.4);
            // (bent to the broom from his hips, his knees a little given: stood as he walks, his lower hand fell 20 cm
            // short of where it was sent down the handle, his arm at its length, `lab tavern`)
            return { bend: SWEEP_HOLD.bend, crouch: SWEEP_HOLD.crouch, look: ahead(0.85, 0, 0.26 * swing), ...sweepHold(swing) };
          },
        });
      }
      // (round the small table, one side and then the other, his round with the broom clockwise one time and
      // counter-clockwise the next: "go different ways (counter clockwise and clockwise, not always same)")
      const round = KEEPER_ROUTES.oneWay ? undefined : ROUND_TABLE[sweepsDone % 2 ? 'west' : 'east'];
      steps.push(...walkBack(), { ...walkTo(PLACES.broom), via: round }, toolStep('broom', false));
      return steps;
    },
    stoke: () => [...walkOut(PLACES.poker), walkTo(PLACES.poker), toolStep('poker', true), walkTo(PLACES.hearth), {
      name: 'stoke fire', spot: PLACES.hearth, dur: TASK.stoke,
      pose: (_k, t) => {
        // (stood back from it, leaning in from his hips with his knees a little bent, the poker in his right hand at his
        // side angled down past his knee into the coals: crouched at it, his boots were in the fire and the poker ran
        // through his thigh, "it goes through his body again")
        const jab = 0.12 * Math.max(0, Math.sin(t * 2.6)) ** 2, [far, high, aside] = POKER_HOLD.stoke;
        const grip = ahead(far + jab, high, aside), point = W(0.6 + 0.1 * Math.sin(t * 0.8), POKER_HOLD.coals, CHIMNEY.back + 0.45);
        return { crouch: POKER_HOLD.crouch, bend: POKER_HOLD.bend, look: point, right: { at: grip, held: poker, r: POKER_HANDLE.r, dir: point.clone().sub(grip).normalize(), hooked: true, elbowLow: true } };
      },
    }, drawOutPoker(), walkTo(PLACES.poker), toolStep('poker', false), ...walkBack()],
    smallTable: () => [...walkOut(PLACES.smallTable), walkTo(PLACES.smallTable), wipeTable('smallTable'), ...walkBack()],
    // (wiped from each of its ends in turn, a half each: from one end alone his reach was a third of its length, and
    // his rag went past its end into the air, "some just wipe the air", Kenneth's round 4)
    longTable: () => [...walkOut(PLACES.longTable), walkTo(PLACES.longTable), wipeTable('longTable', PLACES.longTable, 0.5),
      walkTo(PLACES.longTableFar), wipeTable('longTable', PLACES.longTableFar, 0.5), ...walkBack()],
  };
  function wipeTable(name: 'smallTable' | 'longTable', spot: Spot = PLACES[name], share = 1): Step {
    const t0 = TABLES[name], top = tableTop(name);
    return {
      name: 'wipe table', spot, dur: TASK.wipeTable * share,
      pose: (_k, t) => {
        const a = t * 2.2, across = Math.sin(t * 0.9), reachOut = 0.6 + 0.4 * Math.sin(t * 0.5);
        const rag = ahead(TABLE_LEAN.wipes + 0.1 * reachOut + 0.12 * Math.sin(a) + (KEEPER_WIPES.offTop ? 0.6 : 0), t0.top + 0.026, TABLE_LEAN.rag + 0.22 * across + 0.13 * Math.cos(a));
        // (bent well over the low table, his knees giving a little, his free hand's palm flat on it inside its edge: held
        // open over it, its fingertips went 3.5 cm into the wood; sent to the edge itself, 30 cm ahead of him, a rounding
        // of his place said whether he was reaching onto the table, and his hand went through its edge)
        const turn = me.facing + TABLE_LEAN.turned;
        const lean = { at: ahead(TABLE_LEAN.ahead, t0.top + BRACE_PALM, TABLE_LEAN.aside), flat: W(Math.sin(turn), 0, Math.cos(turn)) };
        return { bend: TABLE_LEAN.bend, crouch: TABLE_LEAN.crouch, look: rag, right: wiping(rag, top, RAG_LAY.overTable), left: lean };
      },
    };
  }
  // (round 7: quiet tasks between the busy ones, as a man minding his bar between customers; the small table no longer
  // wiped, a chessboard on it now, world/chessTable.ts: his rag went through the pieces)
  const IDLE = ['wipeBar', 'cask', 'sweep', 'bottles', 'lookBottles', 'count', 'wipeBar', 'plates', 'stoke',
    'checkStock', 'longTable'];
  let idleNext = 0;

  // --- who is about: the heroes in the tavern, by id (this game's own and, on the host, the partners in it) ---
  const myId = () => tavernLink.self() || 'me';
  function heroes(): { id: string; player: Player }[] {
    const list: { id: string; player: Player }[] = [];
    if (G.player && G.arena.room === 'tavern') list.push({ id: myId(), player: G.player });
    if (isHost()) list.push(...tavernLink.inTavern());
    return list;
  }
  const heroById = (id: string): Player | null => (id === myId() ? G.player ?? null : tavernLink.partner(id));
  /** the heroes given an ale this visit (by id): one at the bar no longer calls him to it, only a talk with him does
   *  ("When everyone in the tavern has already been given an ale, someone walking up to the counter shouldn't call him
   *  back", Kenneth's round 7) */
  const served = new Set<string>();
  /** whether anyone calls him to the bar now: a talk with him opened (this game's, or a partner's told), or a hero at its
   *  front not yet given an ale */
  function callsHim(): boolean {
    if ((keeperTalk.toBar || keeperTalk.supper || partnerCalled > 0 || (stays === false && talker())) && !KEEPER_CALLS.talkUnheard) return true;
    return heroes().some((h) => atBar(h.player) && (KEEPER_CALLS.servedCalls || !served.has(h.id)));
  }
  /** a partner's welcome told (s left that it calls him), and a partner's talk with him (whose, and s left of it) */
  let partnerCalled = 0;
  let partnerTalk = { who: '', left: 0 };
  /** Where the one who talks to him is (the world's), or none: this game's hero as the talk's camera has him. */
  function talker(): Vec3 | null {
    if (keeperTalk.toBar || KEEPER_CALLS.talkUnheard) return null;
    if (talking()) return G.talkEye ?? G.player?.pos ?? null;
    return partnerTalk.left > 0 ? tavernLink.partner(partnerTalk.who)?.pos ?? null : null;
  }
  /** whether he's talked to where he is, away from the tap (false: at it, null: not talked to), and how he faced then */
  let stays: boolean | null = null;
  let leftFacing: number | null = null;
  /** Talked to away from the tap he stands where he is, turned to `who`, what he holds kept; with nobody, he turns back to
   *  what he left. Work begun with a mug is brought to its next pause first. Whether that's what he does this frame. */
  function staysForTalk(who: Vec3 | null, dt: number): boolean {
    if (who && stays && step && !step.walk && MUG_JOBS.includes(job)) return false;
    if (who && stays) leftFacing ??= me.facing;
    else {
      const turns = leftFacing !== null && step && !step.walk && !asked.length && Math.abs(angleTo(leftFacing)) > 0.1;
      if (!turns) leftFacing = null;
    }
    if (leftFacing === null) return false;
    const at = who && room(who), slows = Math.exp(-STAYS.stops * dt);
    vel.x *= slows;
    vel.z *= slows;
    pace *= slows;
    me.speed = Math.hypot(vel.x, vel.z);
    me.x += vel.x * dt;
    me.z += vel.z * dt;
    keepOut(me);
    turnTo(at ? Math.atan2(at.x - me.x, at.z - me.z) : leftFacing, dt);
    const left = holding === 'broom' ? CARRY.broom() : holding === null && inHand >= 0 ? CARRY.mug() : null;
    const look = who && (talking() ? who.clone() : who.clone().setY(who.y + 1.55));
    body = { goal: { x: vel.x, z: vel.z }, speed: me.speed, bend: 0, crouch: 0, look, left,
      right: holding === 'poker' ? CARRY.poker() : null };
    return true;
  }
  /** a hero standing at the bar's front (within `COME_TO_BAR.near` of the stand before the tap) */
  const atBar = (p: Player) => p.pos.x < BAR.x - BAR.half + 0.2 && Math.hypot(p.pos.x - (BAR.x - 0.95), clamp(p.pos.z, BAR.from, BAR.to) - p.pos.z) < 0.01 + COME_TO_BAR.near && p.pos.x > BAR.x - 0.95 - COME_TO_BAR.near;

  // --- his day: what he does next ---
  function nextJob(): Step[] {
    // (asked for ale: a clean mug served; none clean, one washed first; none to wash, the ask waits)
    if (asked.length) {
      const { who: hero, brew, table } = asked[0], dirty = ledger.left()[0];
      // For a trip across the room, take the clean mug closest to the tap.
      let clean = ledger.clean();
      if (table) for (const mug of ledger.mugs) {
        if (mug.place.at === 'shelf' && clean?.place.at === 'shelf' && mug.place.slot > clean.place.slot) clean = mug;
      }
      if (inHand >= 0 && !ledger.get(inHand).dirty) {
        served.add(asked.shift()!.who);
        job = 'serve';
        return pour(inHand, hero, brew, table);
      }
      // (a dirty one in his hand washed before anything: never served, never left in the air for another)
      if (inHand >= 0) {
        job = 'wash for ale';
        return [...homeFirst(), ...washAndDry(inHand)];
      }
      if (clean) {
        served.add(asked.shift()!.who);
        job = 'serve';
        return [...homeFirst(), ...takeFromShelf(clean.id, brew), ...pour(clean.id, hero, brew, table)];
      }
      if (dirty) {
        say('Out of clean mugs! Give me a moment.');
        job = 'wash for ale';
        return [...homeFirst(), ...collect(dirty.id), ...washAndDry(dirty.id)];
      }
      say('All my mugs are out! Wait for one to come back.');
    }
    // (a mug in his hand put away before another is taken up: taken up with one in his hand, the first was left in the
    // air where his hand had been, from play)
    if (inHand >= 0) {
      const dirty = ledger.get(inHand).dirty;
      job = dirty ? 'clear' : 'shelve';
      return [...homeFirst(), ...(dirty ? washAndDry(inHand) : []), ...shelve(inHand)];
    }
    // (a mug left about: cleared, washed, stood back)
    const left = ledger.left()[0];
    if (left) { job = 'clear'; return [...homeFirst(), ...collect(left.id), ...washAndDry(left.id), ...shelve(left.id)]; }
    // (a hero at the bar not yet served, or a talk with him: he comes to the tap and minds it)
    const someone = callsHim();
    if (someone || attendFor > 0) {
      if (someone) attendFor = COME_TO_BAR.linger;
      // (at the tap already, on with his wiping there: walked there again each time, a walk of nothing between two waits
      // took his hand off the towel and laid it again every 1.5 s, the towel gone each time, `lab tavern --looks --moments barWipe`)
      const there = job === 'attend' && !holding && Math.hypot(me.x - PLACES.tap.x, me.z - PLACES.tap.z) < AT_TAP;
      job = 'attend';
      return there ? [attendStep()] : [...homeFirst(), walkTo(PLACES.tap), attendStep()];
    }
    // (his broom or poker put back before anything else)
    if (holding) { job = 'put back'; return homeFirst(); }
    const name = forced.shift() ?? IDLE[idleNext++ % IDLE.length];
    job = name;
    return TASKS[name]();
  }
  /** back behind the bar first, from out in the room, his tool put back */
  function homeFirst(): Step[] {
    const steps: Step[] = [];
    if (holding) {
      const tool = holding;
      // (by the bar's end whichever side of it he and the tool's corner are: walked straight to the broom from the room,
      // he went through the bar, `lab tavern`)
      // (called off mid-jab, its point deep between the chimney's cheeks, he turned at once and swung it 3.7 cm into one,
      // `lab keeperday --parts tasks,quiet,sweepoff,turnback,inway,round`)
      if (tool === 'poker' && Math.hypot(me.x - PLACES.hearth.x, me.z - PLACES.hearth.z) < POKER_OUT.near) {
        steps.push(drawOutPoker());
      }
      steps.push(walkTo(PLACES[tool]), toolStep(tool, false));
    }
    return steps;
  }
  function attendStep(): Step {
    return {
      name: 'attend', spot: PLACES.tap, dur: 1.5,
      pose: (_k, t) => {
        const spell = attendSpell(clock);
        attendWiping = spell.wiping;
        const near = heroes().map((h) => h.player).sort((a, b2) => a.pos.distanceTo(W(me.x, 0, me.z)) - b2.pos.distanceTo(W(me.x, 0, me.z)))[0];
        // (in strokes along the bar before him as he waits, slower than his wiping of it: rounds 3 cm across were all
        // but still from the bar's front where the hero stands, "the hand barely travels", Kenneth's clip of round 7)
        // (on his own clock, not the step's: one wait after another, the strokes go on where they were)
        const stroke = (clock * 2 * Math.PI) / ATTEND_STROKE.period;
        // (in spells: between them his hand lies still on the towel where the strokes ease to, and he looks round the room)
        const amp = spell.wiping;
        const rag = KEEPER_BAR_WIPE.small ? ahead(0.44 + 0.03 * Math.sin(t * 3), BAR.top + 0.026, -0.18 + 0.04 * Math.cos(t * 3))
          : ahead(ATTEND_STROKE.ahead + amp * ATTEND_STROKE.out * Math.sin(2 * stroke), BAR.top + 0.026, -0.16 + amp * ATTEND_STROKE.along * Math.sin(stroke));
        const round = spell.resting > 0 ? ahead(REST_LOOK.ahead, 1.45, REST_LOOK.side * Math.sin(spell.resting * REST_LOOK.rate)) : null;
        const look = round ?? (near ? near.pos.clone().setY(near.pos.y + 1.55) : null);
        // (his rag laid flat under his palm on the bar, wiping it in slow small rounds as he waits: bunched in his fist on
        // the top, nothing was seen in it, "cant see the thing he is wiping with", Kenneth's round 5)
        // (his other hand at his side as he waits: pressed flat on the bar beside the cask it read stiff, Kenneth's round 6)
        const left = KEEPER_FREE_HAND.leftOnBar ? { at: ahead(0.4, BAR.top + 0.04, 0.24) } : null;
        return { bend: ATTEND_STROKE.bend + 0.05 * amp, look, right: KEEPER_RAG.attendBunched ? ragHold(rag) : wiping(rag, BAR_TOP), left, wipingInPlace: true };
      },
    };
  }

  // --- the step under way: walked along its route, or done at its spot ---
  function begin(s: Step): void {
    step = s;
    stepT = 0;
    fired = new Set();
    reaching = 0;
    stuck.bestLeft = Infinity;
    stuck.nearest = Infinity;
    stuck.still = 0;
    stuck.lost = 0;
    stuck.tries = 0;
    if (s.name === 'sweep' || s.name === 'ready broom') swept = true;
    walkFrom.x = me.x;
    walkFrom.z = me.z;
    walkLength = 0;
    // (a walk's way planned from where he stands round everything in the room; where there's none, straight there)
    route = [];
    routeAt = 0;
    if (s.walk) {
      // (from where he doesn't fit, by a counter he leaned over, his way's first point is the step out to where he does:
      // reached, not passed by)
      steppingOut = !nav().free(me.x, me.z);
      const far = Math.hypot(s.spot.x - me.x, s.spot.z - me.z) >= WAY_ROUND.from;
      // (his broom carried: his other walks were tuned along their shortest ways, at the tables' stools)
      // (a walk through set points goes by them, never biased: `ROUND_TABLE`)
      wayRound = !s.via && far && holding === 'broom' && !KEEPER_ROUTES.oneWay ? WAY_ROUND.sides[walksRound++ % WAY_ROUND.sides.length] : 0;
      viaAt = [];
      const way = wayThrough(s, seatedGuests(), wayRound);
      route = way.length ? way : [[s.spot.x, s.spot.z]];
      let at: [number, number] = [me.x, me.z];
      for (const point of route) {
        walkLength += Math.hypot(point[0] - at[0], point[1] - at[1]);
        at = point;
      }
      // (a way too short for a stride: not walked, stepped to, as he settles his feet and turns there)
      if (KEEPER_STEPS.on && walkLength < KEEPER_STEPS.shortest) arrivedFor = s;
    }
  }
  /** A walk's frame along its planned way: steered at a point `STEER.look` ahead along it, turning as he goes, up to
   *  his pace and down from it for the way's end and for a sharp bend, never stopping on the way; turned on the spot
   *  first only where the way sets off well behind him; coming in, turned to the place's facing. True once he's there
   *  and faces its way. (Walked from point to point, he stopped at each and turned his whole body, "he does a bunch of
   *  these turns where he stops walking and looks left and right and then keep going".) */
  function walkOn(s: Step, dt: number): boolean {
    // (the points passed: each within reach of the next leg, or behind him along it; and only once the next is in
    // sight: passed 25 cm short of the corner at the aisle's head behind the bar's end, he steered straight down the
    // aisle across the bar's keep-out and slid along its edge 3.7 s, `lab tavern --parts ways`)
    // (or once he's at it, whatever he sees from there: behind the bar the grid sees nothing from
    // where its keep-outs meet, and he circled a point he stood on 4 s)
    const passed = (i: number) => {
      const near = Math.hypot(route[i][0] - me.x, route[i][1] - me.z);
      if (near >= (i === 0 && steppingOut ? 0.12 : STEER.look * 0.6)) return false;
      return KEEPER_ROUTES.cutCorners || near < AT_CORNER || nav().sees([me.x, me.z], route[i + 1]);
    };
    while (routeAt < route.length - 1 && passed(routeAt)) routeAt++;
    let left = Math.hypot(route[routeAt][0] - me.x, route[routeAt][1] - me.z);
    for (let i = routeAt + 1; i < route.length; i++) left += Math.hypot(route[i][0] - route[i - 1][0], route[i][1] - route[i - 1][1]);
    // (the look-ahead drawn in where the line to it would cut a corner through what blocks his way)
    // (eased between lengths, never jumped: its heading jumped as a corner came in and out of sight, and he turned left
    // and right on his way, `lab tavern`)
    let clearTo = 0.16;
    for (const length of [STEER.look, 0.28]) if (nav().sees([me.x, me.z], aheadOnRoute(length))) { clearTo = length; break; }
    lookLength = clearTo < lookLength ? clearTo : Math.min(clearTo, lookLength + LOOK_EASE * dt);
    const look = aheadOnRoute(lookLength);
    const way = Math.atan2(look[0] - me.x, look[1] - me.z), off = Math.abs(angleTo(way));
    const end = route[route.length - 1], toEnd = Math.hypot(end[0] - me.x, end[1] - me.z);
    if (watchWalk(s, left, toEnd, dt)) return false;
    // (arrived once, arrived for the rest of the walk: stood a hair over 3 cm from its end, he went from settling his feet
    // to walking on and back, and never turned to his work, 10 s, `lab tavern`)
    if (toEnd < 0.03 || arrivedFor === s) {
      arrivedFor = s;
      me.speed = 0;
      pace = 0;
      goalV.x = goalV.z = 0;
      vel.x = vel.z = 0;
      // (a short way's end come to by his body eased there as his feet are set under him, a step's worth at most: walked,
      // too short for a stride, his set-off's turns went round on the spot by the back counter for good, `lab tavern`)
      let easing = false;
      if (toEnd >= 0.03) {
        const by = Math.min(1, (KEEPER_STEPS.edge * dt) / toEnd);
        const wasX = me.x, wasZ = me.z;
        me.x += (end[0] - me.x) * by;
        me.z += (end[1] - me.z) * by;
        keepOut(me);
        // (still coming, unless something keeps him off it: done with his body short of it, the next step put him
        // there, 3.3 cm in a frame, `lab tavern`'s hops)
        easing = Math.hypot(me.x - wasX, me.z - wasZ) > 0.001;
      }
      // (turned at once where the place faces another way, his legs stepping his feet round under him as he goes, and
      // settled after: settled first, he stood up to 0.7 s, and squared again before his pivot as long, "he stands for a
      // second or two doing nothing before he turns", Kenneth's round 8)
      askedFacing = s.name === 'way' ? me.facing : s.spot.facing;
      // The angle threshold starts a pivot. Once under way, finish it before settling:
      // squaring his feet with the last few degrees left froze his turn for five frames.
      const turnFirst = !KEEPER_TURNS.settleFirst && s.name !== 'way'
        && ((!!pivot && !KEEPER_TURNS.pause) || Math.abs(angleTo(s.spot.facing)) > KEEPER_STEPS.small);
      // (turning as his body eases the last of the way: waited for, a half turn stood 0.42 s first, `lab tavern`)
      if (!turnFirst && (!settleFeet(dt) || easing)) return false;
      if (s.name === 'way') return true;
      // (and settled again once a pivot has turned him: turned on a narrow stance, he stood at the table with his ankles
      // 7.8 cm apart, `lab tavern`)
      if (pivot || turnFirst) resettle = true;
      if (!turnTo(s.spot.facing, dt) || easing) return false;
      if (!resettle) return true;
      resettle = false;
      settledFor = null;
      return settleFeet(dt);
    }
    // (facing his way all the way in, turned to the place's facing on the spot as he's there: turned to it coming in,
    // his last steps were sideways and the heroes' gait crossed his feet over, 31 cm, `lab tavern`)
    // (his heading held over the last steps in: there his way's point is the end itself, which swings round him as he
    // passes beside it, and he turned left and right as he came in, `lab tavern`)
    // (stepped round on the spot only setting off, his way's end well ahead: over his last steps in, come a little past
    // its end, his way lay behind him, he stepped round to it, walked on past it again, and round, 10 s, `lab tavern`)
    // (and only before he's set off on a walk long enough to set off on: on a short way round the bar's end, its way
    // turned a little each time he'd stepped round, and he stepped round again for good)
    const settingOff = KEEPER_STEPS.setOff && Math.hypot(me.x - walkFrom.x, me.z - walkFrom.z) < 0.05 && left > SET_OFF_LEAST;
    // On a reversal finish braking along the old stride. Steering while coasting
    // put the trailing foot under the other ankle as he stopped to serve a guest.
    const turnBack = !KEEPER_TURNS.arcBack && off > STEER.back && left > STEER.arrive;
    const braking = turnBack && (pace >= 0.15 || Math.hypot(vel.x, vel.z) >= 0.1);
    if (braking) brakedFor += dt;
    else if (pace >= 0.15) brakedFor = 0;
    if (braking) {
      askedFacing = way;
      // Ease out the old bend with the stride rather than locking his hips mid-step.
      turnV += clamp(-turnV, -TURN_ACCEL * dt, TURN_ACCEL * dt);
      me.facing += turnV * dt;
    // (by his way's length left, not how near its end lies: 0.18 m from its end with 0.9 m still to go round to it, he was
    // told to turn first and nothing turned him, and he stood 9.4 s till he was put back at his stand, `lab tavern`)
    } else if (left > HOLD_HEADING) turnTo(way, dt, pace > 0.3, settingOff || turnBack);
    // (the last steps in sidestepped, turning to the place as he comes: turned to his way there first, he turned
    // away from the place and back for good)
    // (and set off only once a turn begun on the spot is done: his feet under him, the way he goes)
    // (setting off, turned to his way first a step at a time, whatever the turn: set off with it a third of a turn
    // off, his first steps went off his way as his hips came round and his feet crossed, `lab tavern`'s hops)
    const startTurn = (pace < 0.15 && off > STEER.turnFirst && left > STEER.arrive) || (KEEPER_WAYS.stopToTurn && off > 0.25 && left > STEER.arrive)
      || !!pivot || (settingOff && pace < 0.15 && off > KEEPER_STEPS.small);
    turningFirst = startTurn;
    walkSaid = `aim set ${startTurn ? 'none (turning first)' : 'on'}, ${off.toFixed(2)} off his way, setting off ${settingOff}, `
      + `${left.toFixed(2)} m left, vel ${Math.hypot(vel.x, vel.z).toFixed(2)}`;
    const bendSlow = 1 - 0.6 * clamp((off - 0.35) / 0.9, 0, 1);
    // (his way turned back behind him as he walks, a task changed or a hero moved past him: he brakes, and once he's
    // slow `startTurn` turns him on the spot, as a man turns back. Walked round at his slowest bend's pace, he looped
    // out 0.3 m and more: his ankle into a stool, the broom he carried into his thigh, his hand jumping 6 cm a frame
    // as his turn caught up, Kenneth's round 9, `lab tavern`'s turn back)
    // Give the gait a fifth of a second to plan the last landing. Carrying a
    // walking goal into the last few cm left him braking from 0.82 m/s in one frame.
    // Walk briskly down the aisle with an order. Ease back to his usual
    // stride for corners and the last steps between the stools.
    const brisk = plan[0]?.name === 'deliver' ? clamp((left - .8) / .6, 0, 1) * clamp(1 - off / .5, 0, 1) : 0;
    const aim = startTurn || turnBack ? 0 : Math.min(lerp(WALK.speed, 1.65, brisk) * bendSlow, left / 0.2);
    pace = aim > pace ? Math.min(aim, pace + WALK.accel * dt) : Math.max(aim, pace - WALK.accel * 1.5 * dt);
    const ahead = left < STEER.look ? Math.atan2(end[0] - me.x, end[1] - me.z) : way;
    // (never more than a little off the way he faces: in a tight bend his facing turned slower than his way, he walked
    // sideways, and the heroes' gait crossed his feet over as a strafing hero's, 36 cm, `lab tavern`)
    // (its last steps straight in, sidestepped as he turns to the place: held to his facing there, he circled it)
    const toward = left < STEER.arrive ? ahead : me.facing + clamp(angleTo(ahead), -SIDE_MOST, SIDE_MOST);
    goalV.x = Math.sin(toward) * aim;
    goalV.z = Math.cos(toward) * aim;
    // (moved as a hero's body moves itself, his feet pushing and braking it: the heroes' gait plans its strides by it)
    stepVelocity(vel, goalV, dt);
    // Tell his legs he's stopping once the last heading is fixed. Even a slow
    // walking goal plans another stride instead of bringing the foot to rest.
    if (left < HOLD_HEADING) goalV.x = goalV.z = 0;
    let go = Math.hypot(vel.x, vel.z) * dt;
    if (go > toEnd) { vel.x *= toEnd / go; vel.z *= toEnd / go; go = toEnd; }
    me.x += vel.x * dt;
    me.z += vel.z * dt;
    // (and never into a counter's keep, whatever his way: walking from where he leaned over the bar, he went along it
    // inside its keep and his swinging elbow met its top)
    keepOut(me);
    // Give the braking step the same stance as the upcoming pivot. Without
    // it the legs aim under a walking hip, too close to the other boot.
    if (keeper && (braking || left < HOLD_HEADING)) footSpots = [stanceAt(0, me.facing), stanceAt(1, me.facing)];
    me.speed = go / Math.max(dt, 1e-4);
    return false;
  }
  /** His walk watched for progress (`KEEPER_STUCK`): its way left shrinking, or a hero in his way ahead walked round.
   *  True where it put him back at his stand (the frame's walk is over). */
  function watchWalk(s: Step, left: number, toEnd: number, dt: number): boolean {
    stuck.left = left;
    // (a way planned again is measured from its own length: a straight line where no way was found is shorter than the
    // way round, and counted as progress it held his watch off for good, the canary's wall never caught)
    if (stuck.replanned) {
      stuck.replanned = false;
      stuck.bestLeft = left;
    }
    // (his plans tried again by his way's own length; his last resort by how near he's come to where he's going, which
    // no new plan or step aside resets: walking a step aside, his way left shrank, and he was never put back)
    if (toEnd < 0.03 || left < stuck.bestLeft - STUCK_PROGRESS) {
      stuck.bestLeft = Math.min(stuck.bestLeft, left);
      stuck.still = 0;
    } else stuck.still += dt;
    if (toEnd < 0.03 || toEnd < stuck.nearest - STUCK_PROGRESS) {
      stuck.nearest = Math.min(stuck.nearest, toEnd);
      stuck.lost = 0;
    } else stuck.lost += dt;
    // (a hero stood on his way ahead: walked round, planned again with the heroes about as what he keeps off)
    stuck.since += dt;
    if (stuck.since > STUCK_LOOK_EVERY && heroOnWay()) {
      stuck.since = 0;
      replan(s, true);
    }
    // (his way's own time on top: walking round the bar to its far end he comes no nearer in a straight line for longer
    // than that, and he was put back at his stand on his way, `lab keeperday --parts round`, #1689)
    const patience = KEEPER_STUCK.resetAfter + (KEEPER_STUCK.asTheCrowFlies ? 0 : walkLength / WALK.speed);
    if (stuck.lost > patience) {
      // (said with what his way had: whether he and the place fit, and the ways found with the heroes about and without)
      const fits = `he ${nav().free(me.x, me.z) ? 'fits' : 'doesn\'t fit'} where he stands, the place ${nav().free(s.spot.x, s.spot.z) ? 'fits' : 'doesn\'t'}`;
      const ways = `a way of ${nav().path([me.x, me.z], [s.spot.x, s.spot.z]).length} points, ${nav().pathAround([me.x, me.z], [s.spot.x, s.spot.z], heroBodies()).length} round the heroes`;
      resetToStand(`no way on to ${s.name} at ${s.spot.x.toFixed(2)}, ${s.spot.z.toFixed(2)} from ${me.x.toFixed(2)}, ${me.z.toFixed(2)} in ${patience.toFixed(0)} s, ${stuck.tries} ways tried (${fits}; ${ways}; ${toEnd.toFixed(2)} m off its end${arrivedFor === s ? ', arrived' : ''})`);
      return true;
    }
    if (stuck.still > KEEPER_STUCK.replanAfter && stuck.tries < KEEPER_STUCK.replans) {
      stuck.still = 0;
      stuck.tries++;
      // (planned again round the heroes; the second time stepped aside first, off where he stands, then on)
      replan(s, true, stuck.tries >= 2);
    }
    return false;
  }
  /** whether a hero stands on his way within `STUCK_AHEAD` m ahead of him */
  function heroOnWay(): boolean {
    const others = heroBodies();
    if (!others.length) return false;
    for (let d = 0.2; d <= STUCK_AHEAD; d += 0.2) {
      const [x, z] = aheadOnRoute(d);
      if (others.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + HIPS_HALF)) return true;
    }
    return false;
  }
  /** the heroes in the tavern as circles he keeps off (room m) */
  function seatedGuests() {
    return heroes().flatMap(({ id, player }) => {
      if (!occupiedSeat(id)) return [];
      const { x, z } = room(player.pos);
      return [{ x, z, r: .6 }];
    });
  }
  function heroBodies(): { x: number; z: number; r: number }[] {
    return heroes().map((h) => room(h.player.pos)).map((at) => ({ x: at.x, z: at.z, r: 0.3 }));
  }
  /** the stools as his way keeps off them with the broom in his hand */
  const stoolsByBroom = () => (holding !== 'broom' ? [] : b.seats.filter(onOneSpot).flatMap(ownCircles)
    .map(({ x, z, r }) => ({ x, z, r: r + STOOL_FEET + BROOM_ROOM })));
  /** where along his route each of its walk's set points passed so far is (`Step.via`: the route's index of each; -1
   *  one passed before the route was planned again) */
  let viaAt: number[] = [];
  /** His way from where he stands to `s`, through its set points not yet passed (`viaAt` before `routeAt`), each leg
   *  planned round everything in the room and `others`; where each point is in it kept in `viaAt`. */
  function wayThrough(s: Step, others: readonly { x: number; z: number; r: number }[], side: number): [number, number][] {
    const via = s.via ?? [];
    const passed = viaAt.filter((at) => at < routeAt).length;
    const way: [number, number][] = [];
    let at: [number, number] = [me.x, me.z];
    viaAt = new Array<number>(passed).fill(-1);
    const goals = [...via.slice(passed), [s.spot.x, s.spot.z] as const];
    goals.forEach((goal, i) => {
      const leg = nav().pathAround(at, [goal[0], goal[1]], [...others, ...stoolsByBroom()], side);
      for (const p of leg.length ? leg : [goal]) way.push([p[0], p[1]]);
      at = way[way.length - 1];
      if (passed + i < via.length) viaAt.push(way.length - 1);
    });
    // (his places by a counter are nearer it than the floor's grid lets him: his way goes on to where he'll stand there.
    // Ended in the grid's last cell, he was slid the rest of the way as his work began, 4.5 cm in a frame, his feet
    // crossing under him, `lab tavern`)
    const stand = { x: s.spot.x, z: s.spot.z };
    keepOut(stand);
    const short = Math.hypot(stand.x - at[0], stand.z - at[1]);
    if (short > STAND_SHORT && short < STAND_FAR) way.push([stand.x, stand.z]);
    return way;
  }
  /** His way to `s` planned again from where he stands: round the heroes about (`round`), and stepped aside first. */
  function replan(s: Step, round: boolean, aside = false): void {
    const way = wayThrough(s, round ? heroBodies() : [], wayRound);
    if (!way.length) return;
    route = way;
    if (aside) {
      const side = me.facing + Math.PI / 2;
      for (const turn of [0, Math.PI]) {
        const x = me.x + Math.sin(side + turn) * 0.4, z = me.z + Math.cos(side + turn) * 0.4;
        if (nav().free(x, z)) { route.unshift([x, z]); break; }
      }
    }
    routeAt = 0;
    steppingOut = !nav().free(me.x, me.z);
    stuck.replanned = true;
  }
  /** the frames his feet are still set under him anew, put back at his stand */
  let putBack = 0;
  /** His last resort: put back at his stand behind the bar, idle, what he held put right (the broom and the poker in
   *  their corners, his rag on him, a mug in his hand kept there), every game told by the host's next report. */
  function resetToStand(why: string): void {
    KEEPER_STUCK.resets++;
    KEEPER_STUCK.lastReset = why;
    if (import.meta.env.DEV) console.warn(`tavern keeper: put back at his stand: ${why}`);
    // (let go of first, then stood in its corner: the corner's place taken in his hand's own frame, it hung in the air
    // metres off till he next fetched it, `--parts awry`)
    if (holding) {
      const tool = holding;
      if (KEEPER_STUCK.leansInHand) leanTool(tool);
      keeper?.drop(tool === 'broom' ? broom : poker, g);
      if (!KEEPER_STUCK.leansInHand) leanTool(tool);
    }
    holding = null;
    swept = false;
    pivot = null;
    footwork = footSpots = null;
    squaring = false;
    arrivedFor = null;
    keeper?.tuckRag(true);
    plan = [];
    step = null;
    job = 'attend';
    me.x = PLACES.tap.x;
    me.z = PLACES.tap.z;
    me.facing = PLACES.tap.facing;
    me.speed = pace = 0;
    vel.x = vel.z = 0;
    route = [];
    routeAt = 0;
    putBack = 2;
  }
  /** the canary's wall across the way in behind the bar's end (room m) */
  function stuckWall(): { x0: number; x1: number; z0: number; z1: number } {
    return { x0: BAR.x - BAR.half, x1: BACK.wall, z0: BAR.to + 0.1, z1: BAR.to + 0.3 };
  }
  /** the point `dist` m ahead of him along his way (from his place, through the points not yet passed) */
  function aheadOnRoute(dist: number): Point {
    let fromX = me.x, fromZ = me.z, rest = dist;
    for (let i = routeAt; i < route.length; i++) {
      const [x, z] = route[i], leg = Math.hypot(x - fromX, z - fromZ);
      if (leg >= rest) return [fromX + (x - fromX) / leg * rest, fromZ + (z - fromZ) / leg * rest];
      rest -= leg;
      fromX = x;
      fromZ = z;
    }
    return route[route.length - 1];
  }
  function tick(dt: number): void {
    const wasX = me.x, wasZ = me.z;
    padAt = null;
    sweepPosed = false;
    // (no footwork under way, no foot held by it: walked off from a turn, his feet are the gait's again)
    if (!footwork) footSpots = null;
    tickOn(dt);
    showPad(dt);
    // (slid to its top on his way to where he sweeps, and back to its middle once he's done)
    // (over the last stroke's end already, his hand down to where he carries it before he walks off: slid as he walked,
    // his fist at its top before his chest, its handle's top passed his head, `lab tavern`)
    // (round 5: held as he sweeps to his last stroke's end, the carry's slide after it: slid over the last stroke, his
    // hold went up the handle as he still swept and the broom swept the air 12 cm over the floor, `lab tavern`)
    const toStroke = plan[0]?.name === 'sweep' || plan[0]?.name === 'ready broom';
    const sweepingNext = step?.name === 'sweep' || step?.name === 'ready broom' || (!!step?.walk && toStroke && (swept || KEEPER_BROOM.carrySweeping));
    // (in his hand alone: slid on in its corner too, it stood 6 cm off the floor there)
    if (holding === 'broom') slideBroom(sweepingNext ? SWEEP_HOLD.grip : BROOM_CARRY.along, dt);
    else if (KEEPER_TOOLS.hovers) slideBroom(HOVERS_AT, dt);
    if (holding !== 'broom') swept = false;
    // (lifted again as he walks off from sweeping, as when first taken up)
    broomHeldFor = holding === 'broom' && step?.name !== 'sweep' ? broomHeldFor + dt : 0;
    rippleWater(dt);
    const moved = Math.hypot(me.x - wasX, me.z - wasZ);
    // (by his pace over the frame: at a walk he goes 5 cm in one of 50 ms, which is no jump)
    if (moved > Math.max(0.05, 1.5 * WALK.speed * dt)) jumped = `${job}: ${step?.name ?? '-'} moved ${(moved * 100).toFixed(1)} cm in ${(dt * 1000).toFixed(0)} ms, from ${wasX.toFixed(2)},${wasZ.toFixed(2)}`;
  }
  /** whether his right hand is over a top, near enough to lay his towel on it */
  function overTop(top: Top): boolean {
    keeper!.hands(padHands);
    const hand = room(padHands[1]);
    return offTop(hand, top) < 0 && hand.y < top.y + RAG_LAY.high + RAG_LAY.from;
  }
  /** His rag's bunch gathered up as his hand nears the top, never hanging through it: at its full 13 to 16 cm it went
   *  into the bar as he laid it and lifted it, and was gone those frames; and over any top under it, wiping or not: tucked
   *  at his hip or hanging in his hand, it hung into the back counter as he walked the aisle, `lab tavern`. */
  function gatherRag(): void {
    if (!keeper) return;
    const at = room(keeper.rag.getWorldPosition(ragAt));
    // (the top under his fist, or under the bunch's end as it hangs: carried, his fist was beside the back counter
    // and the bunch hung over it, into it)
    const end = room(keeper.rag.localToWorld(ragEnd.set(0, -RAG_HANG, 0)));
    const wipedTop = padWanted ? room(padWanted.at).y - PAD_UNDER - PAD_ON : -Infinity;
    const under = Math.max(topUnder(at), topUnder(end.setY(at.y)));
    // (the top he wipes only where his fist is over it: coming up from his side under its height as a wipe began, the
    // bunch was gathered to a scrap against it, 167 frames of a day, `lab tavern`'s rag watch)
    // (and only over its top: his fist level with a table it hadn't reached yet, the bunch was a scrap 10 frames)
    const overIt = !!padWanted && at.distanceTo(onTop(at.clone(), padWanted.top).setY(at.y)) < PAD_OVER_TOP;
    const top = at.y > wipedTop && overIt ? Math.max(wipedTop, under) : under;
    // (at a wipe, gathered no further than a third of it, seen: taken up off the bar to carry it over the cask, its
    // fist still at the top, it was a scrap a few frames, "the towel despawns", Kenneth's clip of round 7; hung that
    // short, it reaches no top it could sink into)
    // (only at a wipe with it in his hand: a crossing broken off by a serve, it stayed a third long tucked in his apron
    // and hung into the back counter, `lab tavern`)
    // (from the frame it's taken up for one: his fist over the bar's edge as it began, the bunch was a scrap that one frame)
    const atWipe = !keeper.ragTucked && (layShare > 0 || wipes || !!padWanted || (caskCrossing && step?.name === 'wipe bar'));
    const least = atWipe ? RAG_WIPING_LEAST : RAG_GATHERED;
    keeper.rag.scale.y = KEEPER_WIPES.ragLetGo ? 1 : clamp((at.y - top - 0.01) / RAG_HANG, least, 1);
  }
  /** the flat rag under his palm while he wipes (turning a little with his circles), his fist's bunch hidden then */
  function showPad(dt: number): void {
    dressPad();
    // (laid by his hand alone: tucked at his hip still as a wipe began with his hand by the bar, the towel lay spread on
    // it while he went down to his hip for it, 23 cm from his hand, `lab tavern --class mage`, #1689)
    const inHand = !keeper?.ragTucked || KEEPER_EDGE.through;
    // (his wipe over, his palm still down on it: spread till his hand lifts, for its bunch under his palm hung into the
    // bar as he took it up to carry it over the cask, 58% of it out of sight)
    const over = !padWanted;
    padSaid = padWanted;
    if (over && padLaid && inHand && keeper && wipedOn && !KEEPER_WIPES.ragLetGo) {
      keeper.hands(padHands);
      const palm = room(padHands[1]), cloth = wipedOn.y + PAD_ON, lifted = palm.y - cloth;
      // (dipping as he starts to lift is no lift: let go 2 cm under where it wiped, 86% of its bunch hung into the bar)
      if (lifted < RAG_LAY.lifts && lifted > -RAG_LAY.held) padWanted = { top: wipedOn, at: W(palm.x, cloth + PAD_UNDER, palm.z) };
    }
    // (brought down from over the top once his hand is there: begun as the wipe did, it was down before his hand was, which
    // landed at a metre a second, its fingers 3 cm into the bar)
    const overIt = !!padWanted && !!keeper && (KEEPER_EDGE.through || overTop(padWanted.top));
    layShare = clamp(layShare + (overIt && inHand ? dt : -dt) / RAG_LAY.takes, 0, 1);
    padAt = null;
    ragSaid = padWanted ? ragSaid : 'not wiping';
    if (padWanted && keeper) {
      // (spread under his palm while his hand is down on the top, its place his hand's: the canary's shown where his hand
      // was going, wherever his hand was)
      keeper.hands(padHands);
      const palm = room(padHands[1]), goal = room(padWanted.at);
      const over = palm.y - (padWanted.top.y + PAD_UNDER + PAD_ON), acrossGoal = Math.hypot(palm.x - goal.x, palm.z - goal.z);
      const near = (padLaid ? RAG_LAY.keep : RAG_LAY.lay);
      // (once laid, kept under his palm while it stays down, wherever his circle takes it: let go as his hand fell more
      // than 10 cm behind his circle's goal, the bunch came back in his fist and hung into the bar, out of sight, once a
      // circle, "cloth dissapears breefly", Kenneth's round 6)
      // (nor for the first lay: his hand low over the top short of a stroke's goal, the cloth was neither spread nor seen,
      // its bunch gathered into his fist to a scrap, "the towel despawns for a moment", Kenneth's clip of round 7)
      const across = KEEPER_WIPES.ragLetGo ? acrossGoal : 0;
      // (and only where it can lie under his palm: by a top's edge, kept inside it, it lay 8 cm off his hand)
      const inside = onTop(palm.clone(), padWanted.top), offEdge = Math.hypot(inside.x - palm.x, inside.z - palm.z);
      // (laid, kept down while his hand stays down on the top, whatever its edge: let go at a stroke's turn or its
      // lift, the towel was gone a frame or two and back flat, "the towel despawns", Kenneth's clip of round 7)
      const kept = padLaid && !KEEPER_WIPES.ragLetGo && over < RAG_LAY.held && over > -RAG_LAY.held;
      const down = KEEPER_RAG.padEarly || (inHand && kept) || (inHand && over < near && over > -near && across < RAG_LAY.across
        && offEdge < (padLaid ? RAG_LAY.edgeKeep : RAG_LAY.edge));
      // (`across` for the first lay alone: his hand down on the top 10.3 cm short of its circle's goal, the cloth stayed
      // bunched in his fist and hung into the table, `lab tavern`)
      ragSaid = down ? 'spread' : `not spread: his grip ${(over * 100).toFixed(1)} cm over the top's rag height, `
        + `${(acrossGoal * 100).toFixed(1)} cm from its goal, ${(offEdge * 100).toFixed(1)} cm past the top's edge`;
      if (down) {
        const on = KEEPER_RAG.padEarly ? goal : KEEPER_WIPES.offTop ? palm : onTop(palm, padWanted.top);
        padAt = W(on.x, padWanted.top.y + PAD_UNDER + PAD_ON, on.z);
      }
    }
    padLaid = padAt !== null;
    gatherRag();
    wipes = !over;
    wipedOn = padWanted?.top ?? wipedOn;
    padWanted = null;
    pad.scale.setScalar(padAt ? 1 : 0.0001);
    if (keeper) keeper.rag.visible = padAt === null;
    // (the canary's: the towel hidden two frames in every second of a wipe, spread or bunched)
    if (KEEPER_BAR_WIPE.blink && layShare > 0 && Math.floor(clock * 60) % 60 < 2) {
      pad.scale.setScalar(0.0001);
      if (keeper) keeper.rag.visible = false;
    }
    if (!padAt) return;
    padTurn += dt * 0.6;
    const at = room(padAt);
    pad.position.set(at.x, at.y - PAD_UNDER, at.z);
    pad.rotation.y = me.facing + 0.25 * Math.sin(padTurn);
  }
  /** His cloth goes with him to a game of chess, its length at his belt, and none lies spread where he wiped. (His day
   *  stands still meanwhile, and what showed as he was called stood with it: called mid-wipe, he left it spread on the bar
   *  with nobody by, had none at his belt all game, and came back to it lying half a metre from his hand.) */
  function clothGoesAlong(): void {
    if (!keeper?.ragTucked || KEEPER_RAG.leftBehind) return;
    padAt = padWanted = padSaid = null;
    padLaid = wipes = false;
    layShare = 0;
    pad.scale.setScalar(0.0001);
    keeper.rag.visible = true;
    keeper.rag.scale.y = 1;
  }
  function tickOn(dt: number): void {
    clock += dt;
    frameFor = dt;
    leaning.step(dt);
    attendFor = Math.max(0, attendFor - dt);
    partnerCalled = Math.max(0, partnerCalled - dt);
    partnerTalk.left = Math.max(0, partnerTalk.left - dt);
    // (a hero gone from the tavern given his ale again as he comes back)
    for (const id of served) if (!heroes().some((h) => h.id === id)) served.delete(id);
    const who = talker();
    stays = who ? stays ?? Math.hypot(me.x - PLACES.tap.x, me.z - PLACES.tap.z) >= AT_COUNTER_WITHIN : null;
    const called = callsHim();
    if (called) attendFor = COME_TO_BAR.linger;
    if (staysForTalk(who, dt)) return;
    // (a hero come to the bar takes him from his idle work, his tool put back on the way; and a used mug left about: with
    // a served hero at the bar no longer calling him, he swept on for 23 s before clearing the mug the hero had just put
    // down, round 7, `lab tavern`)
    const mugLeft = ledger.left().length > 0;
    // (an ask with every mug out waits: it broke his work off every frame, and he stood frozen at the fire or set off for
    // a new task each frame, till a mug came back, `--parts awry`)
    const asks = asked.length > 0 && !KEEPER_CALLS.askedAfterWork && (inHand >= 0 || mugLeft || !!ledger.clean() || KEEPER_CALLS.unservedBreaks);
    if (step && job !== 'attend' && !MUG_JOBS.includes(job) && (asks || called || mugLeft) && !step.name.startsWith('put back')) {
      plan = [];
      step = null;
    }
    if (step?.name === 'attend' && (asks || mugLeft)) { plan = []; step = null; }
    // (asked for ale as he clears or shelves a mug: the motion in hand finished, a walk broken off at once, and the ale
    // served first, the mug in his hand washed for it or poured into: "an ask for beer comes before his side tasks",
    // Kenneth's round 3)
    if (asked.length && (job === 'clear' || job === 'shelve') && (!step || step.walk)) {
      plan = [];
      step = null;
    }
    if (!step) {
      if (!plan.length) plan = nextJob();
      const s = plan.shift();
      if (!s) return;
      begin(s);
    }
    const s = step!;
    me.speed = 0;
    if (s.walk) {
      if (walkOn(s, dt)) step = null;
      const walking = { x: goalV.x, z: goalV.z };
      // (walking to where he sweeps, the broom held as he sweeps with it, its head on the floor before him, as a sweeper
      // goes from one patch to the next: carried at his side, his hand slid up its handle as he went and its foot swung
      // out, its handle through his belly, `lab tavern`)
      // (between his strokes alone, the broom kept in his sweeping hands; to his first stroke from its corner it's carried
      // upright at his side as always, "That's how he should always carry the broom, when he first grabbed it, he was
      // carrying it in a different way (old way)", Kenneth's round 5)
      const toSweep = plan[0]?.name === 'sweep' || plan[0]?.name === 'ready broom';
      if (holding === 'broom' && toSweep && (swept || KEEPER_BROOM.carrySweeping)) {
        // (bent to it as he sweeps: stood up between two strokes, his right hand came 7.3 cm off the handle, #1689)
        body = { goal: walking, speed: me.speed, bend: SWEEP_HOLD.bend, crouch: SWEEP_HOLD.crouch, look: ahead(0.85, 0, 0), ...sweepHold(0) };
        return;
      }
      const leverAhead = (tap.x - me.x) * Math.sin(me.facing) + (tap.z - me.z) * Math.cos(me.facing) > TAP_LEVER.ahead;
      const nearTap = plan[0]?.name === REACH_TAP && leverAhead && Math.hypot(me.x - s.spot.x, me.z - s.spot.z) < REACHES_FROM;
      body = { goal: walking, speed: me.speed, bend: 0, crouch: 0, look: null, left: holding === 'broom' ? CARRY.broom() : holding === 'poker' ? null : inHand >= 0 ? CARRY.mug() : null, right: nearTap ? toLever() : holding === 'poker' ? CARRY.poker() : ragReady() ? ragHold(ahead(RAG_READY.ahead, BAR.top + RAG_READY.over, RAG_READY.aside)) : null };
      return;
    }
    pace = 0;
    vel.x = vel.z = 0;
    // Ease the current stroke while he speaks. His route, service and the tavern clock keep running.
    const pause = addressing('bertram') && !pivot && !footwork && !asked.length
      && job !== 'serve' && job !== 'wash for ale';
    // (how far short of his work's line he stopped, eased out as he sets off along it: set on its line at once he jumped
    // 3.2 cm in a frame, `lab tavern --class mage`, #1689)
    if (s.along && stepT === 0) onLine.set(me.x - s.spot.x, 0, me.z - s.spot.z);
    stepT += pause ? dt * 0.1 : dt;
    // (what happens at its middle waits for his hand to be there: he leans in, and past a moment steps in towards it)
    if (s.reachFor && stepT >= s.dur / 2 && !fired.has(0) && keeper) {
      const target = s.reachFor(), hands: [Vec3, Vec3] = [new Vec3(), new Vec3()];
      if (s.name === 'deliver' && inHand >= 0) {
        // The base of the carried mug determines contact, not the knuckles.
        meshes[inHand].getWorldPosition(hands[0]);
      } else if (holding) (holding === 'broom' ? broom : poker).getWorldPosition(hands[0]);
      else if (KEEPER_EDGE.byKnuckles) keeper.hands(hands);
      else {
        // Compare to the same axis mugGrip closes around. The back of his fist stays
        // outside HAND_AT even on contact, holding the pose until REACH_LONGEST.
        const left = keeper.handBones[0];
        const by = s.reachWith === 'right' ? keeper.handBones[1] : left;
        by.vis.localToWorld(fistAxisLocal(by, s.reachWith === 'right' ? TAP_LEVER.r : MUG.gripR, hands[0]));
        if (by === left) hands[0].y += MUG_LOW;
      }
      if (hands[0].distanceTo(target) > HAND_AT && reaching < REACH_LONGEST) {
        reaching += dt;
        stepT = s.dur / 2 - 1e-3;
        if (reaching > STEPS_IN_AT && s.reachWith !== 'right') {
          const to = room(target), dx = to.x - s.spot.x, dz = to.z - s.spot.z, d = Math.hypot(dx, dz);
          if (d > 0.35) s.spot = clearOf({ ...s.spot, x: s.spot.x + dx / d * 0.6 * dt, z: s.spot.z + dz / d * 0.6 * dt });
        }
      } else reaching = 0;
    }
    const k = Math.min(1, stepT / s.dur);
    if (s.along) {
      onLine.multiplyScalar(Math.exp(-ON_LINE * dt));
      const x = lerp(s.spot.x, s.along.x, k) + onLine.x, z = lerp(s.spot.z, s.along.z, k) + onLine.z;
      me.speed = Math.hypot(x - me.x, z - me.z) / Math.max(dt, 1e-4);
      alongV.x = (x - me.x) / Math.max(dt, 1e-4);
      alongV.z = (z - me.z) / Math.max(dt, 1e-4);
      me.x = x; me.z = z;
      if (KEEPER_STEPS.sidle && !footwork) footSpots = sidleSpots(s.spot, s.along, k, me.facing, KEEPER_STANCE_HALF);
    } else {
      // (eased into its place, his legs told the velocity: told he stood, they stepped late and set his feet together)
      const x = lerp(me.x, s.spot.x, Math.min(1, dt * 8)), z = lerp(me.z, s.spot.z, Math.min(1, dt * 8));
      alongV.x = (x - me.x) / Math.max(dt, 1e-4);
      alongV.z = (z - me.z) / Math.max(dt, 1e-4);
      me.x = x;
      me.z = z;
    }
    keepOut(me);
    turnTo(s.spot.facing, dt);
    (s.at ?? []).forEach(([share, fn], i) => { if (k >= share && !fired.has(i)) { fired.add(i); fn(); } });
    body = { goal: { ...alongV }, speed: me.speed, bend: 0, crouch: 0, look: null, left: null, right: null, ...(s.pose?.(k, stepT) ?? {}) };
    if (k >= 1) step = null;
  }
  const angleTo = (want: number) => Math.atan2(Math.sin(want - me.facing), Math.cos(want - me.facing));
  /** turned towards `want`: walking at his turn's pace, standing as fast as his feet step round */
  // (his turn gathering speed and easing off as it nears his heading: begun and ended at full speed in a frame, at the
  // brisker turn his hand held before him jolted, its speed snapping 5 cm a frame, `lab tavern`)
  let turnV = 0;
  /** when he last turned quickly to each side (his clock's s: to his right, to his left) */
  const swungAt: [number, number] = [-Infinity, -Infinity];
  // (standing still, a turn past `KEEPER_STEPS.small` pivoted; walking, or a turn his hips alone make, eased round. True
  // once he faces `want`)
  const turnTo = (want: number, dt: number, walking = false, pivoting = true): boolean => {
    askedFacing = want;
    const still = !walking && pace < 0.15 && me.speed < 0.1 && !!keeper;
    const turning = !!pivot || (pivoting && Math.abs(angleTo(want)) > KEEPER_STEPS.small);
    if (KEEPER_PIVOT.on && still && turning) return pivotTurn(want, dt);
    if (!still) pivot = null;
    if (!still && footwork) footwork = null;
    const d = angleTo(want), again = walking && Math.abs(d) < TURN_AGAIN.small && clock - swungAt[d > 0 ? 0 : 1] < TURN_AGAIN.within;
    const rate = again ? TURN_AGAIN.most : walking ? WALK.turn : TURN_ON_SPOT * feetCaughtUp();
    const wantV = clamp(d * TURN_EASE, -rate, rate);
    turnV += clamp(wantV - turnV, -TURN_ACCEL * dt, TURN_ACCEL * dt);
    if (Math.abs(turnV) > TURN_AGAIN.from) swungAt[turnV > 0 ? 1 : 0] = clock;
    me.facing += clamp(turnV * dt, -Math.abs(d), Math.abs(d));
    return Math.abs(angleTo(want)) < 0.08;
  };
  /** His footwork on the spot now (`KEEPER_STEPS`): his feet settling under him, or a step of a turn (its phase: the
   *  lead foot set down where it will stand, his hips round after it, the other foot following), and where each foot
   *  is to stand meanwhile (handed to his legs, `KeeperPose.feet`). */
  let footwork: { kind: 'settle'; t: number; planted: number } | null = null;
  let footSpots: [FootSpot | null, FootSpot | null] | null = null;
  /** his footwork's last few changes, said (the lab reads them where he stands still too long) */
  let footSaid = '';
  const footTold = (what: string) => { footSaid = [...footSaid.split(' / ').filter(Boolean).slice(-5), `${clock.toFixed(2)}s ${what} facing ${me.facing.toFixed(2)}`].join(' / '); };
  /** the walk he has come to the end of (he stays there to settle and turn) */
  let arrivedFor: Step | null = null;
  /** who places his feet now, said (the lab's feet check names it with his worst): his footwork's phase, or his walk
   *  (how long its way was as it began, and whether he's turning first), arrived, or at his work */
  function footSaidNow(): string {
    if (footwork?.kind === 'settle') return 'settling his feet';
    if (pivot) return `pivoting, ${(pivot.t / pivot.dur * 100).toFixed(0)}% of ${pivot.dur.toFixed(2)} s`;
    if (!step?.walk) return 'at his work';
    if (arrivedFor === step) return 'arrived';
    const gone = Math.hypot(me.x - walkFrom.x, me.z - walkFrom.z);
    return `walking a way of ${walkLength.toFixed(2)} m, ${gone.toFixed(2)} m from its start, ${stuck.left.toFixed(2)} m left, at ${me.speed.toFixed(2)} m/s${turningFirst ? ', turning first' : ''}`;
  }
  /** how long his walk's way was as it began (m), and whether he's turning on the spot before he goes */
  let walkLength = 0, turningFirst = false;
  /** (for the report) his walk's frame, said */
  let walkSaid = '';
  /** where his walk began (room m) */
  const walkFrom = { x: 0, z: 0 };
  /** the shortest walk he steps round on the spot to set off on (m) */
  const SET_OFF_LEAST = 0.5;
  /** the step his feet were last settled for (a walk's end settles once) */
  let settledFor: Step | null = null;
  /** whether a pivot at a walk's end has turned him, his feet to settle again after it */
  let resettle = false;
  /** his feet now: each where his legs have it planted (the ankle's spot on the floor, in the room), and whether it is:
   *  read off his ankles' joints as drawn, a planted foot held there was pulled to it, 9 cm in a frame, `lab tavern` */
  const feetNow = (): { at: [Vec3, Vec3]; down: [boolean, boolean] } => {
    const feet = keeper!.legs.feet;
    return { at: [room(feet[0].P), room(feet[1].P)], down: [feet[0].state === 'plant', feet[1].state === 'plant'] };
  };
  /** foot `i`'s place stood square under him facing `facing` (room m) */
  /** a step beside a boot still planted past his middle: how far from it it lands, and how far out at most (m). At 14 cm
   *  and 22 the two stood 8 to 10 cm apart as he turned, the planted one still swinging round on its ball (`lab keeperday
   *  --parts brokenoff,brokenoffmore`); at 29 his knee went out over it into the back counter */
  const STEP_BESIDE = { off: 0.165, most: 0.25 };
  const stanceAt = (i: 0 | 1, facing: number): FootSpot => {
    const side = i === 0 ? 1 : -1, cx = side * Math.cos(facing), cz = -side * Math.sin(facing);
    let width = KEEPER_STANCE_HALF;
    // Turning over a planted boot can leave it on the landing side of his
    // centreline. Give that boot room on this step, then square up as it lifts.
    const feet = keeper!.legs.feet, other = feet[1 - i];
    if (feet[i].state !== 'plant' && other.state === 'plant') {
      const planted = room(other.P);
      for (const at of [planted, turnedOnBall(planted, other.yaw, pivot ? pivot.to : facing)]) {
        const dx = at.x - me.x, dz = at.z - me.z, along = dx * cz - dz * cx;
        const gap = Math.sqrt(Math.max(0, STEP_BESIDE.off ** 2 - along ** 2));
        if (gap > 0) width = clamp(dx * cx + dz * cz + gap, width, STEP_BESIDE.most);
      }
    }
    return { x: me.x + width * cx, z: me.z + width * cz, yaw: facing };
  };
  /** the length from his ankle to the ball of his foot (m), as a foot with no shoe to read is taken to be */
  const bootBall = 0.14 * FOOT_BALL;
  /** Where a planted boot's ankle (`at`, room m, turned `yaw`) comes to as it turns on its ball after his hips to face
   *  `facing`, as far as his legs turn it (`FOOT_LAGS`): the ankle swings round the ball towards the other boot's
   *  landing place. Left out, a quarter turn's second boot landed 8.8 cm from the first (`lab tavern`, #1689). */
  const turnedOnBall = (at: Vec3, yaw: number, facing: number): { x: number; z: number } => {
    const now = inRoomYaw(yaw), off = Math.atan2(Math.sin(facing - now), Math.cos(facing - now));
    const turned = now + Math.sign(off) * Math.max(0, Math.abs(off) - FOOT_LAGS);
    return { x: at.x + bootBall * (Math.sin(now) - Math.sin(turned)), z: at.z + bootBall * (Math.cos(now) - Math.cos(turned)) };
  };
  /** the share of a planted foot's most lag its place in a pivot keeps to, and of how far his hips have left it once
   *  they have by more */
  const LAGS = { kept: 0.9, behind: 0.98 };
  /** Foot `i`'s place in a pivot, square under him facing `facing`, a little ahead of his hips: a planted one's turned no
   *  further from the foot than his legs let it lag, or his hips have left it. Turned ahead whole, the foot a walk's end
   *  had left along his way swung 33 degrees on its ball in one frame, its ankle 9 to 11 cm and to 9.8 cm from the
   *  other's: his legs keep it as it lies from his stop till its place moves in his own frame, half way round (`keepSplit`
   *  in ik.ts; `lab keeperday --parts hops,alewaits`). So its place falls back a little as it does: held level with his
   *  hips, a walk that ended for his legs a third of the way round left the foot so kept again, and it swung 29 */
  const stepsAhead = (i: 0 | 1, facing: number): FootSpot => {
    const spot = stanceAt(i, facing), foot = keeper!.legs.feet[i];
    if (foot.state !== 'plant' || KEEPER_TURNS.leadsPlanted) return spot;
    const way = Math.sign(facing - me.facing), now = inRoomYaw(foot.yaw);
    const from = (yaw: number) => way * Math.atan2(Math.sin(yaw - now), Math.cos(yaw - now));
    const most = Math.max(FOOT_LAGS * LAGS.kept, from(me.facing) * LAGS.behind);
    return { ...spot, yaw: facing - way * Math.max(0, from(facing) - most) };
  };
  /** a turn of the world's (a boot's as his legs have it) as the room's (rad) */
  const inRoomYaw = (yaw: number): number => {
    const ahead = _hipsAhead.set(0, 0, 1).applyQuaternion(g.getWorldQuaternion(_roomQ));
    return yaw - Math.atan2(ahead.x, ahead.z);
  };
  /** whether foot `i` is down on `spot` */
  const downOn = (i: 0 | 1, spot: FootSpot): boolean => {
    const { at, down } = feetNow();
    return down[i] && Math.hypot(at[i].x - spot.x, at[i].z - spot.z) < KEEPER_STEPS.near;
  };
  /** His feet settled square under him as he arrives, the trailing one stepped up beside the other (once a step):
   *  true once they are, or after `KEEPER_STEPS.settle` s. */
  function settleFeet(dt: number): boolean {
    if (!KEEPER_STEPS.on || !keeper || settledFor === step) return true;
    if (!squareFeet(dt)) return false;
    settledFor = step;
    return true;
  }
  /** His feet stepped to his stance under him as he faces now: true once both are down there, or after
   *  `KEEPER_STEPS.settle` s. */
  function squareFeet(dt: number, most = KEEPER_STEPS.settle): boolean {
    if (footwork?.kind !== 'settle') footwork = { kind: 'settle', t: 0, planted: 0 };
    footwork.t += dt;
    const spots: [FootSpot, FootSpot] = [stanceAt(0, me.facing), stanceAt(1, me.facing)];
    footSpots = spots;
    const { down } = feetNow();
    // A final step can land just outside 'near' but inside the gait's standing slack.
    // Count the still time since landing. Remembering any earlier step for the whole
    // settle left him waiting for the timeout even after both feet were planted.
    footwork.planted = down[0] && down[1] && !feetBunched() ? footwork.planted + dt : 0;
    // (or both down and neither lifted a moment on, and not bunched: near enough their places that his legs step neither,
    // his feet are under him; bunched, 7 cm off their places each, his legs stepped neither and a pivot began on them,
    // his ankles 8.3 cm apart, `lab tavern`. Waited for on the places alone, a turn from rest stood 0.68 s before it began, "sluggish", Kenneth's
    // round 6)
    const done = footwork.t > 0.1 && ((downOn(0, spots[0]) && downOn(1, spots[1]))
      || footwork.planted >= SETTLED_STILL);
    if (!done && footwork.t < most) return false;
    footTold(`settled${done ? '' : ' (waited out)'}`);
    footwork = null;
    footSpots = null;
    return true;
  }
  /** How far his front stays off the seats round him (m: off a bench's footprint, or a stool's seat) through a turn on
   *  the spot of `d` (rad) from where he faces. */
  function frontRoom(d: number): number {
    let least = Infinity;
    for (const k of TURN_READS) {
      const f = me.facing + d * k, x = me.x + Math.sin(f) * TURN_FRONT, z = me.z + Math.cos(f) * TURN_FRONT;
      for (const bench of benchFootprints()) least = Math.min(least, outsideBench(bench, x, z));
      for (const seat of seatCircles()) if (seat.stool) least = Math.min(least, Math.hypot(seat.x - x, seat.z - z) - seat.r);
    }
    return least;
  }
  /** How far his middle eases off the nearest seat over a half turn, to give his swinging knees `KNEE_ROOM` (room m),
   *  or none where they have it. */
  function shuffleOff(): Shuffle | null {
    let near = Infinity, away = { x: 0, z: 0 };
    const probe = (x: number, z: number, room: number) => {
      if (room >= near) return;
      near = room;
      const d = Math.hypot(me.x - x, me.z - z) || 1;
      away = { x: (me.x - x) / d, z: (me.z - z) / d };
    };
    for (const bench of benchFootprints()) {
      // (its nearest point: its footprint's middle moved out to its edge along the way to him)
      const room = outsideBench(bench, me.x, me.z);
      const p = inBench(bench, me.x, me.z), c = Math.cos(bench.yaw), sn = Math.sin(bench.yaw);
      const qx = clamp(p.x, -bench.hx, bench.hx), qz = clamp(p.z, -bench.hz, bench.hz);
      probe(bench.x + qx * c + qz * sn, bench.z - qx * sn + qz * c, room);
    }
    for (const seat of seatCircles()) {
      if (seat.stool) probe(seat.x, seat.z, Math.hypot(seat.x - me.x, seat.z - me.z) - seat.r);
    }
    const short = KNEE_SWING + KNEE_ROOM - near;
    if (short <= 0) return null;
    const by = Math.min(short, SHUFFLE_MOST);
    return { x: away.x * by, z: away.z * by };
  }
  /** How far he eases back off the back counter as he begins to turn from it (room m), or none where he isn't by it: his
   *  knee, stepping round, took his apron 3 cm into its front (`lab keeperday --parts brokenoff`). */
  function offCounter(): Shuffle | null {
    const short = COUNTER_TURN - offTop(me, BACK_TOP);
    return Math.sin(me.facing) > 0.5 && short > 0 && short < SHUFFLE_MOST ? { x: -short, z: 0, early: true } : null;
  }
  /** A near half turn `d` (rad) taken the way round, short or long, that keeps his front further off the seats. */
  function roomierWay(d: number): number {
    const other = d - Math.sign(d) * Math.PI * 2;
    return frontRoom(other) > frontRoom(d) ? other : d;
  }
  /** A near half turn `d` (rad) between the counters taken away from the hand he has just worked with, or null where
   *  neither or both are up: so it comes down past the counter he leaves. Turned towards it, the hand he had stood a mug
   *  on the shelf with came down by the bar he was going to, 2 to 3 cm in (`lab keeperday --parts clear`). */
  function offHandWay(d: number): number | null {
    if (!AISLE_TOPS.some((top) => offTop(me, top) < TABLE_REACHED)) return null;
    const left = comingDown[0] && !body.left?.carried, right = comingDown[1] && !body.right?.carried;
    if (left === right) return null;
    const way = left ? -1 : 1;
    return Math.sign(d) === way ? d : d + way * Math.PI * 2;
  }
  /** A turn on the spot towards `want` as a man turns at his bar: one pivot, its pace gathering and easing off (a
   *  minimum-jerk curve: its speed and its gathering both begin and end at none) over `KEEPER_PIVOT`'s time for its
   *  angle, his legs stepping his feet round under him as his hips go (`LegIK`'s quick steps of a body wheeling round).
   *  Finished before a new heading asked for is taken. True once he faces `want`. */
  function pivotTurn(want: number, dt: number): boolean {
    const d = angleTo(want);
    // (a pivot under way finished before a new heading's taken, as a man finishes a turn and then corrects it: begun
    // again whenever the heading asked moved, a heading flipping between two each frame by the tub began it again every
    // frame, and he stood there 40 s, never shelving his mug, `lab tavern`)
    if (!pivot) {
      if (Math.abs(d) < 0.02) {
        pivot = null;
        return true;
      }
      // (his feet squared under him first where they stand too near or near crossed: pivoted from where his work left
      // them, his ankles came 4.9 cm apart, and a foot left out of reach slid 20 cm in a frame, `lab tavern`)
      // (for a moment at most, under what reads as standing before a turn: squared as long as his feet took, up to
      // 0.7 s, he stood that long before turning, Kenneth's round 8; never, his ankles crossed 14 cm through a pivot)
      if (squaring || feetBunched() || feetSplit() > PIVOT_FEET.stride) {
        // (turned as his last step lands, once it's level with the other: waited out from there, he stood 0.17 s after a
        // walk broken off; turned from a stride's length apart, his ankles came to 6.1 cm, `lab tavern`, #1689)
        const landed = squaring && !feetBunched() && feetSplit() < PIVOT_FEET.level && feetNow().down.every(Boolean);
        squaring = true;
        // (as he braked his feet were stepped to his stance already: a moment more of it from there, not the whole)
        const most = Math.max(SQUARE_BEFORE_TURN - brakedFor, SQUARE_BEFORE_TURN / 3);
        if (!landed && !squareFeet(dt, KEEPER_TURNS.settleFirst ? KEEPER_STEPS.settle : most)) return false;
        squaring = false;
        if (landed) footwork = footSpots = null;
      }
      const half = Math.abs(d) > HALF_TURN && !KEEPER_TURNS.shortTurn;
      const turn = half ? offHandWay(d) ?? roomierWay(d) : d;
      pivot = {
        from: me.facing, to: me.facing + turn, t: 0, took: 0, dur: KEEPER_PIVOT.base + KEEPER_PIVOT.per * Math.abs(turn),
        shuffle: offCounter() ?? (half ? shuffleOff() : null), shuffled: 0,
      };
      brakedFor = 0;
      footTold(`pivot to ${want.toFixed(2)} (${d.toFixed(2)} off) in ${pivot.dur.toFixed(2)} s`);
    }
    // (its clock held back while his planted feet stand near crossed under his hips, till his legs step one round:
    // turned on at its pace whatever they did, a half turn's hips passed both feet and they read 4.7 cm crossed, `lab
    // tavern`)
    // (and while a hand of his is still up over a counter, till it's down: his turn swept it down through the bar)
    // (and while his arm is out over the cask: turned with it there, his forearm went 7 cm through the tap's lever)
    const paceNow = outOver > 0 && outOver < OFF_CASK.most ? 0 : offCaskYet ? OFF_CASK.slow : handUp ? HAND_DOWN.pace : 1;
    turnPace = damp(turnPace, unposed < HAND_DOWN.seen ? paceNow : 1, HAND_DOWN.ease, dt);
    pivot.t += dt * feetKeepUp() * turnPace;
    const u = Math.min(1, pivot.t / pivot.dur), along = u * u * u * (10 - 15 * u + 6 * u * u);
    me.facing = pivot.from + (pivot.to - pivot.from) * along;
    if (pivot.shuffle) {
      // (off the counter before his knee comes up to it, off a seat as he goes round)
      const eased = pivot.shuffle.early ? smooth(Math.min(1, u / COUNTER_EASED)) : along;
      me.x += pivot.shuffle.x * (eased - pivot.shuffled);
      me.z += pivot.shuffle.z * (eased - pivot.shuffled);
      pivot.shuffled = eased;
    }
    turnV = (((pivot.to - pivot.from) * 30 * u * u * (1 - u) * (1 - u)) / pivot.dur) * turnPace;
    // (his feet's places turned a little ahead of his hips, so his legs step round as his hips go: given his hips' own
    // stance, they stepped only once his hips had left them behind, and the pivot waited on them, a half turn 0.95 s
    // where Kenneth asked 0.6 to 0.7, round 6)
    // roomierWay may choose more than half a turn. Keep that signed arc for both
    // the lead foot and his gaze. Wrapping it to ±π sent them the wrong way first.
    const ahead = clamp(pivot.to - me.facing, -KEEPER_PIVOT.feetAhead, KEEPER_PIVOT.feetAhead);
    if (KEEPER_PIVOT.feetAhead > 0) footSpots = [stepsAhead(0, me.facing + ahead), stepsAhead(1, me.facing + ahead)];
    pivot.took += dt;
    if (u < 1) return false;
    pivoted = `${Math.abs(pivot.to - pivot.from).toFixed(2)} rad in ${pivot.took.toFixed(2)} s`;
    pivot = null;
    footSpots = null;
    turnV = 0;
    return true;
  }
  /** whether a free hand of his is still coming down from over the bar or the back counter, and the share of its pace he
   *  turns at for it */
  let handUp = false, turnPace = 1;
  /** how long his right hand has been on its way back off the cask, his work there left (s; 0 it isn't out over it) */
  let outOver = 0;
  /** whether it's still being drawn in past the cask's tap, his turn begun */
  let offCaskYet = false;
  /** the heading he's asked to take now (room rad: the lab reads how long he stands before he turns to it) */
  let askedFacing = 0;
  /** his last pivot, said: how far it turned and how long it took */
  let pivoted = '';
  /** the way his pelvis faces (room rad) */
  function hipsFacing(): number {
    const ahead = _hipsAhead.set(0, 0, 1).applyQuaternion(keeper!.joints.hips.getWorldQuaternion(_hipsQ));
    ahead.applyQuaternion(g.getWorldQuaternion(_roomQ).invert());
    return Math.atan2(ahead.x, ahead.z);
  }
  /** whether he's squaring his feet before a pivot, and how long he has braked for it (s) */
  let squaring = false, brakedFor = 0;
  /** whether his planted feet stand too near each other or near crossed under his hips to pivot on */
  function feetBunched(): boolean {
    if (!keeper) return false;
    const { at } = feetNow();
    const apart = Math.hypot(at[0].x - at[1].x, at[0].z - at[1].z);
    const across = (at[0].x - at[1].x) * Math.cos(me.facing) - (at[0].z - at[1].z) * Math.sin(me.facing);
    return apart < PIVOT_FEET.square || across < PIVOT_FEET.square;
  }
  /** how far one of his feet is ahead of the other the way he faces (m) */
  function feetSplit(): number {
    if (!keeper) return 0;
    const { at } = feetNow();
    return Math.abs((at[0].x - at[1].x) * Math.sin(me.facing) + (at[0].z - at[1].z) * Math.cos(me.facing));
  }
  /** how fast a pivot's clock may go (a share): slowed while his planted feet stand under `PIVOT_FEET` apart across
   *  his hips, to `PIVOT_HELD` as they near crossing */
  function feetKeepUp(): number {
    if (!keeper) return 1;
    const { at, down } = feetNow();
    // (each planted foot on its own side of his pelvis, which leads his facing as he turns, the other up or down: read
    // across his facing, and only with both down, the pivot went on at its pace as his hips swung past a planted foot
    // while the other stepped, and his feet read 0.9 cm crossed, `lab tavern`'s hops)
    const hips = hipsFacing(), cx = Math.cos(hips), sx = -Math.sin(hips);
    let side = Infinity;
    for (const i of [0, 1] as const) {
      if (!down[i]) continue;
      const out = ((at[i].x - me.x) * cx + (at[i].z - me.z) * sx) * (i === 0 ? 1 : -1);
      side = Math.min(side, out);
    }
    if (side === Infinity) return 1;
    return clamp((side - PIVOT_FEET.held) / (PIVOT_FEET.free - PIVOT_FEET.held), PIVOT_HELD, 1);
  }
  /** his pivot under way: where he turns from and to (rad), how long it's gone and takes (s) */
  let pivot: {
    from: number; to: number; t: number; took: number; dur: number;
    /** how far his middle eases over the turn, away from a seat his knees would swing into (room m), and how much of it is done */
    shuffle: Shuffle | null; shuffled: number;
  } | null = null;
  /** where his head looks as he pivots: ahead of his hips by a share of the turn left, at his eyes' height (world) */
  function pivotLook(): Vec3 | null {
    if (!pivot) return null;
    const ahead = me.facing + (pivot.to - me.facing) * KEEPER_PIVOT.lead;
    return W(me.x + Math.sin(ahead) * 2, 1.6, me.z + Math.cos(ahead) * 2);
  }
  /** standing, how fast he may turn as a share of his turn's pace: slower while a planted foot is left turned well
   *  behind his hips, so his feet step round under him and never cross (turned on at a steady pace, his hips led his
   *  planted feet and they read crossed, `lab tavern`) */
  const feetCaughtUp = (): number => {
    if (!keeper) return 1;
    let lag = 0;
    for (const foot of keeper.legs.feet) {
      if (foot.state !== 'plant') continue;
      lag = Math.max(lag, Math.abs(Math.atan2(Math.sin(me.facing - foot.yaw), Math.cos(me.facing - foot.yaw))));
    }
    return lag > FEET_LAG_MOST ? 0.25 : 1;
  };

  // --- the mug slid across, and the hero's own hands: taken up, drunk, set down ---
  function slideOn(dt: number): void {
    if (!sliding) return;
    sliding.t += dt;
    const k = Math.min(1, sliding.t / sliding.dur), mesh = meshes[sliding.id];
    if (mesh.parent !== g) g.attach(mesh);
    mesh.quaternion.identity();
    mesh.scale.setScalar(1);
    mesh.position.copy(sliding.way.at(slidShare(k)));
    if (k < 1) return;
    const s = sliding;
    sliding = null;
    // (come to rest before him, where it waits for a hero to take it up by E: never handed over by itself, "the mug
    // waits on the counter", Kenneth's round 3; any hero in the tavern may take it, `offerMug`)
    void s;
  }
  /** this game's own hero and the mug he's drinking from: taken off the bar as his hand reaches it, set down empty
   *  where his hand puts it at its end (on the bar, or the nearest table if he's walked off from it) */
  let drinking = -1, choosing = false;
  function reserve(who: string, brew: BrewId) {
    const hero = heroById(who);
    if (!hero || offDuty('bertram')) return false;
    const table = service.reserve(who, brew, hero.cls.id === 'ranger');
    if (!table) return false;
    asked.push({ who, brew, table });
    return true;
  }
  function releaseSeat(who: string) {
    const order = service.forHero(who);
    if (!order) return;
    const pending = asked.findIndex(a => a.table === order);
    if (pending >= 0) asked.splice(pending, 1);
    if (order.id !== undefined && ledger.get(order.id).place.at === 'hero') {
      settleFromHand(order.id);
      const hero = heroById(who);
      if (hero?.casting?.skill.def.ale) hero.standDown();
    }
    service.release(who);
  }
  function handleCup(who: string, action: unknown, id: number) {
    const order = service.forHero(who);
    if (!order || order.id !== id) return;
    const state = service.state(who);
    if (action === 'grab' && state === 'Served') {
      if (ledger.mugs.some(m => m.place.at === 'hero' && m.place.who === who)) return;
      ledger.move(id, { at: 'hero', who }, { for: who, held: true });
    } else if (state === 'Holding' && action === 'drink') {
      ledger.move(id, { at: 'hero', who }, { for: who, held: false });
    } else if (state === 'Holding' && action === 'down') {
      order.returning = true;
      ledger.rev++;
    } else if (action === 'rest' && (state === 'Returning' || state === 'Drinking')) {
      const empty = state === 'Drinking';
      order.returning = false;
      ledger.move(id, { at: 'table', ...order.spot }, { for: who, full: empty ? .03 : 1, held: false, dirty: empty });
      sfx.mugSlide(.12);
    }
  }

  // Played by the same ale cast as a bar order. Pause at the lift, reverse
  // just that lift to set down a full mug, or let the swallows run to the end.
  function seatedDrink(hero: Player, mug: Mug, order: TableOrder, dt: number) {
    const c = hero.casting;
    drinkChoice.shown = choosing = false;
    if (!c?.skill.def.ale) {
      if (drinking === -2) return;
      if (!hero.chessPose && hero.drinkAle(hero.pos.clone(), mug.brew)) drinking = mug.id;
      return;
    }
    if (drinking !== mug.id) return;
    if (order.returning) c.t = Math.max(0, c.t - dt * 2);
    else if (mug.held) c.t = Math.min(c.t, HOLD_AT * c.dur);
    const k = c.t / c.dur;
    if (order.returning ? k <= .005 : k >= ALE_BEATS.setDown) {
      const id = mug.id, who = order.who;
      drinking = -2;
      if (order.returning) hero.standDown();
      tell({ t: 'tv?', a: 'cup', action: 'rest', id }, () => handleCup(who, 'rest', id));
    } else if (!mug.held) ledger.fill(mug.id, Math.max(.03, 1 - Math.max(0, k - .26) / .42));
  }
  function myDrink(dt: number): void {
    const hero = G.player, c = hero?.casting, id = myId();
    if (!hero) return;
    const k = c?.skill.def.ale ? c.t / c.dur : -1;
    const mine = ledger.mugs.find((m) => m.place.at === 'hero' && m.place.who === id);
    const order = mine && service.forMug(mine.id);
    if (order && mine) return seatedDrink(hero, mine, order, dt);
    // (a mug come into his hand by the host's word: his drink begun, held at the lift until he picks)
    if (k < 0 && drinking < 0 && mine && mine.full > 0.5) {
      if (hero.drinkAle(takenFrom ?? hero.pos.clone(), mine.brew)) {
        drinking = mine.id;
        choosing = !!mine.held;
      }
      return;
    }
    if (k < 0) {
      // (his drink cut short with the mug still full in his hand, by a stagger or a run: put down where he is)
      if (drinking >= 0 && mine?.id === drinking && mine.full > 0.5) putDown(hero, false);
      drinking = -1;
      choosing = false;
      drinkChoice.shown = false;
      return;
    }
    // (gone from his hand as he leaves the tavern with it undrunk, back where he took it from for anyone to take: "once
    // you exit the tavern you lose the cup", Kenneth's round 4)
    if (choosing && G.arena.room !== 'tavern' && KEEPER_TAKE.door) {
      putDown(hero, true);
      return;
    }
    // (held at the lift while he chooses, walking about with it as he likes: drink it, or put it down, by E and F or
    // the buttons, `drinkChoice`)
    drinkChoice.shown = choosing;
    if (choosing) {
      if (k > HOLD_AT) c!.t = HOLD_AT * c!.dur;
      // (E the thing the pointer is on, a seat or a villager, and the drink's otherwise: both on E, he sat down and drank
      // at once, "if mouse is over seat and you press E, is instead has you sit down, if mouse is not over a Seat then
      // you drink the drink", Kenneth's round 5)
      const eElsewhere = ePointedElsewhere();
      drinkChoice.eDrinks = !eElsewhere || KEEPER_TAKE.bothE;
      drinkChoice.downable = !!putDownSpot(hero);
      if (wasPressed('e') && (!eElsewhere || KEEPER_TAKE.bothE)) pick('drink');
      else if (wasPressed('f')) pick('down');
      return;
    }
    if (drinking >= 0 && k >= ALE_BEATS.setDown && ledger.get(drinking).place.at === 'hero') {
      const mug = drinking, hand = hero!.model.root.getObjectByName('mug')?.getWorldPosition(new Vec3()) ?? hero!.pos.clone();
      // (on the top nearest him clear of what stands on it, as a mug put down full is: set by the table's middle and
      // its reach alone, a mug drunk at the chess table went down on the board among the pieces, "make sure cups are
      // placed around board as well", Kenneth's)
      const at = room(hand), down = putDownSpot(hero!) ?? setDownAt(at, room(hero!.pos));
      drinking = -2;
      tell({ t: 'tv?', a: 'down', id: mug, ...down }, () => ledger.move(mug, down.y === BAR.top ? { at: 'bar', x: down.x, z: down.z } : { at: 'table', ...down }, { full: 0.03, dirty: true }));
    } else if (drinking >= 0) ledger.fill(drinking, Math.max(0.03, 1 - Math.max(0, k - 0.26) / 0.42));
  }
  /** what he picks of his ale, held at the lift: drunk on from there, or put down full where he is */
  function pick(what: DrinkPick): void {
    if (!choosing || drinking < 0 || !G.player) return;
    if (what === 'down') {
      // (on a top in his reach alone: none near, F waits, its button greyed)
      if (!putDownSpot(G.player)) return;
      putDown(G.player, true);
      return;
    }
    choosing = false;
    drinkChoice.shown = false;
    const id = drinking;
    tell({ t: 'tv?', a: 'drink', id }, () => ledger.move(id, ledger.get(id).place, { held: false }));
  }
  drinkChoice.choose = pick;
  /** his mug put down full on the bar before him or the table he's by, for any hero to take up again; his drink
   *  given up (`stand`: by his choice, his hands let go of it; cut short, they already have) */
  function putDown(hero: Player, stand: boolean): void {
    const id = drinking, full = ledger.get(id).full;
    // (back where he took it from: he stands still holding it, so it's within his reach; set where his hand was, it
    // jumped half a metre along the bar in a frame, `lab tavern`)
    const hand = hero.model.root.getObjectByName('mug')?.getWorldPosition(new Vec3()) ?? hero.pos.clone();
    // (on the top nearest him, at his side of it, a hand's width in from its edge, set down from his hand: put back
    // where he took it, it went back on the counter across the room, "it should be placed not back on the counter but
    // at the nearest table (to the closest side you are to it)", Kenneth's round 5. Out of the door, where he took it:
    // "once you exit the tavern you lose the cup", round 4)
    const leaving = G.arena.room !== 'tavern';
    // (the canary's: back on the counter whatever's nearest, where he took it or before him across it)
    const counter = () => takenPlace ?? { x: BAR.x - 0.1, z: clamp(room(hero.pos).z, BAR.from + 0.2, BAR.to - 0.15), y: BAR.top };
    const down = (leaving ? takenPlace : KEEPER_TAKE.toCounter ? counter() : putDownSpot(hero)) ?? takenPlace ?? setDownAt(room(hand), room(hero.pos));
    if (!leaving) settling.set(id, { from: room(hand), t: 0 });
    drinking = -2;
    choosing = false;
    drinkChoice.shown = false;
    if (stand) hero.standDown();
    said(`mug ${id} put down ${leaving ? 'leaving' : ''} to ${down.x.toFixed(2)}, ${down.z.toFixed(2)} at ${down.y.toFixed(2)}${isGuest() ? ', asked of the host' : ''}`);
    tell({ t: 'tv?', a: 'down', id, ...down, full }, () => ledger.move(id, down.y === BAR.top ? { at: 'bar', x: down.x, z: down.z } : { at: 'table', ...down }, { full, dirty: false, held: false }));
  }
  /** the last few takes and put-downs on this game, as they went (the lab's co-op tavern reads them) */
  let downSaid = '';
  const said = (event: string) => { downSaid = [...downSaid.split(' / ').filter(Boolean).slice(-4), `${clock.toFixed(1)}s ${event}`].join(' / '); };

  // --- a full mug waiting on a top: outlined as the pointer is on it within his reach, taken up by E ---
  /** the mug E takes up now (-1: none), the one outlined, and where his hand took it from (world) */
  let offerSaid = '';
  let offered = -1, outlinedMug = -1, takenFrom: Vec3 | null = null;
  /** the top and spot he took it from (room m), where it's put down again */
  let takenPlace: { x: number; z: number; y: number } | null = null;
  const onScreen = new Vec3();
  /** how far from the pointer mug `id` is drawn (css px at its rim's height), or Infinity past `MUG_PICK` (a share of
   *  the window's height: a fingertip round the mug as drawn, which is a few px across from above) */
  const fromPointer = (id: number, px: number, py: number): number => {
    meshes[id].getWorldPosition(onScreen);
    onScreen.y += MUG.up;
    onScreen.project(G.camera);
    const x = ((onScreen.x + 1) / 2) * innerWidth, y = ((1 - onScreen.y) / 2) * innerHeight;
    const apart = Math.hypot(x - px, y - py);
    return onScreen.z < 1 && apart < MUG_PICK * innerHeight ? apart : Infinity;
  };
  /** the mug the pointer is on (-1: none), a click's walk to take one, and whether this frame's click was a mug's */
  let pointedAt = -1, goingFor = -1, clickTook = false;
  takeKeyWhen(() => offered >= 0 || (choosing && !ePointedElsewhere()));
  takeClickWhen(() => {
    const took = clickTook;
    clickTook = false;
    return took;
  });
  /** The mug this game's hero would take up by E: the one the pointer is on within his reach (by the keyboard and
   *  mouse, as a seat is pointed at: "chosen by what the pointer highlights", Kenneth's round 3), or with no pointer
   *  (touch, the close views' crosshair) the nearest within it; any hero's, never one already in a hand. */
  function offerMug(): void {
    const hero = G.player;
    offered = -1;
    pointedAt = -1;
    offerSaid = `none free (room ${G.arena.room}, casting ${!!hero?.casting}, drinking ${drinking})`;
    if (hero && takeFree()) {
      const at = room(hero.pos), point = pointerNow();
      const waiting = ledger.mugs.filter((m) => !service.forMug(m.id) && (m.place.at === 'bar' || m.place.at === 'table') && m.full > 0.5 && sliding?.id !== m.id);
      // (the one the pointer is on, the mouse's from above or the crosshair through the eyes and over the shoulder,
      // within a room's length; then within his reach it's his to take by E, and further off a click walks him to it)
      if (point) pointedAt = mugAt(point.x, point.y, waiting, POINTED_MOST);
      const apart = (id: number) => {
        const place = ledger.get(id).place as { x: number; z: number };
        return Math.hypot(place.x - at.x, place.z - at.z);
      };
      if (pointedAt >= 0 && apart(pointedAt) < MUG_REACH) offered = pointedAt;
      // (pointing at nothing, the one he stands very close to: "or if you are very low to it", Kenneth's round 4; the
      // pointer or crosshair on Bertram is his talk's)
      if (KEEPER_TAKE.near && pointedAt < 0 && !(point && objectPointed(point.x, point.y))) {
        let best = Math.min(MUG_NEAR, objectNearAt());
        for (const m of waiting) if (apart(m.id) < best) { best = apart(m.id); offered = m.id; }
      }
      offerSaid = `${waiting.length} waiting, pointed at ${pointedAt}, a pointer ${point ? 'there' : 'none'}`;
      // (a click's walk to it finished as he comes within reach; given up if he walked off by the keys)
      if (goingFor >= 0) {
        if (!waiting.some((m) => m.id === goingFor) || (!hero.walkTo && apart(goingFor) >= MUG_REACH)) goingFor = -1;
        else if (apart(goingFor) < MUG_REACH) {
          hero.walkTo = null;
          takeMug(goingFor);
          goingFor = -1;
        }
      }
    }
    const shown = offered >= 0 ? offered : pointedAt;
    if (shown !== outlinedMug) {
      outline(shown >= 0 ? meshes[shown] : null, 0xffffff);
      outlinedMug = shown;
    }
    takeHint(offered);
    if (offered < 0 || !wasPressed('e')) return;
    spendPress('e');
    takeMug(offered);
  }
  /** whether this game's hero is free to take a mug up: in the tavern, not drinking, none in his hand */
  const takeFree = (): boolean => !!G.player && G.arena.room === 'tavern' && !storeyApart(false) && !G.player.casting && drinking < 0
    && !ledger.mugs.some((m) => m.place.at === 'hero' && m.place.who === myId());
  /** mug `id` taken up: asked of the host, who rules who took it first (`takeFor`) */
  function takeMug(id: number): void {
    const who = myId();
    takenFrom = meshes[id].getWorldPosition(new Vec3());
    const was = ledger.get(id).place as { at: string; x: number; z: number; y?: number };
    takenPlace = { x: was.x, z: was.z, y: was.at === 'bar' ? BAR.top : was.y ?? TABLES.smallTable.top };
    tell({ t: 'tv?', a: 'took', id }, () => takeFor(id, who));
  }
  /** where the pointer is on the page (css px): the mouse's, or through the eyes and over the shoulder the crosshair's
   *  at the middle; none on touch, which takes a mug by a tap or by standing close */
  const pointerNow = (): { x: number; y: number } | null => {
    if (input.touchMode) return null;
    if (input.centerAim) return { x: innerWidth / 2, y: innerHeight / 2 };
    return cursorRay() ? { x: input.mouse.x, y: input.mouse.y } : null;
  };
  /** the mug of `among` drawn nearest (`x`, `y`) on the page, within a fingertip of it and `far` m of the hero, or -1 */
  function mugAt(x: number, y: number, among: readonly Mug[], far: number): number {
    G.camera.updateMatrixWorld();
    const at = room(G.player.pos);
    let best = Infinity, found = -1;
    for (const m of among) {
      const place = m.place as { x: number; z: number };
      if (Math.hypot(place.x - at.x, place.z - at.z) > far) continue;
      const d = fromPointer(m.id, x, y);
      if (d < best) { best = d; found = m.id; }
    }
    return found;
  }
  // (a click or a tap on a waiting mug takes it, within reach, or walks him to it to take it: "Or you can just click
  // on the cup to grab it", Kenneth's round 4; the press is the mug's, never his walk's or a blow's)
  const waitingNow = () => ledger.mugs.filter((m) => (m.place.at === 'bar' || m.place.at === 'table') && m.full > 0.5 && sliding?.id !== m.id);
  /** where a press is on the page: the crosshair's, the screen's middle, in the close views (the pointer locked) */
  const pressAt = (x: number, y: number) => (input.centerAim ? { x: innerWidth / 2, y: innerHeight / 2 } : { x, y });
  claimPointWhen((x, y) => {
    const at = pressAt(x, y);
    return !!keeper && takeFree() && mugAt(at.x, at.y, waitingNow(), POINTED_MOST) >= 0;
  });
  addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || !keeper || !KEEPER_TAKE.click || !takeFree() || e.target !== G.renderer.domElement) return;
    if (overPanels.at(e.clientX, e.clientY)) return;
    const press = pressAt(e.clientX, e.clientY);
    const id = mugAt(press.x, press.y, waitingNow(), POINTED_MOST);
    if (id < 0) return;
    e.preventDefault();
    e.stopPropagation();
    clickTook = true;
    const place = ledger.get(id).place as { x: number; z: number }, at = room(G.player.pos);
    if (Math.hypot(place.x - at.x, place.z - at.z) < MUG_REACH) {
      takeMug(id);
      return;
    }
    // (walked to the bar's front or the table's side nearest him, within reach of it)
    const toward = V(at.x - place.x, 0, at.z - place.z).normalize().multiplyScalar(MUG_REACH * 0.6);
    goingFor = id;
    G.player.walkTo = W(place.x + toward.x, 0, place.z + toward.z).setY(0);
  }, true);
  /** the prompt to take the mug offered, over it: the village's objects' own (`promptArt`) */
  let hint: Label | null = null, hintFor = -1;
  function takeHint(id: number): void {
    hintFor = id;
    if (hint || id < 0) return;
    hint = anchorLabel(ORDER.tag, () => {
      if (hintFor < 0 || G.arena.room !== 'tavern') return null;
      const top = meshes[hintFor].getWorldPosition(new Vec3());
      return { x: top.x, y: top.y + 0.18, z: top.z };
    }, true);
    hint.ay = 0.5;
    hint.show(promptArt('E', 'Take', { face: 'display', size: 14, weight: 700, spacing: 0.5, color: '#ffe7b0' }));
  }
  const pickedFrom = new Map<number, Extract<MugPlace, { at: 'bar' | 'table' }>>();
  /** mug `id` into hero `who`'s hand if it still waits full on a top (the host's word: the first to ask has it) */
  function takeFor(id: number, who: string): void {
    const m = ledger.get(id);
    if (!m || service.forMug(id) || (m.place.at !== 'bar' && m.place.at !== 'table') || m.full <= 0.5) return;
    if (who !== myId()) pickedFrom.set(id, m.place);
    ledger.move(id, { at: 'hero', who }, { full: m.full, held: true, for: who });
  }

  function guestLeft(id: string): void {
    releaseSeat(id);
    for (let index = asked.length - 1; index >= 0; index--) {
      if (asked[index].who === id) asked.splice(index, 1);
    }
    for (const mug of ledger.mugs) {
      if (mug.place.at !== 'hero' || mug.place.who !== id) continue;
      const place = pickedFrom.get(mug.id);
      if (!place) continue;
      ledger.move(mug.id, place, { full: mug.held ? mug.full : 0.03, dirty: !mug.held, held: false });
      pickedFrom.delete(mug.id);
    }
  }
  /** a partner's drink as the host's ledger has it: held at the lift while his mug is held, let go once it's down */
  const holders = new Set<string>();
  function partnersDrink(dt: number): void {
    const now = new Set<string>();
    for (const mug of ledger.mugs) {
      if (mug.place.at !== 'hero' || mug.place.who === myId()) continue;
      now.add(mug.place.who);
      const c = heroById(mug.place.who)?.casting;
      if (service.forMug(mug.id)?.returning && c?.skill.def.ale) c.t = Math.max(0, c.t - dt * 2);
      if (mug.held && c?.skill.def.ale && c.t > HOLD_AT * c.dur) c.t = HOLD_AT * c.dur;
    }
    // (a partner's mug put down undrunk: his copy's drink given up too)
    for (const who of holders) {
      if (now.has(who)) continue;
      const hero = heroById(who), c = hero?.casting;
      if (c?.skill.def.ale && c.t < ALE_BEATS.setDown * c.dur) hero!.standDown();
    }
    holders.clear();
    for (const who of now) holders.add(who);
  }
  /** whether a mug in a hero's hand is still on its way there: shown where it stood until his hand takes it */
  function stillReached(m: Mug): boolean {
    if (m.place.at !== 'hero') return false;
    const c = heroById(m.place.who)?.casting;
    return !c?.skill.def.ale || c.t / c.dur < TAKEN;
  }
  /** Where `hero` puts a mug down: on the top nearest him (a table, or the bar) within `PUT_DOWN.reach` of his middle,
   *  at the point of its edge nearest him, `PUT_DOWN.inset` in from it, slid along the edge to the nearest spot clear
   *  of the mugs and the candles and tankards on it; none with no top in reach. */
  function putDownSpot(hero: Player): { x: number; z: number; y: number } | null {
    const at = room(hero.pos);
    const tops: TableTop[] = [...TABLE_TOPS, { name: 'bar', x: BAR.x, z: (BAR.from + BAR.to) / 2, top: BAR.top, hx: BAR.half, hz: (BAR.to - BAR.from) / 2 }];
    let best: TableTop | null = null, past = Infinity;
    for (const t of tops) {
      const d = pastEdge(t, at.x, at.z);
      if (d < past) { best = t; past = d; }
    }
    if (!best || past > PUT_DOWN.reach) return null;
    const e0 = edgeNear(best, at.x, at.z), along = { x: -e0.nz, z: e0.nx };
    for (const shift of PUT_DOWN.shifts) {
      const e = edgeNear(best, at.x + along.x * shift, at.z + along.z * shift);
      const x = e.x - e.nx * PUT_DOWN.inset, z = e.z - e.nz * PUT_DOWN.inset;
      if (pastEdge(best, x, z) > -PUT_DOWN.inset * 0.5) continue;
      if (best.name === 'bar' && !reachedOnBar(x, z)) continue;
      const clear = ledger.mugs.every((m) => !('x' in m.place) || Math.hypot(m.place.x - x, m.place.z - z) > PUT_DOWN.apart)
        && TOP_THINGS.every((o) => Math.hypot(o.x - x, o.z - z) > (o.room ?? PUT_DOWN.apart));
      if (clear) return { x, z, y: best.top };
    }
    return null;
  }
  /** Whether E is something else's now: a seat outlined under the pointer, a village thing pointed at, or a window
   *  open over the room. */
  function ePointedElsewhere(): boolean {
    if (!G.player) return false;
    // (with a mug in hand and the pointer on Bertram, E opened his talk and drank the ale too: the open card lay under
    // the pointer, and E was the drink's again; and so E to put the talk away drank behind it and left it open, #1689)
    if (dialogOpen() && !KEEPER_TAKE.behindDialog) return true;
    // (and the sit's while it's asked for or under way: the hero's update reads E first, and asked, the seat's outline
    // is let go, so read after it the press found no seat and drank too, "it forces to drink the drink first",
    // Kenneth's round 6)
    const sit = G.player.sitting;
    if (sit.pointed || (sit.asking && !KEEPER_TAKE.sitLate)) return true;
    const p = pointerNow();
    return !!p && objectPointed(p.x, p.y);
  }
  /** where an empty mug goes down: on the bar before him if he stands by it, else on the nearest table */
  function setDownAt(hand: Vec3, feet: Vec3): { x: number; z: number; y: number } {
    const fromBar = BAR.x - BAR.half - feet.x;
    if (fromBar < SET_DOWN_WITHIN && feet.z > BAR.from - 0.3 && feet.z < BAR.to + 0.3) {
      // (set over the bar's middle, as far as his arm puts it: the keeper reaches it from his side)
      // (never in the keg or a cup of the house's, which stand along that line)
      const x = BAR.x - 0.1;
      return { x, z: standsOnBar(x, clamp(hand.z, BAR.from + 0.2, BAR.to - 0.15), onBarNow(-1)), y: BAR.top };
    }
    const t = Object.values(TABLES).sort((a, b2) => Math.hypot(a.x - feet.x, a.z - feet.z) - Math.hypot(b2.x - feet.x, b2.z - feet.z))[0];
    const d = Math.hypot(feet.x - t.x, feet.z - t.z) || 1;
    // (kept off what stands on the top, the chess board and its catches among them: out to a hand's width in from a
    // round top's edge where its reach's spot is taken)
    let out = t.reach * 0.6;
    const taken = (o: number) => TOP_THINGS.some((thing) => Math.hypot(thing.x - (t.x + (feet.x - t.x) / d * o),
      thing.z - (t.z + (feet.z - t.z) / d * o)) <= (thing.room ?? PUT_DOWN.apart));
    if (taken(out) && 'r' in t) out = t.r - PUT_DOWN.inset;
    return { x: t.x + (feet.x - t.x) / d * out, z: t.z + (feet.z - t.z) / d * out, y: t.top };
  }
  /** a change to the ledger this game asks for: done here alone or as the host, else asked of the host */
  function tell(m: Record<string, unknown>, apply: () => void): void {
    if (isGuest()) tavernLink.send(m, tavernLink.host());
    else apply();
  }

  // --- co-op: the host tells, a guest takes the host's word ---
  onMessages(['tv', 'tv?'], (m, from) => {
    if (m.t === 'tv?' && isHost()) {
      const id = Number(m.id);
      if (m.a === 'table') {
        if (!reserve(from, BREW_IDS.find(b => b === m.brew) ?? 'ale')) {
          tavernLink.send({ t: 'tv', mugs: ledger.snapshot(), orders: service.snapshot() }, from);
        }
        return;
      }
      if (m.a === 'leaveSeat') return releaseSeat(from);
      if (m.a === 'cup') return handleCup(from, m.action, id);
      const place = ledger.get(id)?.place;
      if ((m.a === 'drink' || m.a === 'down') &&
          (place?.at !== 'hero' || place.who !== from || service.forMug(id))) return;
      if (m.a === 'ale') asked.push({ who: from, brew: BREW_IDS.find((id) => id === m.brew) ?? 'ale' });
      else if (m.a === 'talk') partnerCalled = PARTNER_TALK;
      else if (m.a === 'stay') partnerTalk = { who: from, left: PARTNER_TALK };
      else if (m.a === 'took') {
        said(`asked for mug ${id} by ${from}, it was at ${ledger.get(id)?.place.at}`);
        takeFor(id, from);
      }
      else if (m.a === 'drink' && ledger.get(id)?.place.at === 'hero') ledger.move(id, ledger.get(id).place, { held: false });
      else if (m.a === 'down') said(`asked to put mug ${id} down, it was at ${ledger.get(id)?.place.at}`);
      if (m.a === 'down' && ledger.get(id)?.place.at === 'hero') {
        const y = Number(m.y), place = y === BAR.top ? { at: 'bar' as const, x: Number(m.x), z: Number(m.z) } : { at: 'table' as const, x: Number(m.x), z: Number(m.z), y };
        // (put down undrunk: full and clean, for any hero to take up; drunk, empty and the keeper's to clear)
        const full = m.full === undefined ? 0.03 : Number(m.full);
        ledger.move(id, place, { full, dirty: full <= 0.5, held: false });
        pickedFrom.delete(id);
      }
      return;
    }
    if (m.t === 'tv' && isGuest() && from === tavernLink.host()) {
      if (Array.isArray(m.mugs)) {
        ledger.restore(m.mugs as Mug[]);
        if (Array.isArray(m.orders)) service.restore(m.orders as TableOrder[]);
      }
      if (m.k) guestFrame = m.k as KeeperFrame;
    }
  });
  let toldRev = -1, muted = false;
  function tellGuests(dt: number): void {
    if (!isHost() || muted) return;
    if (ledger.rev !== toldRev) { toldRev = ledger.rev; tavernLink.send({ t: 'tv', mugs: ledger.snapshot(), orders: service.snapshot() }); }
    toldAt += dt;
    if (toldAt < TOLD_EVERY) return;
    toldAt = 0;
    // (his place, to the partners in the tavern alone: ten a second to every game, fights and all, was one more stream
    // a room of eight paid for; one who comes in hears it within a tenth of a second)
    const inside = tavernLink.inTavern().map((partner) => partner.id);
    if (!inside.length) return;
    // (his hands with what they hold, whatever he's at: his serving hand alone told, a partner saw him sweep and wipe with
    // empty hands at his sides, "watch same scenery on both", Kenneth)
    const mm = (v: number) => Math.round(v * 1000) / 1000;
    const slid = sliding && sliding.way.at(slidShare(Math.min(1, sliding.t / sliding.dur)));
    const over = drawing ?? (slid && { id: sliding!.id, x: slid.x, z: slid.z });
    const frame: KeeperFrame = {
      me: [me.x, me.z, me.facing, me.speed].map(mm), b: [body.bend, body.crouch, body.weightForward ?? 0].map(mm),
      h: [inHand, holding === 'broom' ? 1 : holding === 'poker' ? 2 : 0],
      L: hands.hand(body.left), R: hands.hand(body.right),
      look: body.look ? room(body.look).toArray().map((v) => Math.round(v * 20) / 20) : undefined,
      pad: padSaid ? [TOPS_UNDER.findIndex((top) => top.x === padSaid!.top.x && top.z === padSaid!.top.z), mm(room(padSaid.at).x), mm(room(padSaid.at).z)] : undefined,
      grip: holding === 'broom' ? mm(broomGrip) : undefined, ale: pouring ?? undefined,
      draw: over ? [over.id, mm(over.x), mm(over.z)] : undefined, stir: stirred > 0.9 ? 1 : undefined,
    };
    // (still as he was, told once a second)
    const said = inside.join() + JSON.stringify(frame);
    sinceTold += TOLD_EVERY;
    if (said === toldSaid && sinceTold < 1) return;
    toldSaid = said;
    sinceTold = 0;
    tavernLink.send({ t: 'tv', k: frame }, inside);
  }
  /** his hands as told (world/keeperTold.ts) */
  const hands = new KeeperTold(g, (name) => (name === 'mug' ? meshes[inHand] : name === 'broom' ? broom : name === 'poker' ? poker : keeper!.rag),
    { mug: CARRY.mug, broom: CARRY.broom, poker: CARRY.poker });
  let toldLeft: HandGoal | null = null, toldRight: HandGoal | null = null;
  /** `tool` taken into his hand as the host says, what he held stood back in its corner. */
  function holds(tool: typeof holding): void {
    if (tool === holding) return;
    if (holding) {
      const thing = holding === 'broom' ? broom : poker, was = holding;
      holding = null;
      keeper!.drop(thing, g);
      if (was === 'broom') regripBroom(0);
      leaning.letGo(thing, () => leanTool(was));
    }
    if (!tool) return;
    holding = tool;
    if (tool === 'broom') regripBroom(BROOM_TAKEN_AT);
    const thing = tool === 'broom' ? broom : poker;
    leaning.taken(thing);
    keeper!.carry(tool === 'broom' ? 'left' : 'right', thing);
  }
  function followHost(dt: number): void {
    if (!guestFrame?.me) return;
    const [x, z, f, sp] = guestFrame.me, k = Math.min(1, dt * 10);
    me.x = lerp(me.x, x, k); me.z = lerp(me.z, z, k);
    me.facing += Math.atan2(Math.sin(f - me.facing), Math.cos(f - me.facing)) * k;
    me.speed = sp;
    const [bend, crouch, weightForward = 0] = guestFrame.b ?? [0, 0], [hand, tool] = guestFrame.h ?? [-1, 0];
    clock += dt;
    frameFor = dt;
    leaning.step(dt);
    if (hand !== inHand) {
      if (inHand >= 0) {
        keeper!.drop(meshes[inHand], g);
        if (ledger.get(inHand).place.at === 'table') settleFromHand(inHand, true);
      }
      inHand = hand;
      if (inHand >= 0) keeper!.carry('left', meshes[inHand]);
    }
    holds(tool === 1 ? 'broom' : tool === 2 ? 'poker' : null);
    const { L, R, look, pad: wiped, grip, ale, draw, stir } = guestFrame;
    if (holding === 'broom') {
      slideBroom(grip ?? broomGrip, dt);
      broomHeldFor = L === 'broom' ? broomHeldFor + dt : 0;
    }
    // (carried on from as they were told, not from where his edges and his rag then took them: `poseFor`)
    toldLeft = hands.goal(L, toldLeft, k);
    toldRight = hands.goal(R, toldRight, k);
    body = {
      speed: sp, bend, crouch, weightForward, look: look ? W(look[0], look[1], look[2]) : null,
      left: toldLeft, right: toldRight,
    };
    const top = wiped && TOPS_UNDER[wiped[0]];
    padWanted = top ? { top, at: W(wiped[1], top.y + PAD_UNDER + PAD_ON, wiped[2]) } : null;
    showPad(dt);
    if (ale !== (pouring ?? undefined)) {
      if (pouring) streams[pouring].scale.setScalar(0.001);
      pouring = BREW_IDS.find((id) => id === ale) ?? null;
      if (pouring) {
        streams[pouring].scale.setScalar(1);
        if (G.arena.room === 'tavern') sfx.alePour(TASK.pour * 0.7);
      }
    }
    const from = drawing?.id === draw?.[0] ? drawing : null;
    drawing = draw ? { id: draw[0], x: lerp(from?.x ?? draw[1], draw[1], k), z: lerp(from?.z ?? draw[2], draw[2], k) } : null;
    if (stir) stirred = 1;
    rippleWater(dt);
  }

  // --- each frame: the brain where it runs (alone, or the host), his body where he's seen ---
  /** where his body was last posed, and the time since: posed only while the tavern is seen, his root kept with the
   *  brain every frame (posed then from where it last stood, a frame unposed read as his body jumping and a planted
   *  foot sliding) */
  const posedAt = new Vec3();
  let unposed = 0, ragFetch = 0;
  /** whether the tavern stood with nobody in it since he was last posed */
  let unseen = false;
  const ragHands: [Vec3, Vec3] = [new Vec3(), new Vec3()];
  /** how far out to his left (`side` 1) or his right (-1) a place is (m; `at` room m) */
  const asideOf = (at: { x: number; z: number }, side: number) =>
    ((at.x - me.x) * Math.cos(me.facing) - (at.z - me.z) * Math.sin(me.facing)) * side;
  /** His right hand's goal taken over the edge of the top he wipes or has wiped (keeperEdge.ts). */
  function byEdge(): void {
    const goal = body.right;
    if (!goal || goal.carried) return;
    keeper!.hands(ragHands);
    const hand = room(ragHands[1]), to = room(goal.at);
    // (and off the back counter, where it was carried over it: down to his belt at once, his fingers went 2 cm into its edge)
    const top = offTop(to, BAR_TOP) <= 0 ? BAR_TOP : offTop(hand, BACK_TOP) < 0 && offTop(to, BACK_TOP) > 0 ? BACK_TOP : wipedOn;
    if (!top) return;
    const lifting = liftingOff(hand, to, top), onto = offTop(to, top) <= 0, at = overEdge(hand, to, top, keeper!.ragTucked ? undefined : OVER.beside);
    // (coming up beside the top from his belt: wide of his chest)
    const close = onto && offTop(at, top) > 0 ? WIDE.up - asideOf(at, -1) : 0;
    if (close > 0) at.add(room(ahead(0, 0, -close))).sub(room(ahead(0, 0, 0)));
    const right: HandGoal = { ...goal, at: W(at.x, at.y, at.z) };
    if (lifting) Object.assign(right, { held: undefined, cup: undefined, flat: W(Math.sin(me.facing), 0, Math.cos(me.facing)) });
    body = { ...body, right };
  }
  /** Whether the pose works with his rag. */
  // (spread under his palm it's still the rag in his hand: read as put away as his hand opened on it, it was at his
  // hip under the towel he wiped with, and he went down to his hip for it to carry it over the cask, #1689)
  const ragWanted = () => body.right?.held === keeper!.rag || (wipes && !KEEPER_EDGE.through);
  /** His rag in his right hand only while the pose works with it, else tucked in his apron's tie at his hip, his hand
   *  putting it there or taking it out (from Kenneth's round 3: "no wipe in hand when pouring", "into his apron"; kept
   *  in his free hand, it was tucked as each pour began and his hand's way from his hip to the tap crossed his belly,
   *  `lab tavern`). */
  function keepRag(dt: number): void {
    const wants = ragWanted();
    if (wants !== keeper!.ragTucked) {
      ragFetch = 0;
      if (wants) byEdge();
      return;
    }
    ragFetch += dt;
    const pocket = keeper!.joints.hips.localToWorld(keeper!.tucksAt.clone());
    keeper!.hands(ragHands);
    // (his hand at his belt: tucked or taken there and then)
    const there = ragHands[1].distanceTo(pocket) < RAG_NEAR;
    // (down past his side: sent straight to his hip from the bottles' shelf his hand went through his belly, up to 4.8 cm
    // in, and his rag was at his hip with the hand still before his chest, `lab keeperday --parts quiet`, #1689)
    const over = ragHands[1].y - pocket.y, wide = smooth(clamp((over - RAG_DOWN.from) / RAG_DOWN.over, 0, 1));
    const wideOf = (front: number, aside: number) => pocket.clone().add(ahead(front * wide, 0, -aside * wide)).sub(ahead(0, 0, 0));
    // (never out over a top he stands at or walks by: off the bar's wipe along the aisle, it went 21 cm into the bar)
    // (the back counter, which he stands against to count his bottles, aside: his hand comes down between it and him)
    const atBack = offTop(room(ragHands[1]), BACK_TOP) < OVER.clear;
    const clear = (at: Vec3) => KEEPER_EDGE.through
      || TOPS_UNDER.every((top) => (top === BACK_TOP && atBack) || offTop(room(at), top) > OVER.clear);
    const down = [wideOf(RAG_DOWN.ahead, RAG_DOWN.aside), wideOf(0, RAG_DOWN.aside)].find(clear) ?? pocket;
    if (!there) {
      // (his elbow down as he draws it back: out to his side as he wipes, it winged up to his shoulder's height as he
      // turned from the bar, the rag hanging under it and his hand 2 cm into his chest)
      body = { ...body, right: { at: down, cup: true, comesDown: true } };
      byEdge();
    }
    // (put away, it's in his hand till the hand is there: set off from a table, it was at his hip with the hand still out
    // over the table, `lab tavern --film setOff`)
    if (!there && ragFetch < (KEEPER_EDGE.ragEarly ? RAG_DOWN.early : RAG_DOWN.most)) return;
    keeper!.tuckRag(!wants);
    // (by where it hangs now: as long as it was in his hand, it hung into the back counter the frame it was tucked)
    gatherRag();
    ragFetch = 0;
  }
  /** where a free hand of his hangs, swung `swing` ahead (room m; `side` 1 his left, -1 his right) */
  const hangsAt = (side: number, swing = 0) => room(ahead(HANGS.ahead + swing, HANGS.up, side * HANGS.side));
  /** the hands with nothing to do just now: which, and its side */
  const freeHands = () => ([['left', 1], ['right', -1]] as const).filter(([hand]) => !body[hand] && (hand === 'left' || keeper!.ragTucked));
  /** His free hands kept off the edge of a table he stands at or passes close (keeperEdge.ts). */
  function offTables(): void {
    if (!TABLES_WIPED.some((table) => offTop(me, table) < TABLE_REACHED)) return;
    for (const [hand, side] of freeHands()) {
      keeper!.hands(ragHands);
      const from = room(ragHands[side > 0 ? 0 : 1]);
      const beside = besideTable(from, hangsAt(side), hangsAt(side, HANGS.swings * Math.min(1, me.speed)), me, !!pivot || pace < 0.4, TABLES_WIPED);
      if (!beside) continue;
      const at = W(beside.at.x, beside.at.y, beside.at.z);
      // (no room for it between the table and his hip: ahead of his hip)
      const pinched = Math.min(WIDE.most, (WIDE.by - asideOf(beside.at, side)) * WIDE.ahead);
      if (pinched > 0) at.add(ahead(pinched, 0)).sub(ahead(0, 0));
      const flat = liftingOff(from, beside.at, beside.top) ? W(Math.sin(me.facing), 0, Math.cos(me.facing)) : undefined;
      body = { ...body, [hand]: flat ? { at, flat } : { at, cup: true } };
    }
  }
  /** His free hands between the bar and the back counter: one still up is brought down beside him, over the edge first
   *  where it lay on a counter; one hanging has its swing held in where it would take it into one (keeperEdge.ts). (Left
   *  to fall from where it let go, it was still up before him as he turned, and came down through the bar, 8 cm.) */
  const comingDown = [false, false], tipAt = new Vec3();
  /** how high the lowest of a hand's fingertips is (m) */
  const lowestTip = (h: Keeper['handBones'][number]) =>
    Math.min(...h.f.map((finger) => room(finger.j[finger.j.length - 1].localToWorld(tipAt.set(0, -finger.len[finger.len.length - 1], 0))).y));
  function inAisle(): void {
    handUp = false;
    comingDown[0] ||= !!body.left;
    comingDown[1] ||= !!body.right || !keeper!.ragTucked;
    if (KEEPER_EDGE.through || !AISLE_TOPS.some((top) => offTop(me, top) < TABLE_REACHED)) return;
    // (his right hand on its way to his belt for the rag too: it was still out by the cask as he turned from it)
    const lies = body.right && !body.right.held ? room(restingAt(keeper!.handBones[1], new Vec3())) : null;
    handUp = !!lies && AISLE_TOPS.some((top) => offTop(lies, top) < 0 && lies.y > top.y);
    const held: [number, number] = [0, 0], close: [number, number] = [0, 0];
    const planted = KEEPER_EDGE.intoTub && Math.abs(me.z - TUB.z) < 4 * TUB.r;
    for (const [hand, side] of freeHands()) {
      if (planted) {
        body = { ...body, [hand]: { at: W(BACK_TOP.x - TUB.r / 2, BACK.top + TUB.high / 2, TUB.z), cup: true } };
        continue;
      }
      const i = side > 0 ? 0 : 1, from = room(restingAt(keeper!.handBones[i], new Vec3()));
      // (once down it's his walk's again: asked by its height alone, it went from the one to the other and back 15 times a
      // second as it swung)
      comingDown[i] &&= from.distanceTo(hangsAt(side)) > OVER.beside && (from.y > BACK_TOP.y || AISLE_TOPS.some((top) => offTop(from, top) <= 0));
      if (!comingDown[i]) {
        const swings = HANGS.swings * Math.min(1, me.speed);
        held[i] = swingHeld([hangsAt(side, swings), hangsAt(side, -swings)], AISLE_TOPS);
        close[i] = heldIn(hangsAt(side), AISLE_TOPS);
        continue;
      }
      handUp = true;
      const near = AISLE_TOPS.find((top) => offTop(from, top) < OVER.beside), aside = asideOf(from, side);
      const before = roundBelly(aside, !!near);
      const down = downBetween(hangsAt(side, before && before - HANGS.ahead), me, AISLE_TOPS);
      if (before) down.y = Math.min(from.y, BAR_TOP.y + OVER.high);
      const at = near ? overEdge(from, down, near) : down;
      // (over an edge, as high as its own fingers hang under it: at a set height they went 5 to 9 cm through the bar's)
      if (near && at.y > near.y) at.y = Math.max(at.y, near.y + from.y - lowestTip(keeper!.handBones[i]) + OVER.near);
      body = { ...body, [hand]: { at: W(at.x, at.y, at.z), cup: true, comesDown: true } };
    }
    if (held[0] || held[1] || close[0] || close[1]) body = { ...body, armsStill: held, armsIn: close };
  }
  /** how high a hand must be to pass over the cask or its tap's lever where it is (room m; 0 beside them) */
  function overCask(hand: Vec3): number {
    // (on its left side he has its crown still to cross, his arm coming away to his right)
    const { x, y, z, r, long, lever } = KEEPER_CASK, round = r + OFF_CASK.over, off = Math.max(0, z - hand.z);
    const drum = off < round && hand.x < x + long / 2 + OFF_CASK.over ? y + Math.sqrt(round * round - off * off) : 0;
    return Math.hypot(hand.x - lever.x, hand.z - lever.z) < OFF_CASK.round ? lever.to + OFF_CASK.tap : drum;
  }
  /** His right hand let go of its work out over the cask, or beside it, drawn back to him beside its tap's lever before
   *  it goes down to his belt; `pivotTurn` waits for it, then goes slowly. (Sent straight to his belt as he turned, it
   *  was drawn through the drum, and the turn swept his forearm through the tap's lever.) */
  function offCask(dt: number): void {
    const goal = body.right, hand = room(restingAt(keeper!.handBones[1], new Vec3())), { lever, r } = KEEPER_CASK;
    const past = Math.hypot(hand.x - me.x, hand.z - me.z) - Math.hypot(lever.x - me.x, lever.z - me.z);
    // (one flat on the bar beside it is lifted first, by `byEdge`: shut on his rag there, his fingers went 6 cm into the bar)
    const out = hand.x < BAR.x + BAR.half && hand.y > BAR.top + OVER.flat && Math.abs(hand.z - KEEPER_CASK.z) < r + OFF_CASK.beside
      && past > -OFF_CASK.clear;
    offCaskYet = Boolean(OFF_CASK.waits && goal?.comesDown && out);
    if (!goal || !offCaskYet) {
      outOver = 0;
      return;
    }
    // (his turn goes on once his hand is nearly by the lever, and his hand on over it: let down to his belt from there,
    // his fingertips sank onto the lever's top as they passed it)
    outOver = past > OFF_CASK.past ? outOver + dt : 0;
    // (out to his right first, till his fist is by the lever's side: straight back, his fingertips went through its top;
    // and wide of the drum from beside it, where he stood knocking)
    const low = hand.y < KEEPER_CASK.y + r / 2;
    const inLine = clamp((hand.z - lever.z) / OFF_CASK.by + 1, 0, 1);
    const back = ahead(lerp(OFF_CASK.ahead, OFF_CASK.first, inLine), 0, -(low ? OFF_CASK.wide : OFF_CASK.aside));
    // (up faster than across: at one pace his fingertips went 2 cm into the drum's crown as they crossed it)
    const high = Math.max(overCask(hand), BAR.top + OVER.high);
    back.y = W(0, hand.y + clamp((high - hand.y) * OFF_CASK.quick, -0.15, 0.15), 0).y;
    // (his fist still shut on his rag: opened there, his fingers went into the drum he stood knocking on)
    const right = keeper!.ragTucked ? { ...goal, at: back } : { ...ragHold(back, acrossHim()), comesDown: true };
    body = { ...body, right, staysLeant: OFF_CASK.leant };
  }
  /** A hand reaching onto the bar, the counter or a table taken over its edge (keeperEdge.ts): straight from his side to
   *  a mug on the bar's far side, his left hand went 15 cm down through the bar's edge. */
  function reachOver(): void {
    for (const [hand, i] of [['left', 0], ['right', 1]] as const) {
      const goal = body[hand];
      // (the hand he wipes with is taken over already, by `byEdge`)
      if (!goal || goal.carried || (wipes && hand === 'right')) continue;
      keeper!.hands(ragHands);
      const from = room(ragHands[i]), to = room(goal.at), top = TOPS_UNDER.find((one) => offTop(to, one) <= 0);
      if (!top || to.y < top.y) continue;
      const over = offTop(from, top) <= 0;
      if (over && !goal.grip) continue;
      // (down onto it by what his fingers close round: by the back of his fist, never nearer than 8 cm, he was held 6 cm
      // over a mug's handle till his reach ran out, 2.5 s more a mug)
      const fist = keeper!.handBones[i], closing = goal.grip && !KEEPER_EDGE.byKnuckles
        ? room(fist.vis.localToWorld(fistAxisLocal(fist, goal.r ?? MUG.gripR, new Vec3()))) : from;
      const at = over ? downOnto(closing, to) : overEdge(from, goal.grip ? downOnto(closing, to) : to, top);
      // (a flat hand a little higher: its fingers reach out ahead of it, and came 2 cm into the small table's edge)
      if (goal.flat && !over) at.y += FLAT_OVER;
      const next = W(at.x, at.y, at.z);
      body = { ...body, [hand]: { ...goal, at: next, onWay: next.distanceTo(goal.at) } };
    }
  }
  /** A mug he carries kept up over a top till his fist is past its edge: turning from the bar with an ale nobody waited
   *  for, his hand sank to his side through the bar's edge, a fingertip 2.6 cm in it (`lab keeperday --parts
   *  inway,calledback`). */
  function mugOffTop(): void {
    const goal = body.left;
    if (!goal?.levelMug || KEEPER_EDGE.through) return;
    const { chest } = keeper!.joints, at = chest.localToWorld(goal.at.clone());
    keeper!.hands(ragHands);
    const from = room(ragHands[0]);
    for (const top of TOPS_UNDER) {
      const off = offTop(from, top), over = from.y > top.y && smooth(clamp((MUG_OFF.clear - off) / MUG_OFF.over, 0, 1));
      if (over) at.y = Math.max(at.y, lerp(at.y, W(0, top.y + MUG.foot + MUG_OFF.high, 0).y, over));
    }
    body = { ...body, left: { ...goal, at: chest.worldToLocal(at) } };
  }
  /** whether this game's talk with him was open last frame */
  let talkWas = false, toldFor = 0;
  const listener = new Vec3();
  b.updaters.push(() => {
    // (a guest's talk with him told the host while it's up: the host's keeper is the one that stays for it, or comes to
    // the bar for his welcome, round 7)
    const talk = talking();
    toldFor = talk && talkWas ? toldFor + G.dt : STAYS.told;
    if (talk && toldFor >= STAYS.told && isGuest()) {
      tavernLink.send({ t: 'tv?', a: keeperTalk.toBar ? 'talk' : 'stay' }, tavernLink.host());
      toldFor = 0;
    }
    talkWas = talk;
    // (no time gone since he was last posed, the pose stands: the leg IK skips a frame of no time, which would leave his
    // legs in the walk cycle's own stance)
    if (!keeper || offDuty('bertram') || unposed <= 0) return;
    if (!body.look && talking() && G.player) body.look = G.talkEye?.clone() ?? G.player.pos.clone().setY(G.player.pos.y + 1.55);
    // (put back at his stand, on the frame after too: his legs read the jump there as a stride, one foot 70 cm off, and
    // he set off again with both 25 cm to a side of him, `--parts awry`)
    if (putBack > 0 || Math.hypot(me.x - posedAt.x, me.z - posedAt.z) > STEPPED_AWAY) keeper.placed();
    if (putBack > 0) putBack--;
    // (not with a partner in the room already: his next second and a half at once would throw him along on their screen)
    const watched = isHost() && tavernLink.inTavern().length > 0;
    // (and only once the tavern wasn't shown: in a party a late frame's time is stepped undrawn before it's drawn, and
    // read by the time gone alone, a hitch of 0.3 s threw him 1.5 s ahead before the hero's eyes, `--parts awry`; a hitch
    // no eye bridges is as if he hadn't been seen: a host back at a tab hidden a while met him with both feet 25 cm to a
    // side of him, his hips 15 cm low and the broom through them)
    const back = (unseen || KEEPER_SEEN.byTime || unposed > SEEN_AGAIN.hitch) && unposed > SEEN_AGAIN.after;
    if (back && !watched && !KEEPER_SEEN.cold) liveOn();
    else poseFor(Math.min(unposed, 0.1));
    spills.step(Math.min(unposed, 0.1));
    if (G.arena.room === 'tavern') {
      // Guests see the grip slide up the handle when he starts sweeping, without a task timer.
      const sweeping = isGuest() ? broomGrip < 0 : sweepPosed;
      traces(holding === 'broom' && !sweeping ? null : holding, unposed);
    }
    posedAt.set(me.x, 0, me.z);
    unposed = 0;
    unseen = false;
  });
  /** He goes on with what he does for `SEEN_AGAIN.lives` at once, his body with him, before he's drawn. */
  function liveOn(): void {
    keeper!.placed();
    // (his rag where his work has it now, not where it was as he was last seen: walked in on at his sweep, his right
    // hand went to his belt with it first, a metre off the broom for the first strokes)
    if (ragWanted() === keeper!.ragTucked) {
      keeper!.tuckRag(!ragWanted());
      gatherRag();
    }
    for (let lived = 0; lived < SEEN_AGAIN.lives; lived += SEEN_AGAIN.step) {
      if (isGuest()) followHost(SEEN_AGAIN.step);
      else tick(SEEN_AGAIN.step);
      standHim();
      poseFor(SEEN_AGAIN.step);
    }
  }
  /** His body stood where he is, and turned as he is. */
  function standHim(): void {
    keeper!.root.position.set(me.x, 0, me.z);
    keeper!.root.rotation.y = me.facing;
    keeper!.root.updateMatrixWorld(true);
  }
  /** His body posed as he's asked now, `dt` on from the last. */
  function poseFor(dt: number): void {
    if (!keeper) return;
    keepRag(dt);
    offTables();
    inAisle();
    offCask(dt);
    reachOver();
    mugOffTop();
    // (his head ahead of his hips as he pivots, unless he's looking at something)
    // (nor his gaze, till his arm is off the cask: his chest turned after it, and took his fist into the drum's side)
    const look = addressing('bertram') ? listener.copy(G.player.pos).setY(G.player.pos.y + 1.55)
      : body.look ?? (outOver > 0 ? null : pivotLook());
    const posed = pivot ? { ...body, look, pivotRate: turnV } : look !== body.look ? { ...body, look } : body;
    keeper.pose(dt, footSpots ? { ...posed, feet: footSpots } : posed);
  }

  return {
    *seatSteps() {
      if (keeper) return;
      const built = yield* keeperSteps();
      if (keeper) return;
      keeper = built;
      g.add(keeper.root);
      // (stood at the tap before he's first posed: his feet set under him there, not dragged from the room's corner)
      keeper.root.position.set(me.x, 0, me.z);
      keeper.root.rotation.y = me.facing;
      keeper.root.updateMatrixWorld(true);
      keeper.placed();
      posedAt.set(me.x, 0, me.z);
      // (what comes and goes, added with him once the room is built: out of its baked shadows and still meshes)
      // (his rag laid flat and the tub's water too: added with the room, the room's merge took the rag in and it was
      // never seen, "you cant see the towel", Kenneth's round 4)
      // (the towel he wipes with spread in its own striped cloth, his rag's, not a pale one of its own: Kenneth's clip of
      // round 7)
      padDress.towel = { geometry: towelPadGeometry(), material: (keeper!.rag as Mesh<Geometry, Material>).material };
      dressPad();
      g.add(...Object.values(streams), broom, poker, pad, spills.rings, water, suds, ...meshes);
      leanBroom();
      leanPoker();
      for (const m of ledger.mugs) drawMug(m);
    },
    always(dt) {
      if (!keeper) return;
      if (offDuty('bertram')) {
        clothGoesAlong();
        // (away at a game of chess: his place at his work kept told, for one who comes in meanwhile)
        if (!isGuest()) tellGuests(dt);
        else if (guestFrame) [me.x, me.z, me.facing] = guestFrame.me;
        return;
      }
      if (!isGuest() && hostAsleep('tavern') && !heroes().length && !service.snapshot().length) return;
      if (isGuest()) followHost(dt);
      else tick(dt);
      keeper.root.position.set(me.x, 0, me.z);
      keeper.root.rotation.y = me.facing;
      unposed += dt;
      if (G.arena.room !== 'tavern') unseen = true;
      slideOn(dt);
      offerMug();
      myDrink(dt);
      partnersDrink(dt);
      for (const settle of settling.values()) settle.t += dt;
      for (const m of ledger.mugs) drawMug(m);
      tellGuests(dt);
    },
    keeper: () => keeper,
    atWork() {
      if (holding === 'poker') return 'hearth';
      if (holding === 'broom') return 'sweep';
      if (pad.scale.x > 0.5 && pad.position.y < BAR.top) return 'table';
      if (step?.name === 'check cask' || step?.name === 'check stock') return 'cellar';
      return null;
    },
    orderAtSeat(brew) {
      if (!keeper || offDuty('bertram') || !G.player.sitting.guided || service.forHero(myId())) return false;
      if (!isGuest()) return reserve(myId(), brew);
      tavernLink.send({ t: 'tv?', a: 'table', brew }, tavernLink.host());
      return true;
    },
    cupState: () => service.state(myId()),
    cupAction(action) {
      const id = service.forHero(myId())?.id;
      if (id === undefined || !G.player.sitting.sat || G.player.chessPose) return;
      if (action === 'grab' ? !takeFree() : drinking !== id) return;
      tell({ t: 'tv?', a: 'cup', action, id }, () => handleCup(myId(), action, id));
    },
    leaveSeat() {
      tell({ t: 'tv?', a: 'leaveSeat' }, () => releaseSeat(myId()));
    },
    serve(hero, brew = 'ale') {
      if (!keeper || offDuty('bertram') || hero !== G.player) return false;
      if (isGuest()) tavernLink.send({ t: 'tv?', a: 'ale', brew }, tavernLink.host());
      else asked.push({ who: myId(), brew });
      return true;
    },
    mugs: ledger,
    syncMugs(to) {
      if (!muted) tavernLink.send({ t: 'tv', mugs: ledger.snapshot(), orders: service.snapshot() }, to);
    },
    guestLeft,
    workPlace: () => (isGuest() && !guestFrame ? undefined : { x: me.x, z: me.z, facing: me.facing }),
    settles: (id) => settling.has(id),
    doing: () => ({
      reachWaited: reaching,
      job, step: step?.name ?? '', wiping: step?.name === 'attend' ? attendWiping : 1, jumped, offered: `${offered} (${offerSaid})`, sweepPosed, walking: !!step?.walk, speed: me.speed,
      goal: step?.walk ? [step.spot.x, step.spot.z] : null, wayLeft: stuck.left, downSaid, foot: footSaidNow(), pivoted, rag: ragSaid, facing: me.facing, asked: askedFacing,
      broom: `held ${broomGrip.toFixed(2)} m down from its top, his fist ${broom.getWorldPosition(new Vec3()).y.toFixed(2)} m up, ${sweepsDone} sweeps done`,
      where: `${footSaid ? `[${footSaid}] ` : ''}${footwork ? `footwork ${footwork.kind} ${footwork.t.toFixed(2)} s, ` : ''}${pivot ? `pivot to ${pivot.to.toFixed(2)} ${pivot.t.toFixed(2)} of ${pivot.dur.toFixed(2)} s, ` : ''}at ${me.x.toFixed(2)}, ${me.z.toFixed(2)} facing ${me.facing.toFixed(2)}, pace ${pace.toFixed(2)}, step to ${step ? `${step.spot.x.toFixed(2)}, ${step.spot.z.toFixed(2)} facing ${step.spot.facing.toFixed(2)}` : '-'}, way ${route.map((p) => p.map((v) => v.toFixed(2)).join(',')).join(' ')} (at ${routeAt}), plan ${plan.map((p) => p.name).join(' > ') || '-'}, step ${stepT.toFixed(2)} of ${step?.dur?.toFixed(2) ?? '-'} s, asked ${asked.join(',') || '-'}, served ${[...served].join(',') || '-'}, calls him ${callsHim() ? 'yes' : 'no'}${talking() ? ' (a talk)' : ''}, attending ${attendFor.toFixed(1)} s more, ${walkSaid}, stuck ${stuck.still.toFixed(1)} s still ${stuck.lost.toFixed(1)} s lost ${stuck.tries} tries, in hand ${inHand}${inHand >= 0 ? ledger.get(inHand).dirty ? ' dirty' : ' clean' : ''}, left ${ledger.left().map((m) => m.id).join(',') || '-'}`,
    }),
    body: () => body,
    mugAt: (id) => meshes[id].getWorldPosition(new Vec3()),
    mugMesh: (id) => meshes[id],
    mute() { muted = true; },
    shelfBottles: () => shelf.map((one) => ({ ...one, at: W(one.at.x, one.at.y, one.at.z) })),
    setTask(name) { forced.push(name); plan = []; step = null; attendFor = 0; },
    dropTasks() { forced.length = 0; },
    served: () => [...served],
    hop(spot) {
      // (its walk a walk by name, as the lab's feet check tells a walk: named otherwise, his strides read as standing)
      plan = [walkTo(spot), { name: 'hop wait', spot, dur: HOP_WAIT }];
      step = null;
      job = 'hop';
      attendFor = 0;
    },
    fits: (x, z) => nav().free(x, z),
    way: (from, to, side = 0) => (KEEPER_WAYS.planned ? nav().path(from, to, KEEPER_ROUTES.oneWay ? 0 : side) : [to]),
  };
}
