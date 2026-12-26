// Bertram Tunwell, keeper of the Ember & Oak (world/tavern.ts stands him behind the tavern's bar; data/tavern.ts):
// an innkeeper of fifty, drawn to read as his own man beside the library's Brother Hollis (brown wool, a long white
// beard, a cap) and Odo the merchant (saffron and teal, a plumed hat, a dark beard). His head, ruddy with a full ginger
// beard going grey, is grown for him off the page (person/), and he isn't shown till he has it; a normal build; a cream shirt striped in bottle green, its placket buttoned and its sleeves rolled in cuffs above the
// elbow; a red neckerchief knotted at the throat; a long apron of oiled leather on straps, stitched round its edges, a
// pocket on its front; a striped linen towel over his left shoulder; grey-blue trousers and boots.
// His idle is a loop that never snaps (`KEEP_LOOP` long: every motion a pulse still at both its ends): he breathes,
// wipes the inside of a mug with a rag, polishes the bar in wide rounds, looks round his room; a hero coming near is
// looked up at, one talking to him held in his eye. His left fist closes round his mug and his right round his rag
// (hands.ts `hold`, `seatHeld`, as a hero's round a handle), each arm solved twice so the fist, not the wrist, lands
// where it's sent. Asked for ale (`serve`), he holds the mug under the cask's tap, his right hand on its handle, then
// sets it down and slides it across (`SERVE`): the room takes the mug as it leaves his hand (`served`).
// (His first form, from play: "Character is bad... make him thinner, work on hair, body, clothing detail. Work on his
// face, mouth, textures. What the hell is happening with his hands": a barrel of a man on the warrior's head, its
// hair taken off and cards stuck on a bare shell, claws for hands, a fist through his mug.)
import {
  Attribute, CanvasTexture, CatmullRom3, DoubleSide, Euler, Geometry, Mat4, Material, Mesh, Node, Quat,
  RepeatWrapping, SRGBColorSpace, Vec3, mergeGeometries,
} from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { createKit } from '../../core/materials';
import { KEEPER_HEAD_SIZE } from '../../data/tavern';
import { cloth as clothMaps, oiled as oiledMaps, leather as leatherMaps, wool as woolMaps, pbrMaterialMaps } from '../../core/textures';
import { buildHumanoid, reachArm, resetPose, type Joints } from './rig';
import { type LegIK } from './ik';
import { FolkGait, FOLK_STANCE_HALF } from './folkGait';
import type { SpeechPose } from '../../audio/hollis/poses';
import { stripRig } from './shapes';
import { handSkin, type SkinTone } from './head';
import type { GrownHead } from './person/growing';
import { collarOf } from './person/collar';
import { headSpot } from './person/headSpot';
import { Worn, type Staged } from './person/worn';
import { built } from './steps';
import { buildHand, bare, fistAxisLocal, poseHand, seatHeld, type Hand } from './hands';
import { BroughtOnto, closeOnCarried, CLOSES, DigitsEased, digitsBetween, shutAt, type Arm } from './keeperCloses';
import { BARE_FOREARM, bareForearm } from './keeperForearm';
import { MUG } from './mugDetail';
import { holdStick, openForStick, readySticks } from './stickGrip';
import { cord, oval, rowsSurface, sleeve } from './merchant';
import { foot as bootFoot, sole as bootSole } from './boot';
import { HeldRoll } from './heldRoll';
import { faceUnder, LegCloth } from './legCloth';
import { bodyShape, capsuleDepth, type Solid } from './anatomy';
import { ElbowSwing, HANGING, KEEPER_WRISTS, TURN_STEP, handHangs, comesFlat, easeHand, elbowNear, flatWithin, leanNear, leansFrom, slantFor, turnWithin, wayWithin } from './keeperWrist';
import { tunable } from '../../core/tuning';
import { clamp, damp, lerp, mulberry, smooth } from '../../util';

/** how much larger his head is than it's made: on the heroes' shoulders, 46 cm from joint to joint, a head of a man's own
 *  size looked a boy's (from play: "heads are too small for their bodies") */
const HEAD_SIZE = KEEPER_HEAD_SIZE.times;
/** how far his head's joint is over his neck's (m): shorter, his jaw went into his neckerchief as he looked down */
const NECK = 0.09;

/** the skin of his hands and forearms, fair and ruddy */
const SKIN: SkinTone = [0.84, 0.6, 0.52];

/** the rag's radius where his fist closes round it bunched (m) */
const RAG_R = 0.022;
/** how thick what he closes each hand round is (its radius, m): his broom's handle, his poker's (and the tap's lever,
 *  as thick), the rag's bunch and a stack or a brace held loosely */
export const GRIPS = { broom: 0.016, poker: 0.011, rag: RAG_R, loose: 0.02, mug: MUG.gripR } as const;

/** `at` moved towards `goal` a frame on a critically damped spring (`v` its speed, kept from frame to frame), lagging
 *  `HAND_LAG` and never faster than `HAND_MOST`: no overshoot, no snap. */
function follow(at: Vec3, goal: Vec3, v: Vec3, dt: number): void {
  if (dt <= 0) return;
  const omega = 2 / HAND_LAG, x = omega * dt, decay = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
  const change = _off.subVectors(at, goal);
  const most = HAND_MOST * HAND_LAG;
  if (change.length() > most) change.setLength(most);
  const temp = _tmpV.copy(v).addScaledVector(change, omega).multiplyScalar(dt);
  v.sub(_tmpV2.copy(temp).multiplyScalar(omega)).multiplyScalar(decay);
  const target = _aim.copy(at).sub(change);
  at.copy(target).add(change.add(temp).multiplyScalar(decay));
}
/** the furthest a wrist is sent from its shoulder, of his arm's length */
const ARM_LONGEST = 1.1;
const _off = new Vec3(), _tmpV = new Vec3(), _tmpV2 = new Vec3(), _aim = new Vec3();
/** how far his arms hang out from his sides past his belly (rad, at the shoulder: their goals override it) */
const ARMS_PAST_BELLY = 0.06;
/** how much closer to his side an arm hangs with a counter close by it (rad) */
const ARMS_IN = 0.065;
/** how long an arm takes to come to its goal from his walk's swing, or go back to it (s), eased in and out: eased
 *  by a rate, its first frame back from the tap's handle was its fastest, 17.6 cm (`lab tavern`) */
const ARM_BLEND = 0.4;
/** the handle a fist is read round where it holds nothing said (m: the broom's, a mug's handle about it) */
const HANDLE_R = 0.016;
/** a hand follows its goal as a hand does, on a spring that never overshoots: how long it lags (s) and its most speed
 *  (m/s). Copied when near and eased when far, a goal moving past the line between flicked the hand from one to the
 *  other ("Hand glitching when wiping table": 87 cm in a frame, `lab tavern`) */
const HAND_LAG = 0.11, HAND_MOST = 1.3;
/** a hand laid flat (`HandGoal.flat`): its wrist's first guess back from the palm's middle and over it (m), its fingers'
 *  curl and spread (together, a little bent, as a hand pressed on a top) */
const FLAT_HAND = tunable('keeperFlat', { back: 0.07, over: 0.03, curl: 0.14, spread: 0.02 });
/** the palm's middle in the hand's own frame (its units), on its skin. At 2 cm, inside it, a hand laid on a table was
 *  9 mm over it. */
const FLAT_PALM = new Vec3(0, -0.05, -0.025);
/** how far off a top the canary's flat hand is laid (its units) */
const PALM_HIGH = 0.03;
/** the point on the back of his fist every measure of his hands reads it by (the hand's own frame, m) */
const FIST_BACK = new Vec3(0, -0.085, 0.03);
/** Where an empty hand of his is as it's carried (world): its middle. By its back, 3 cm out as his palms face each other,
 *  his forearms lay 3 cm nearer his belly. */
export function restingAt(h: Hand, out: Vec3): Vec3 {
  return h.vis.localToWorld(out.copy(FIST_BACK).setZ(0));
}
/** how long the point `hands` reads takes from a grip's place to a flat palm's and back (s) */
const FLAT_EASE = 0.2;
/** the most passes a fist takes to land on its grip, how near is landed, and how far off (m), having turned back
 *  how many times, it has found no way there: a grip out of his reach is far off too, and its passes never turn back */
const GRIP_PASSES = { most: 8, lands: 0.004, lost: 0.02, turns: 3 };
/** how much a top's height may change under a palm lying on it and be the same top (m) */
const SAME_TOP = 0.02;
/** a palm this near where it is laid lies there (m, 0 never) */
const LIES = tunable('keeperLies', { within: 0.08 });
/** a flat hand's back, facing up */
const BACK_UP = new Vec3(0, 1, 0);
/** how far from his shoulder a hand reaches without his leaning in (m), how much he leans for each m past it, and the
 *  most; and how far under his hips' height a goal brings his knees down for each m (from play: he folded his neck to
 *  reach low, "that neck bending is too much") */
const REACH_EASY = 0.46, LEAN_PER = 1.8, LEAN_MOST = 0.6, KNEES_PER = 0.5;
/** how fast a hand turns to a new grip's turn (1/s: over about a fifth of a second) */
const WRIST_EASE = 10;
/** the most a hand turns on its wrist in a 60th of a second (rad: 7 degrees) */
const WRIST_TURN_MOST = 0.12;
/** for how long after a thing is taken up (s) its hand turns at a grasp's pace, and the most it turns a 60th then (rad) */
const GRASP_QUICK = 0.2, WRIST_GRASP_MOST = 0.35;
/** how fast a hand changing its hold eases from the last hold's wrist to the new one's (1/s), and how far ahead of his
 *  shoulder a reach starts to lift his elbow (m) and the most it lifts it (the pole's rise) */
const KIND_EASE = 8, ELBOW_UP_FROM = 0.3, ELBOW_UP_MOST = 0.9;
/** the fastest a hand is brought onto a new hold's place (m/s): eased alone, one 40 cm off went an eighth of the way, 5 cm,
 *  in its first frame. His arm's own spring goes on under it, up to 2 cm a frame, and his wrist turns, up to 1: the three
 *  together stay under the 5 a hand may move in one (`lab tavern`) */
const KIND_FASTEST = 0.9;
/** How far a hand still is from its new hold (m, changed), a frame of `dt` s on. */
const comesOn = (off: Vec3, dt: number): Vec3 =>
  off.multiplyScalar(Math.max(Math.exp(-KIND_EASE * dt), 1 - (KIND_FASTEST * dt) / Math.max(off.length(), 1e-6)));
/** the most a hand moves in his body's frame in a 60th of a second (m: 1.3 m/s, a quick reach's, the hand's spring's most) */
const ARM_STEP_MOST = 0.02;
/** how quickly his arms' walking swing follows the cycle's (1/s: a stride's swing comes through, a frame's waver and a
 *  few frames held don't) */
const ARM_SWING_EASE = 10;
/** how far his fingers are from closed on his rag with his hand flat (rad) */
const DIGITS_OPEN = 1;
/** how long a thing just taken up takes to come into the fist (s) */
const SEAT_EASE = 0.2;
/** the most its move a frame changes from the last frame's (m: a hand speeds up and slows, never snaps) */
const ARM_SPEED_CHANGE_MOST = 0.008;
/** how often the share of an arm's way it may go in a frame is halved to find it: at least, and for a small one at most */
const SHARE_HALVED = 7, SHARE_HALVED_MOST = 20;
/** the most an elbow moves in his chest's frame in a 60th of a second (m), and bends (rad) */
const ELBOW_MOVE_MOST = 0.03, ELBOW_BEND_MOST = 0.2;
/** how fast an arm's elbow pole eases to a new one (1/s) */
const POLE_EASE = 6;
/** how far each foot stands from his middle at rest (m: half his hips' width, as every folk figure's: folkGait.ts) */
const STANCE_HALF = FOLK_STANCE_HALF;
/** how far each foot stands from his middle at rest (m), for the brain's footwork (`KeeperPose.feet`) */
export const KEEPER_STANCE_HALF = STANCE_HALF;
/** how fast his hips come down for a crouch or a reach and back up (m/s) */
const HIPS_RATE = 0.3;
/** where his rag hangs tucked in his apron's tie at his right hip while his right hand needs no rag (the hips' frame,
 *  x to his left): in the pocket at his front's left, his right forearm crossed his belly to reach it, `lab tavern` */
export const RAG_TUCKED = new Vec3(-0.19, -0.05, 0.12);
/** and in the body made for him: through his belt, higher up, hanging outside his apron down his hip, flat to it and
 *  leaning out as it widens (rad). Where it hung before was inside the leather, a white shard of it showing */
const TUCKED = {
  built: { at: RAG_TUCKED, turn: new Quat() },
  dressed: { at: new Vec3(-0.2, 0.11, 0.05), turn: new Quat().setFromEuler(new Euler(0, Math.PI / 2, -0.24, 'ZYX')) },
};
/** the most his rag turns in his hand in a 60th of a second (rad) */
const RAG_TURN_MOST = 0.1;
/** how many times a thing laid to the floor is read and laid again (`HandGoal.floor`) */
const FLOOR_PASSES = 6;
/** his body's solids grown by what he wears over them (m: the shirt and the apron's bib on his chest, his belly and
 *  the apron over it), how far off them his arms keep, and the elbow's turns about the shoulder-to-wrist line tried
 *  for an arm clear of him (rad, nearest first) */
/** where the shirt's chest piece ends below the chest joint (its lowest row, `chestRows`) */
const CHEST_HEM = -0.1, SHIRT_FOOT = -0.12;
/** how far before his middle his belt keeps to the apron, and from where behind it goes with his shirt (m, +z ahead) */
const BELT_BACK = [0.08, -0.06] as const;
export const BODY_GROWN = { chest: [0.005, 0, 0.03], belly: [0.03, 0, 0.06] } as const;
/** his hips in his trousers, as drawn: between his belly's solid and his thighs', where none of the heroes' solids is
 *  (anatomy.ts), his left hand came down from a table's edge to hang and went 5 cm through them (`lab tavern`, #1689) */
export const hipsSolid = (j: Joints): Solid => ({ name: 'hips', at: j.hips, c: new Vec3(0, -0.02, 0), r: new Vec3(0.2, 0.3, 0.15) });

/** whether his arms keep out of his body, and his hands off his hips (`offHips`): `lab tavern --canary` turns each off,
 *  which its check must catch */
export const KEEPER_ARMS = { offBody: true, offHips: true, heldNear: false, rollByLean: false };
/** (a switch for `lab tavern --canary`: his walk with no lift and his hips not lowered, legs straight, which its knee
 *  check must catch) */
export const KEEPER_GAIT = { flat: false, cross: false };
/** (switches for `lab tavern --canary`, how steady his body is drawn: `apronStill`, the apron's skirt left as built
 *  over his legs; `shake`, his carried hand shaken a centimetre either way, frame by frame (Victor's review of #1062);
 *  `snapLean`, his lean and bend eased as a share a frame, as before Kenneth's notes; `coarse`, an arm's share of its
 *  way found to 1/128 alone, `lab keeperday --parts fastscreen --canary`) */
export const KEEPER_STEADY = { apronStill: false, shake: false, snapLean: false, coarse: false };
/** (switches for `lab tavern --canary`: `back`, a fist round a handle seated by a point on its back, the handle beside
 *  it, as before Kenneth's notes; planted with tavernKeeper.ts's `KEEPER_BROOM.lowerFloats`; `ragLoose`, his rag left
 *  where it was in a hand sent somewhere with no hold on it; `seatsDropped`, a tool taken and put away
 *  unseen still drawn to his fist; `palmHigh`, his flat hands laid 3 cm off what they lie on) */
export const KEEPER_FIST_SEAT = { back: false, ragLoose: false, seatsDropped: false, palmHigh: false };
/** his bend's and his lean's (and his knees') springs (1/s: critically damped, near the pace the shares eased at) */
// (`LEAN_SPRING` at 7, his lean came a little behind his reach drawing a mug in, his forearm 2.3 cm into his belly)
const BEND_SPRING = 9, LEAN_SPRING = 10;
const ARM_OFF_BODY = 0.012;
/** how far off his chest and belly a hand holding a thing keeps its fist's middle on its way from one hold to another (m:
 *  its wrist and forearm lie behind the fist, towards him): at an empty hand's 5 cm, the broom's upper hand gone from
 *  before his chest to his side as he left off sweeping took his forearm 2.8 cm through it (`lab tavern`, #1689) */
const HELD_OFF_BODY = 0.1, HAND_OFF_BODY = 0.06;
const ELBOW_TRIES = [0, 0.15, -0.15, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05, 1.4, -1.4];
/** how much of its turn an elbow keeps a frame as it goes back to its natural place, and how many times the way out to a
 *  clear try is halved to find where it first clears him (to a hundredth of a radian) */
const ELBOW_BACK = 0.97, ELBOW_HALVES = 4;
/** the most an elbow turns about its line in a 60th of a second (rad: an elbow swung a whole try round in a frame
 *  read as a flick, 16 degrees, `lab tavern`) */
const ELBOW_TURN_MOST = 0.12;
/** how far his apron's skirt keeps from the middle of his thighs and his shins (m: his trousers' thickness and the
 *  leather's) */
const APRON_OFF = { thigh: 0.115, shin: 0.085 };
/** the foot of his trousers' seat (m, his hips' frame) */
const SEAT_FOOT = -0.1;

/** A held thing laid to the floor: the point `reach` along it on the floor's `level` (world y), kept there or only kept
 *  off it (`touch`), and how far out from under the fist that point is, and which way (`aside`, world, m: it leans that
 *  far at the least, over its `dir`'s way) */
export interface HeldFloor { reach: number; level: number; touch: boolean; aside?: Vec3 }

/** Where one of his hands goes for the frame. */
export interface HandGoal {
  /** where it goes (world): the grip's place for a hand that holds or grips, the palm's for an open one */
  at: Vec3;
  /** what it holds, a child of that hand (`Keeper.carry`): the fist closed round it, its axis along `dir` (world, up by
   *  default), `r` its radius there, the thing stood with its +y along `dir` */
  held?: Node; r?: number; dir?: Vec3;
  /** how far down what it holds from its own place his fist closes (m: a mug's, his thumb clear under its rim) */
  below?: number;
  /** a fist closed round a handle it doesn't carry (the broom's foot hand, the tap's handle): along `dir`, `r` round */
  grip?: boolean;
  /** that fist left open, on its way there */
  open?: boolean;
  /** `at` a place on its way to what it closes round, still this far from it (m: over a table's edge to a mug) */
  onWay?: number;
  /** a fist closed round a thing the other hand holds, `along` m up its +y from that hand's grip (the broom's foot
   *  hand): `at` and `dir` read off it as the other hand left it */
  on?: { thing: Node; along: number };
  /** his elbow hanging by his side as he works with what he holds, as when it's carried (a poker thrust into the fire) */
  elbowLow?: boolean;
  /** how far out to his side it hangs then, to its length down (0.1 left out) */
  elbowOut?: number;
  /** an open hand shaped to take what it reaches for, its fingers in a C (from play: "his hand is flat for a moment")
   *  rather than flat, as a hand pushing or resting is */
  cup?: boolean;
  /** an open hand laid flat, palm down, its fingers together and pointing this way (world, level): `at` its palm's
   *  middle, as a hand wiping a top with a cloth under it (left to the forearm's way, an open hand on the bar stood on
   *  its edge, its fingers curled down onto the cloth, Kenneth's clip of round 7) */
  flat?: Vec3;
  /** what it holds laid so the point `reach` along it meets the floor at `level` (world y), its way across the floor
   *  `dir`'s, from where the fist is once the arm is placed (a broom swept: laid from where the fist was sent, it rose and
   *  sank 3 to 7 cm as the hand lagged its goal, `lab tavern`) */
  floor?: HeldFloor;
  /** what it holds turned about its axis (rad: a mug turned in the hand as it's washed) */
  spin?: number;
  /** what it holds has a hooked head on a long stick (his poker): the stick's swing and its turn about itself eased from
   *  one hold to the next (set at once, as he left the hearth the stick swung 32 degrees in a frame and its hook turned
   *  84, `lab keeperday --parts tasks`) */
  hooked?: boolean;
  /** what it holds, a long thing, swung there from its last hold at a stick's pace, not set there at once */
  swings?: boolean;
  /** and how it stands there (world), where that isn't as it hangs from his hand: his broom leant in its corner, its
   *  head flat to the wall */
  stands?: Quat;
  /** carried: `at` (and `dir`) given in his chest's own frame (x to his left, y up, z ahead, from the chest joint), so
   *  his walk's lean, twist and bob take the hand along, as a hero's weapon is held, and the hand isn't eased after it.
   *  Sent to a place on the floor's frame, a carried mug chased his walking body: a hand 6 cm a frame, `lab tavern` */
  carried?: boolean;
  /** an empty hand coming down from its work to hang: its elbow down by his side (held out as a reach has it, his hand
   *  came back across his chest, 3 to 5 cm in) */
  comesDown?: boolean;
  /** A mug kept level through the walk, with the elbow tucked in. */
  levelMug?: boolean;
}

/** His body for the frame, the brain's (world/tavern.ts): his root's place and turn are set by it beforehand. */
export interface KeeperPose {
  /** how fast he walks (m/s, along his facing): the legs' stride and the arms' swing where a hand has no goal */
  speed: number;
  /** how far he leans over (0 upright, 1 bent over a table), and how far he crouches (0 standing, 1 down on his heels) */
  bend: number; crouch: number;
  /** how much of his lean in he keeps, whatever his hands' goals ask (0 none, 1 all of it) */
  staysLeant?: number;
  /** How far the pelvis comes forward over planted feet while bracing at a bench (m). */
  weightForward?: number;
  /** Rest the free arm beside his hip as he wipes in place. */
  wipingInPlace?: boolean;
  /** Signed speed of an in-place turn (rad/s). */
  pivotRate?: number;
  /** what he looks at (world), or ahead */
  look: Vec3 | null;
  /** the velocity the brain is taking him to (m/s, his room's x and z: 0 standing), told to his legs before they
   *  move as a hero's are told it by the controls (`LegIK.intend`): his first stride planned as he sets off and his
   *  last as he stops. Untold, his legs met his walk a frame late and a planted foot was left behind as he set off,
   *  12 cm, `lab tavern` */
  goal?: { x: number; z: number };
  left: HandGoal | null; right: HandGoal | null;
  /** how much of each free arm's swing is held in, left and right (0 none, 1 it hangs still): by a counter it would swing into */
  armsStill?: readonly [number, number];
  /** how much closer to his side each hangs, left and right (0 none, 1 against it): by a counter close beside him */
  armsIn?: readonly [number, number];
  /** where each foot stands (his room's x and z, and the way it points, rad), left and right, while the brain steps his
   *  feet itself: settled under him at a walk's end, a turn on the spot a step at a time (null: where the gait would) */
  feet?: [FootSpot | null, FootSpot | null];
}

/** A foot's place on the floor and the way it points (his room's metres; rad, as his facing). */
export interface FootSpot { x: number; z: number; yaw: number }

interface WelcomeGaze { at: Vec3; nod: number }

export interface Keeper {
  say(pose: SpeechPose): void;
  /** the head grown for him put on once it's compiled (person/worn.ts); `closeUp`: he's pictured */
  wear(grown: GrownHead, closeUp?: boolean): Promise<void>;
  /** his head once it has come, and his face now */
  readonly worn: Worn;
  beginWelcome(gaze: WelcomeGaze): Staged;
  /** his root: the brain stands it on the floor and turns it */
  root: Node;
  /** his body posed for the frame */
  pose(dt: number, p: KeeperPose): void;
  /** Fit the shirt and apron to a seated pose supplied by the table. */
  dressSeated(): void;
  /** a thing put in his hand (`side`), carried by it from now, or taken out of it and left in `to`'s frame where it is */
  carry(side: 'left' | 'right', thing: Node): void;
  drop(thing: Node, to: Node): void;
  /** his rag: in his right hand, or tucked in his apron's pocket (`tuckRag`) while that hand holds something else */
  readonly rag: Node;
  tuckRag(tucked: boolean): void;
  /** where it's tucked, in his hips' frame */
  readonly tucksAt: Vec3;
  /** whether the rag is in his apron's pocket */
  readonly ragTucked: boolean;
  /** he was put somewhere at once (stood behind the bar as he's seated): his feet set under him again there */
  placed(): void;
  /** how many times he's been put somewhere at once (the lab: his feet set afresh then aren't sliding) */
  readonly placings: number;
  /** his ankles in the world (the lab reads them sliding), and whether the leg IK has each foot planted */
  feet(out: [Vec3, Vec3]): [boolean, boolean];
  /** his ankles, left and right (the lab reads his soles from them) */
  readonly ankles: readonly [Node, Node];
  /** his rig's joints (the lab reads his body against the counters, his elbows' bend) */
  readonly joints: Joints;
  /** where each hand's grip is in the world, the left's and the right's (the lab reads them against their goals) */
  hands(out: [Vec3, Vec3]): void;
  /** his hands as posed, the left and the right (the lab reads their fingers: open or shut) */
  readonly handBones: readonly [Hand, Hand];
  /** his meshes (the lab reads them) */
  readonly parts: Mesh[];
  /** the heroes' leg IK that walks him (the lab reads its feet as `lab feet` reads a hero's) */
  readonly legs: LegIK;
  /** his gait: whatever else poses him walks him on it too (a visit to the chessboard), never on one of its own */
  readonly gait: FolkGait;
}

const V = (x: number, y: number, z: number) => new Vec3(x, y, z);

/** Stripes run down a cloth (u across it) on a ground, `repeat` times across a unit of its uv. */
function stripes(ground: string, stripe: string, bands: [number, number][], repeat: number): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 8;
  const cx = c.getContext('2d')!;
  cx.fillStyle = ground; cx.fillRect(0, 0, 64, 8);
  cx.fillStyle = stripe;
  for (const [x, w] of bands) cx.fillRect(x, 0, w, 8);
  const t = new CanvasTexture(c);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.colorSpace = SRGBColorSpace;
  t.repeat.set(repeat, 1);
  t.anisotropy = 4;
  return t;
}

type Add = (g: Geometry, m: Material, on: Node, name: string, cast?: boolean) => Mesh;
interface Mats {
  shirt: Material; apron: Material; strap: Material; thread: Material; scarf: Material;
  towel: Material; brass: Material; bone: Material; trousers: Material;
  boot: Material; sole: Material;
}

/**
 * The keeper, built whole (the lab's set-ups): `keeperSteps` at once.
 */
export const buildKeeper = (): Keeper => built(keeperSteps());

/**
 * The keeper, built a piece at a time (models/steps.ts): his rig, his hands, his clothes, each a step. His hands are the
 * heroes': build him once their worker has made them (`preloadHands`), or they're sculpted here on the page.
 */
export function* keeperSteps(): Generator<void, Keeper, undefined> {
  const kit = createKit(0xffc27a);
  const tex = (maps: ReturnType<typeof woolMaps>, ns = 1) => {
    const m = pbrMaterialMaps(maps, 1, ns);
    return { map: m.map, normalMap: m.normalMap, roughnessMap: m.roughnessMap, normalScale: m.normalScale };
  };
  // (his palette is a tavern's: cream and bottle green, oiled brown leather, a red scarf; Hollis wears brown and
  // oxblood, Odo saffron and teal)
  // (laid once a repeat a unit of u: each part's UVs are set by his body, `STRIPES`)
  const shirtMap = stripes('#dfd1b0', '#46634b', [[1, 2], [7, 6], [17, 2]], 1);
  const shirt = kit.rim({ color: 0xffffff, roughness: 1, ...tex(clothMaps(), 0.9), map: shirtMap, side: DoubleSide }, 0xfff0d0, 0.3);
  const apron = kit.std({ color: 0x885537, roughness: 0.78, ...tex(oiledMaps(), 0.45), side: DoubleSide });
  const strap = kit.std({ color: 0x53301e, roughness: 0.68, ...tex(leatherMaps(), 0.45), side: DoubleSide });
  const thread = kit.std({ color: 0xc8b088, roughness: 0.9 });
  const scarf = kit.rim({ color: 0xad3222, roughness: 0.95, ...tex(clothMaps(), 0.8), side: DoubleSide }, 0xd04030, 0.3);
  const towelMap = stripes('#e8decb', '#9a3a2a', [[6, 3], [11, 2]], 1);
  const towel = kit.rim({ color: 0xffffff, roughness: 1, ...tex(clothMaps(), 1.2), map: towelMap, side: DoubleSide }, 0xfff4e0, 0.25);
  const brass = kit.std({ color: 0xd7a658, metalness: 0.68, roughness: 0.42 });
  const bone = kit.std({ color: 0xe6dcc6, roughness: 0.5 });
  const trousers = kit.std({ color: 0x343c4a, roughness: 1, ...tex(woolMaps(), 1) });
  // (its leather's grain three times finer: a tile across the whole foot read as a coarse hide)
  const bootMaps = pbrMaterialMaps(leatherMaps(), 3, 0.6);
  const boot = kit.std({ color: 0x2a1a10, roughness: 0.6, map: bootMaps.map, normalMap: bootMaps.normalMap, roughnessMap: bootMaps.roughnessMap, normalScale: bootMaps.normalScale });
  const soleMat = kit.std({ color: 0x17100a, roughness: 0.8 });

  // --- the rig: a man of an ordinary build, a little thick at the waist; his legs planted by the leg IK as he walks ---
  // (his neck 2.5 cm shorter than the rig's: "slightly too long neck, just does not look right from some angles,
  // especially when he looks down")
  const j: Joints = buildHumanoid({ skin: shirt }, { chestW: 0.21, chestD: 0.14, waistW: 0.17, neckL: NECK });
  stripRig(j.root);
  for (const [name, o] of Object.entries(j)) if (o instanceof Node && !o.name) o.name = `keeper ${name}`;
  const P = j.P;
  const hipY = j.hips.position.y;

  yield;
  const spot = headSpot(j.head, { size: HEAD_SIZE });

  // --- the hands: the heroes' own, bare, his forearms in his own skin ---
  const skin = handSkin(kit, SKIN);
  yield;
  const handL = buildHand(j.handL, 1, skin, skin, 1.06, skin), handR = buildHand(j.handR, -1, skin, skin, 1.06, skin);
  bare(handL, true); bare(handR, true);

  // --- his clothes ---
  const parts: Mesh[] = [];
  const add: Add = (geo, mat, on, name, cast = true) => {
    const m = new Mesh(geo, mat);
    m.name = `keeper ${name}`;
    m.castShadow = cast; m.receiveShadow = true;
    on.add(m);
    parts.push(m);
    return m;
  };
  yield;
  const apronSkirt = dressBody(j, add, { shirt, apron, strap, thread, scarf, towel, brass, bone, trousers, boot, sole: soleMat });
  // (his collar and his neckerchief are what his grown head's neck is tucked into)
  const round = parts.filter(({ name }) => name === 'keeper shirt collar' || name === 'keeper neckerchief');
  const worn = new Worn({
    who: 'bertram', root: j.root, chest: j.chest, neck: j.neck, head: j.head, spot,
    collar: collarOf(round),
    body: { joints: j, hands: [handL, handR], parts, keeps: /rag/ },
  });
  // (his dress and its cloth each a step of their own, its pieces carried a step each: in one step they were 48 ms of
  // the frame he was seated in, near the door as the hero came to it; `lab walkup --houses tavern`)
  yield;
  // (the apron's skirt pushed out by his thighs and shins as he walks and bends: legCloth.ts)
  const apronCloth = new LegCloth(apronSkirt.skirt, apronSkirt.cols, j.hips, [
    { from: j.thighL, to: j.kneeL, r: APRON_OFF.thigh }, { from: j.kneeL, to: j.ankleL, r: APRON_OFF.shin, foot: true },
    { from: j.thighR, to: j.kneeR, r: APRON_OFF.thigh }, { from: j.kneeR, to: j.ankleR, r: APRON_OFF.shin, foot: true },
  ], SEAT_FOOT);
  for (const { piece, on } of apronSkirt.sewn) {
    apronCloth.carry(piece, on);
    yield;
  }
  // (the chest's whole turn reached where the chest's piece of the shirt ends over the belly's, its lowest row)
  const layers = apronSkirt.layers.map(mesh => new ShirtTwist(mesh, j.chest, j.chest.position.y + CHEST_HEM));
  // (his body as the heroes' solids (anatomy.ts), grown by his clothes: what his arms keep out of)
  const body = bodyShape(j);
  for (const solid of body.solids) {
    const grown = solid.name === 'chest' ? BODY_GROWN.chest : solid.name === 'belly' ? BODY_GROWN.belly : null;
    if (grown) solid.r.add(new Vec3(...grown));
  }
  const trunk = body.solids.filter((solid) => ['chest', 'belly', 'neck', 'head'].includes(solid.name));
  const hips = hipsSolid(j), kept = [...trunk.filter((solid) => solid.name === 'chest' || solid.name === 'belly'), hips];
  yield;
  const rag = add(ragGeometry(), towel, j.handR, 'rag', false);
  const tuckedNow = () => TUCKED[worn.dressed ? 'dressed' : 'built'];
  const tuckIn = (): void => {
    rag.position.copy(tuckedNow().at);
    rag.quaternion.copy(tuckedNow().turn);
  };
  /** the rag's turn in his hand at rest, each frame's own begun from (`easeWrist` turns what a hand holds by the frame's
   *  ease: begun from the last frame's, its turns added up and it spun round in his fist, "the wipe does a bunch of turns
   *  in his hand like 360s", Kenneth's round 4) */
  const ragRest = rag.quaternion.clone(), ragWas = rag.quaternion.clone();
  let ragSeen = false;
  // (his feet as his boots have them: the sole under the ankle, the toe ahead and the heel behind)
  j.root.updateMatrixWorld(true);
  const gait = new FolkGait(j);
  const legs = gait.legs;
  const legsOf = [
    { thigh: j.thighL, knee: j.kneeL, ankle: j.ankleL, s: 1, at: new Vec3() },
    { thigh: j.thighR, knee: j.kneeR, ankle: j.ankleR, s: -1, at: new Vec3() },
  ] as const;
  let ragTucked = false;
  const ragPlace = new Vec3();

  yield;
  const bared = [[j.shoulderL, j.elbowL, j.handL, handL], [j.shoulderR, j.elbowR, j.handR, handR]] as const;
  const forearms = bared.map(([shoulder, elbow, hand, drawn]) => {
    const forearm = bareForearm(shoulder, elbow, hand, drawn, P.foreL, skin);
    forearm.mesh.name = 'keeper forearm';
    parts.push(forearm.mesh);
    return forearm;
  });
  yield* readySticks(handL, [GRIPS.mug, GRIPS.broom, GRIPS.loose]);
  yield* readySticks(handR, [GRIPS.mug, GRIPS.broom, GRIPS.poker, GRIPS.rag]);

  // --- his pose, a frame at a time ---
  let gaze = 0, bend = 0, crouch = 0, hipsDrop = 0;
  /** each arm's swing as last eased (`easeSwing`) */
  const swingWas = [0, 1].map(() => ({ qs: new Quat(), qe: new Quat(), seen: false }));
  const footAt = new Vec3(), legPole = new Vec3(), roomQ = new Quat();
  const footQ = new Quat(), kneeQ = new Quat();

  /** Rock over both ankles with the knees nearly straight. Feeding the travel into the gait made
   *  it raise his heels and fold a knee through the bench. Keep the foot placements and turns it
   *  solved at rest, and limit hip height by the leg that has further to reach. */
  function braceOverFeet(forward: number): void {
    const straighten = smooth(clamp(forward / 0.15, 0, 1));
    j.root.getWorldQuaternion(roomQ).invert();
    for (const { ankle, at } of legsOf) ankle.getWorldPosition(at);
    function roomToRise({ thigh, at }: typeof legsOf[number]): number {
      const delta = thigh.getWorldPosition(footAt).sub(at).applyQuaternion(roomQ);
      const length = lerp(delta.length(), P.thighL + P.shinL - 0.002, straighten);
      const height = Math.sqrt(Math.max(0, length ** 2 - delta.x ** 2 - (delta.z + forward) ** 2));
      return height - delta.y;
    }
    // When one foot stopped a little ahead of the other, let that hip rise. Holding the
    // pelvis level would push the bent knee of the nearer leg through the seat.
    const across = j.thighL.position.x - j.thighR.position.x;
    const roll = clamp((roomToRise(legsOf[0]) - roomToRise(legsOf[1])) / across, -0.24, 0.24);
    j.hips.rotation.z += roll;
    j.spine.rotation.z -= roll;
    const rise = Math.min(roomToRise(legsOf[0]), roomToRise(legsOf[1]));
    j.body.position.z += forward;
    j.body.position.y += rise;
    for (const { thigh, knee, ankle, s, at } of legsOf) {
      ankle.getWorldQuaternion(footQ);
      // Open the knees as he braces, leaving room for the forward knee of a staggered stance.
      legPole.set((0.12 + 0.86 * straighten) * s, 0, 1);
      reachArm(thigh, knee, P.thighL, P.shinL, j.hips.worldToLocal(at), legPole, -1);
      ankle.quaternion.copy(knee.getWorldQuaternion(kneeQ).invert().multiply(footQ));
    }
  }
  /** each hand's goal eased towards where it's sent (a step's goal changes at once: the hand doesn't), and how far
   *  the arm is its goal's rather than his walk's swing */
  const eased = [new Vec3(), new Vec3()], easedSet = [false, false], weight = [0, 0], blendOf = [0, 0];
  /** each hand's last goal, its place in his chest's frame, followed on as the arm blends back to its swing */
  const letGo: (HandGoal | null)[] = [null, null], letGoAt = [new Vec3(), new Vec3()];
  const easeV = [new Vec3(), new Vec3()];
  /** each arm as last solved to its goal: what it eases back to the swing from once the goal's gone */
  const solved = [0, 1].map(() => ({ qs: new Quat(), qe: new Quat() }));
  /** how far he leans and how far his knees give to bring his hands to their goals (eased) */
  let lean = 0, knees = 0;
  const spinQ = new Quat();
  /** each arm's last wrist goal (world), the kind of hold it was for (0 open, 1 holding, 2 a grip), and what's left of
   *  the move between two kinds still to ease out */
  const lastWrist = [new Vec3(), new Vec3()], kindWas = [0, 0], wristSeen = [false, false];
  /** each hand's share of the way from a grip's place to a flat palm's, as `hands` reads it (eased over `FLAT_EASE`) */
  const flatShare = [0, 0];
  const kindOff = [new Vec3(), new Vec3()], solvedWrist = new Vec3(), armPole = new Vec3();
  const ragDir = new Vec3();
  /** each arm as last shown, and its hand's place in his body's frame (`capArmStep`) */
  const armWas = [0, 1].map(() => ({ qs: new Quat(), qe: new Quat(), hand: new Vec3(), v: new Vec3(), elbow: new Vec3(), bend: 0, seen: false }));
  const armElbow = new Vec3();
  const armHand = new Vec3(), armMove = new Vec3(), armChange = new Vec3(), armAllowed = new Vec3();
  /** each arm's swing as it was when its goal came, which it blends in from */
  const blendFrom = [{ qs: new Quat(), qe: new Quat() }, { qs: new Quat(), qe: new Quat() }];
  const armToQs = new Quat(), armToQe = new Quat();
  /** a thing just taken up, where it stood, and how far into its easing into the fist (0 to 1) */
  let seating: { thing: Node; from: Vec3; t: number } | null = null;
  const seatAt = new Vec3();
  /** each hand's turn as last shown (`easeWrist`) */
  const wristWas = [new Quat(), new Quat()], wristSet = [false, false], wristQuick = [0, 0];
  const wristWant = new Quat(), wristBy = new Quat();
  const swing = { qs: new Quat(), qe: new Quat() };
  const lookYaw = { v: 0 }, lookPitch = { v: 0 };
  let welcome: WelcomeGaze | null = null;
  const tmp = new Vec3(), at = new Vec3(), headAt = new Vec3(), wrist = new Vec3();
  // (his elbows out to his sides and a little back, as a man's reaching over a counter: down and back, an arm reaching
  // to the bar's top took its elbow under it, `lab tavern`)
  const up = V(0, 1, 0);
  const turn = new Quat(), along = new Quat();
  const flatWay = new Vec3(), flatX = new Vec3(), flatY = new Vec3();
  const flatBasis = new Mat4(), flatTurn = new Quat();
  /** A hand turned palm down, its fingers along `way` (world): the hand's own -y down its fingers, -z out of its palm
   *  (a fist closes round a handle on its -z, hands.ts `hold`; taken for +z, the hand lay palm up on the towel) */
  const layFlat = (h: Hand, way: Vec3) => {
    flatY.copy(way).setY(0).normalize().negate();
    flatX.crossVectors(flatY, BACK_UP);
    flatBasis.makeBasis(flatX, flatY, BACK_UP);
    h.vis.parent!.updateWorldMatrix(true, false);
    h.vis.parent!.getWorldQuaternion(flatTurn).invert();
    h.vis.quaternion.copy(flatTurn.multiply(turn.setFromRotationMatrix(flatBasis)));
  };
  const arms: readonly Arm[] = [
    { shoulder: j.shoulderL, elbow: j.elbowL, hand: j.handL, h: handL, upper: P.upperL, fore: P.foreL },
    { shoulder: j.shoulderR, elbow: j.elbowR, hand: j.handR, h: handR, upper: P.upperL, fore: P.foreL },
  ];
  /** each brought onto what it holds and doesn't carry, and each hand's digits as last bent */
  const brought = arms.map((arm) => new BroughtOnto(arm)), digits = [new DigitsEased(handL), new DigitsEased(handR)];
  const heldAt = new Vec3(), heldAlong = new Vec3(), heldTurn = new Quat();
  const chestLocal = (v: Vec3) => j.chest.worldToLocal(v.clone());
  const handOf = (left: boolean): Hand => (left ? handL : handR);
  /** one arm to its goal: a fist seated round what it holds (solved twice, so the grip lands where it's sent), a fist
   *  round a handle, or an open hand, flat */
  /** each arm's last turn of its elbow about the line from its shoulder to its wrist (rad: `keepOffBody`) */
  const elbowTurn = [0, 0];
  const foreW = new Vec3(), handleC = new Vec3(), chestTurn = new Quat(), outC = new Vec3(), upC = new Vec3(), roundWay = new Vec3();
  const elbowSwing = new ElbowSwing();
  /** the way his fist closes for `dir` (world), leant to it by `most` degrees at most, his forearm as it's posed now */
  const wayNear = (h: Hand, dir: Vec3, most: number): Vec3 => {
    h.vis.parent!.getWorldQuaternion(chestTurn);
    return wayWithin(dir, foreW.set(0, 1, 0).applyQuaternion(chestTurn), most, takenW);
  };
  const takenW = new Vec3();
  /** and the way his bunched rag lies through it */
  const ragWay = (h: Hand, dir: Vec3): Vec3 => turnWithin(wayNear(h, dir, KEEPER_WRISTS.cloth), chestTurn, h === handL);
  /** how slantwise a hand holds a handle along `dir` (world), its forearm as it's posed now */
  const slantOn = (h: Hand, dir: Vec3): number => {
    h.vis.parent!.getWorldQuaternion(chestTurn);
    return slantFor(leansFrom(handleC.copy(dir).normalize(), foreW.set(0, 1, 0).applyQuaternion(chestTurn)), h.s);
  };
  /** each hand's held thing and the way it's stood (world), as the arm last seated it */
  const heldWay: ({ thing: Node; dir: Vec3; spin: number; floor?: HeldFloor } | null)[] = [null, null];
  const floorAt = new Vec3(), turnInv = new Quat();
  /** each hand's long thing about its own stick (his broom's flat head: heldRoll.ts) */
  const rolls = [new HeldRoll(), new HeldRoll()], holdDir = new Vec3(), rootTurn = new Quat(), stood = new Quat();
  /** a held thing's meshes and their points, listed once */
  const pointsOf = new WeakMap<Node, { mesh: Mesh; points: Float32Array }[]>();
  /** the lowest of `thing`'s meshes' points (world y: a point's height alone is made, the broom's read up to three times
   *  a frame) */
  const lowestOf = (thing: Node): number => {
    let parts = pointsOf.get(thing);
    if (!parts) {
      pointsOf.set(thing, parts = []);
      thing.traverse((o) => {
        const mesh = o as Mesh;
        if (mesh.isMesh) parts!.push({ mesh, points: mesh.geometry.attributes.position.array as Float32Array });
      });
    }
    thing.updateWorldMatrix(true, true);
    let lowest = Infinity;
    for (const { mesh, points } of parts) {
      const [, x, , , , y, , , , z, , , , up] = mesh.matrixWorld.elements;
      for (let i = 0; i < points.length; i += 3) {
        const at = x * points[i] + y * points[i + 1] + z * points[i + 2] + up;
        if (at < lowest) lowest = at;
      }
    }
    return lowest;
  };
  const heldDir = [new Vec3(), new Vec3()];
  /** each arm's elbow pole, eased (`POLE_EASE`), and the frame's time it's eased by */
  const poleEased = [new Vec3(), new Vec3()], poleSet = [false, false];
  let frameDt = 0;
  const carryAt = new Vec3(), carryDir = new Vec3(), carryQ = new Quat();
  const goalLocal = new Vec3(), handWorld = new Vec3();
  const passed = new Vec3(), passedWas = new Vec3(), unturn = new Quat();
  /** each wrist's place from its grip as it last landed (his root's frame), and whether it has found no way there since */
  /** the height of the top each palm lies on, from when it came down to it (null: on none) */
  const onTop: (number | null)[] = [null, null];
  /** whether each palm lies on its top, and where it was last frame (world) */
  const lies = [false, false], laidAt = [new Vec3(), new Vec3()];
  const gripOff = [new Vec3(), new Vec3()], gripSet = [false, false], gripLost = [false, false];
  const axisL = new Vec3(), poleTry = new Vec3(), elbowW = new Vec3(), wristW = new Vec3();
  const shoulderW = new Vec3(), tipW = new Vec3(), fingersW = new Vec3(), fingersOut = new Vec3(), outward = new Quat();
  /** his trunk's solids as they stand while an arm is tried (`standTrunk`): each one's way into its joint's frame, its
   *  middle in the world and the furthest any of it is from there */
  const trunkNow = trunk.map((solid) => ({ solid, inv: new Mat4(), middle: new Vec3(), far: 0, unit: 1 }));
  /** Where his trunk stands, read once for all an arm's tries (it doesn't move as an arm does: inverted again for every
   *  one, up to eleven elbows' worth, it was a twentieth of his frame). */
  const standTrunk = (): void => {
    for (const now of trunkNow) {
      const world = now.solid.at.matrixWorld;
      now.inv.copy(world).invert();
      now.middle.copy(now.solid.c).applyMatrix4(world);
      now.unit = world.getMaxScaleOnAxis();
      now.far = Math.max(now.solid.r.x, now.solid.r.y, now.solid.r.z) * now.unit;
    }
  };
  /** how far a limb from `a` to `b` (world), `r` round, goes into one of them (0 clear), one well off it never worked out */
  const intoTrunk = (a: Vec3, b: Vec3, r: number, now: (typeof trunkNow)[number]): number => {
    const reach = now.far + r * now.unit + a.distanceTo(b) / 2;
    if (limbMid.addVectors(a, b).multiplyScalar(0.5).distanceToSquared(now.middle) > reach * reach) return 0;
    return capsuleDepth(a, b, r, now.solid, now.inv);
  };
  const limbMid = new Vec3();
  /** How far the arm as solved now goes into his trunk or head (m, 0 clear): the forearm and hand into any of them, the
   *  upper arm into his head. */
  const armInBody = (left: boolean): number => {
    const [shoulder, elbow, hand] = left ? [j.shoulderL, j.elbowL, j.handL] : [j.shoulderR, j.elbowR, j.handR];
    shoulder.updateMatrixWorld(true);
    shoulder.getWorldPosition(shoulderW);
    elbow.getWorldPosition(elbowW);
    hand.getWorldPosition(wristW);
    tipW.subVectors(wristW, elbowW).setLength(0.1).add(wristW);
    let worst = 0;
    for (const now of trunkNow) {
      worst = Math.max(worst, intoTrunk(elbowW, wristW, P.foreR + ARM_OFF_BODY, now), intoTrunk(wristW, tipW, 0.04 + ARM_OFF_BODY, now));
      if (now.solid.name === 'head') worst = Math.max(worst, intoTrunk(shoulderW, elbowW, P.upperR, now));
    }
    return worst;
  };
  /** An arm's elbow turned about the line from its shoulder to `wrist` (chest frame: `pole` changed in place) to where
   *  the arm keeps out of his body, the turn nearest last frame's that does; and where none does, `wrist` (world)
   *  pushed out of his chest and belly. A goal at his side or across him took his forearm through his chest and apron
   *  (from play: "in many many animations his arm goes through his body"). */
  // (and round a handle, held along `dir` (world), where its forearm comes across it: his wrist folded by the whole angle
  // between them else, #1689)
  // (`near`: how near his hand is to a handle it reaches for)
  const keepOffBody = (left: boolean, wrist: Vec3, pole: Vec3, dir: Vec3 | null, near: number, levelMug = false): void => {
    const i = left ? 0 : 1, [shoulder, elbow] = left ? [j.shoulderL, j.elbowL] : [j.shoulderR, j.elbowR];
    pushOutOf(wrist, P.foreR + ARM_OFF_BODY);
    const target = chestLocal(wrist);
    standTrunk();
    axisL.subVectors(target, shoulder.position).normalize();
    const depthAt = (angle: number): number => {
      poleTry.copy(pole).applyAxisAngle(axisL, angle);
      reachArm(shoulder, elbow, P.upperL, P.foreL, target, poleTry, 1, 0.08);
      return armInBody(left);
    };
    const now = elbowTurn[i], back = Math.abs(now) > 0.02 ? now * ELBOW_BACK : now;
    const limit = levelMug ? Math.min(ELBOW_TURN_MOST, 1.6 * frameDt) : ELBOW_TURN_MOST;
    if (dir && KEEPER_WRISTS.on) {
      const move = roundHandle(left, target, pole, dir, near, now, depthAt) - now;
      const eased = depthAt(now) > 0 ? move : move * (1 - Math.exp(-KEEPER_WRISTS.turnEase * frameDt));
      elbowTurn[i] += clamp(eased, -limit, limit);
      pole.applyAxisAngle(axisL, elbowTurn[i]);
      return;
    }
    // (back towards his natural elbow while that's clear of him, else held where it is: let back whether it was or not,
    // it went in, was turned out a whole try and crept back, five times a second, and his hand shook 0.9 cm with it)
    let wanted = back, best = depthAt(back);
    if (best > 0) {
      best = Infinity;
      for (const offset of ELBOW_TRIES) {
        const depth = depthAt(now + offset), cost = depth + Math.abs(offset) * 0.002;
        if (cost < best) {
          best = cost;
          wanted = now + offset;
        }
        if (depth > 0) continue;
        // (no further out than clears him: a whole try stood his elbows out like wings)
        let blocked = now;
        for (let half = 0; half < ELBOW_HALVES && offset; half++) {
          const between = (blocked + wanted) / 2;
          if (depthAt(between) > 0) blocked = between;
          else wanted = between;
        }
        break;
      }
    }
    // (eased towards it, never swung round in a frame)
    // Small changes in chest sway can swap the winning pole by a whole search step.
    // Settle into the new angle gradually while carrying a level mug.
    elbowTurn[i] += clamp(wanted - elbowTurn[i], -limit, limit);
    pole.applyAxisAngle(axisL, elbowTurn[i]);
  };
  /** The turn of an elbow (rad, from its own place) that suits its wrist round a handle along `dir` (world) and keeps
   *  the arm out of him (`depthAt` 0), `now` last frame's; the least deep in him where none does. */
  const roundHandle = (left: boolean, target: Vec3, pole: Vec3, dir: Vec3, near: number, now: number, depthAt: (turn: number) => number): number => {
    const [shoulder, elbow] = left ? [j.shoulderL, j.elbowL] : [j.shoulderR, j.elbowR];
    reachArm(shoulder, elbow, P.upperL, P.foreL, target, pole, 1, 0.08);
    foreW.set(0, -1, 0).applyQuaternion(elbow.quaternion).applyQuaternion(shoulder.quaternion);
    j.chest.getWorldQuaternion(chestTurn).invert();
    handleC.copy(dir).applyQuaternion(chestTurn).normalize();
    upC.copy(up).applyQuaternion(chestTurn);
    elbowSwing.set(foreW, axisL, handleC, outC.copy(pole).projectOnPlane(axisL).normalize(), upC, now, near);
    let least = now, shallow = Infinity;
    for (const turn of elbowSwing.tries()) {
      const depth = depthAt(turn);
      if (depth > 0) {
        if (depth < shallow) [shallow, least] = [depth, turn];
        continue;
      }
      // (between the tries, to where it costs the least, or first clears him on its way there)
      let clear = turn, best = elbowSwing.least(turn - TURN_STEP, turn + TURN_STEP);
      if (depthAt(best) === 0) return best;
      for (let half = 0; half < ELBOW_HALVES; half++) {
        const between = (clear + best) / 2;
        if (depthAt(between) > 0) best = between;
        else clear = between;
      }
      return clear;
    }
    return least;
  };
  /** `point` (world) moved out of his chest, belly and hips, grown by `r` round it */
  const pushOutOf = (point: Vec3, r: number): void => {
    for (const solid of kept) if (solid !== hips || KEEPER_ARMS.offHips) outOfSolid(point, solid, r);
  };
  /** An arm as posed turned out from his shoulder by what brings its fingers clear of his hips: his wrist kept off them,
   *  his hand went on from it 2.4 cm in on its way to the rag at his belt, and blended in from his hanging arm it cut
   *  in again. */
  const fingersOffHips = (left: boolean): void => {
    const [shoulder, elbow, hand] = left ? [j.shoulderL, j.elbowL, j.handL] : [j.shoulderR, j.elbowR, j.handR];
    shoulder.updateWorldMatrix(true, true);
    elbow.getWorldPosition(elbowW);
    hand.getWorldPosition(wristW);
    fingersW.subVectors(wristW, elbowW).setLength(0.1).add(wristW);
    outOfSolid(fingersOut.copy(fingersW), hips, 0.035 + ARM_OFF_BODY);
    if (fingersOut.equals(fingersW)) return;
    const from = chestLocal(fingersW).sub(shoulder.position).normalize(), to = chestLocal(fingersOut).sub(shoulder.position).normalize();
    shoulder.quaternion.premultiply(outward.setFromUnitVectors(from, to));
  };
  /** where a wrist is guessed to be from its grip before it's solved: a hand's length back towards him (his root's frame) */
  const wristGuess = (left: boolean, out: Vec3): Vec3 => out.set(left ? 0.02 : -0.02, 0.06, -0.07);
  /** The way a thing held along `dir` (world) really lies, by how it was last laid from it: a broom goes down onto the
   *  floor after his arms are posed, 3 degrees off the way it was sent, and half a metre down it the handle ran
   *  through his lower fist's knuckles. */
  const asLaid = (i: number, thing: Node, dir: Vec3): Vec3 => {
    if (laid[i].thing !== thing || !KEEPER_WRISTS.asLaid) return dir;
    j.root.getWorldQuaternion(laidTurn);
    return laid[i].way.copy(dir).applyQuaternion(laidBack.copy(laidTurn).invert()).applyQuaternion(laid[i].by).applyQuaternion(laidTurn);
  };
  /** what's in each hand as it was last laid: `by` the turn from the way it was sent to the way it lies (his frame) */
  const laid = [0, 1].map(() => ({ thing: null as Node | null, by: new Quat(), way: new Vec3() }));
  const laidTurn = new Quat(), laidBack = new Quat(), laidFrom = new Vec3(), laidTo = new Vec3();
  const noteLaid = (i: number, thing: Node, sent: Vec3): void => {
    laidBack.copy(j.root.getWorldQuaternion(laidTurn)).invert();
    laidFrom.copy(sent).normalize().applyQuaternion(laidBack);
    laidTo.copy(up).applyQuaternion(thing.getWorldQuaternion(laidTurn)).applyQuaternion(laidBack);
    laid[i].by.setFromUnitVectors(laidFrom, laidTo);
    laid[i].thing = thing;
  };
  // (`off`: how far its grip still is from where it goes, eased there)
  const reach = (left: boolean, g: HandGoal, off: number) => {
    const [shoulder, elbow] = left ? [j.shoulderL, j.elbowL] : [j.shoulderR, j.elbowR];
    const h = handOf(left), i = left ? 0 : 1;
    // (his elbow out to his side, and lifted as his hand reaches far ahead over a counter: the arm sagged at the elbow
    // onto the bar's top reaching across it, `lab tavern`)
    shoulder.getWorldPosition(tmp);
    const far = clamp((Math.hypot(g.at.x - tmp.x, g.at.z - tmp.z) - ELBOW_UP_FROM) / 0.3, 0, 1);
    // (carrying, his elbow hangs down by his side, as a man's carrying a mug: sent out and back as for a reach over a
    // counter, it stood 39 cm out from his middle and met the bar walking behind it, `lab tavern`)
    // (carried, the elbow hangs down by his side, a little out: out 0.35, his elbow caught the back counter walking
    // the aisle behind the bar, `lab tavern`)
    const wantPole = g.carried || g.comesDown || g.elbowLow ? armPole.set((left ? 1 : -1) * (g.elbowOut ?? 0.1), -1, -0.35).normalize() : armPole.set(left ? 1 : -1, 0.05 + far * ELBOW_UP_MOST, -0.5).normalize();
    // (eased from one to the other: switched at once between a carry and a reach, the elbow flipped and the hand
    // jumped 10 cm in a frame)
    if (poleSet[i]) poleEased[i].lerp(wantPole, 1 - Math.exp(-POLE_EASE * frameDt)).normalize(); else poleEased[i].copy(wantPole);
    poleSet[i] = true;
    const pole = armPole.copy(poleEased[i]);
    if (g.on) {
      j.root.updateMatrixWorld(true);
      g = { ...g, at: g.on.thing.localToWorld(new Vec3(0, g.on.along, 0)), dir: new Vec3(0, 1, 0).applyQuaternion(g.on.thing.getWorldQuaternion(turn)), grip: true };
    }
    const dir = g.dir ?? up;
    // (his thumb to a stick's upper end: to its foot, his forearm was turned half round past where one goes)
    const lies = g.held ? asLaid(i, g.held, dir) : dir;
    const round = KEEPER_WRISTS.on && KEEPER_WRISTS.thumbUp && lies.y < 0 ? roundWay.copy(lies).negate() : lies;
    // (the wrist guessed a hand's length back towards him from the grip, then moved by how far the grip landed off)
    j.root.getWorldQuaternion(turn);
    wrist.copy(g.at).add(wristGuess(left, tmp).applyQuaternion(turn));
    // (each pass moves the wrist by how far the grip landed off, the hand's turn changing with the arm's: with two the
    // right fist was left 1 to 9 cm off what it held, with four it lands on it)
    // (laid flat, the wrist a palm's length back from the palm's middle and over it, then moved as for a grip)
    if (g.flat) wrist.copy(g.at).addScaledVector(flatWay.copy(g.flat).setY(0).normalize(), -FLAT_HAND.back).setY(g.at.y + FLAT_HAND.over);
    const passes = g.held || g.grip ? 4 : g.flat ? 3 : 1, most = passes > 1 ? GRIP_PASSES.most : passes;
    const reaches = g.grip && !g.on, near = reaches ? elbowNear(off) : 1;
    if (KEEPER_ARMS.offBody) keepOffBody(left, wrist, pole, g.held || g.grip ? round : null, near, g.levelMug);
    // (an open hand's fingers, and a carried one's, are set once: the same at every pass)
    let fingersSet = false;
    const seat = () => {
      if (g.held) {
        heldWay[i] = { thing: g.held, dir: heldDir[i].copy(dir), spin: g.spin ?? 0, floor: g.floor };
        const through = g.held === rag ? ragWay(h, round) : round;
        holdStick(h, through, g.r ?? GRIPS.loose, slantOn(h, through));
        seatHeld(h, g.held, g.r ?? GRIPS.loose);
        // (the thing stood along its axis in the world, whatever the hand's turn)
        g.held.parent!.getWorldQuaternion(turn).invert();
        g.held.quaternion.copy(turn.multiply(along.setFromUnitVectors(up, lies)).multiply(spinQ.setFromAxisAngle(up, g.spin ?? 0)));
        if (g.below) g.held.position.add(heldUp.set(0, g.below, 0).applyQuaternion(g.held.quaternion));
        j.root.updateMatrixWorld(true);
        g.held.getWorldPosition(at);
      } else if (g.grip) {
        const taken = reaches ? wayNear(h, round, leanNear(off)) : round;
        const shut = brought[i].there ? 1 : g.open ? 0 : shutAt(off);
        digitsBetween(h, shut, () => openForStick(h, slantOn(h, taken), g.r ?? GRIPS.broom), () => holdStick(h, taken, g.r ?? GRIPS.broom, slantOn(h, taken)));
        h.vis.updateWorldMatrix(true, false);
        // (the fist's own axis, the handle through its palm: the point taken on its back, 0.03 m out of +z where the palm
        // is -z, put the back of his lower hand on the broom's handle and the fist beside it, Kenneth's round 9)
        h.vis.localToWorld(KEEPER_FIST_SEAT.back ? at.copy(FIST_BACK) : fistAxisLocal(h, g.r ?? GRIPS.broom, at));
      } else if (g.flat) {
        // (his fist opened off his bunched rag as it's laid: open at once, the rag hung in the air under his palm)
        const opened = left || ragTucked || KEEPER_FIST_SEAT.ragLoose ? 1 : smooth(flatShare[i]);
        if (!fingersSet) {
          digitsBetween(h, opened, () => holdStick(h, ragWay(h, up), RAG_R), () => poseHand(h, FLAT_HAND.curl, FLAT_HAND.spread, 0, 0, 0));
        }
        h.vis.parent!.getWorldQuaternion(chestTurn);
        layFlat(h, flatWithin(flatWay.copy(g.flat).setY(0).normalize(), foreW.set(0, -1, 0).applyQuaternion(chestTurn), left));
        h.vis.quaternion.copy(comesFlat(h.vis.quaternion, off, left));
        h.vis.updateWorldMatrix(true, false);
        at.copy(FLAT_PALM);
        if (KEEPER_FIST_SEAT.palmHigh) at.z -= PALM_HIGH;
        h.vis.localToWorld(at);
      } else if (!left && !ragTucked && !KEEPER_FIST_SEAT.ragLoose) holdStick(h, ragWay(h, up), RAG_R);
      else poseHand(h, g.cup ? 0.5 : 0.18, g.cup ? 0.14 : 0.08, 0, 0, 0);
      fingersSet = true;
    };
    // (how far from its grip the last pass left his fist, and how many passes turned back on the one before)
    let short = 0, turns = 0;
    for (let pass = 0; pass < most; pass++) {
      reachArm(shoulder, elbow, P.upperL, P.foreL, chestLocal(wrist), pole, 1, 0.08);
      j.root.updateMatrixWorld(true);
      solvedWrist.copy(wrist);
      seat();
      if (!g.held && !g.grip && !g.flat) continue;
      // (where the passes haven't landed it they go on, and one that turns back on the one before goes half as far: his
      // hand by his shoulder, his arm folded, they went back and forth past the grip, and where the fourth stopped jumped
      // 5 cm from a frame to the next)
      passed.subVectors(g.at, at);
      short = passed.length();
      if (pass >= passes - 1 && short < GRIP_PASSES.lands) break;
      if (pass > 0 && passed.dot(passedWas) < 0) {
        turns++;
        passed.multiplyScalar(0.5);
      }
      wrist.add(passedWas.copy(passed));
    }
    // (no further off than his arm is long, the pose the same: at a grip out of his reach each pass went on past it, 3 m
    // in all, and his next hold was eased from there)
    const longest = (P.upperL + P.foreL) * ARM_LONGEST;
    shoulder.getWorldPosition(tmp);
    if (solvedWrist.distanceTo(tmp) > longest) solvedWrist.sub(tmp).setLength(longest).add(tmp);
    const kind = g.held ? 1 : g.grip ? 2 : g.flat ? 3 : 0, sameHold = kind === kindWas[i] && wristSeen[i];
    // (his forearm in line with what he holds, his fist could lie round it any way and the passes land nowhere: his wrist
    // carried with the grip as it last landed. Left where the last pass fell, it went to and fro 5 cm a frame as the
    // poker swung down past his forearm, `lab keeperday --parts tasks,quiet,turnback,inway`)
    let foundAgain = false;
    if (most !== passes) {
      j.root.getWorldQuaternion(unturn);
      const lost = short > GRIP_PASSES.lost && turns >= GRIP_PASSES.turns;
      if (lost) {
        // (a hold just taken has landed nowhere yet: from the guess)
        if (!sameHold || !gripSet[i]) wristGuess(left, gripOff[i]);
        solvedWrist.copy(gripOff[i]).applyQuaternion(unturn).add(g.at);
        reachArm(shoulder, elbow, P.upperL, P.foreL, chestLocal(solvedWrist), pole, 1, 0.08);
        j.root.updateMatrixWorld(true);
        seat();
      } else {
        gripOff[i].subVectors(solvedWrist, g.at).applyQuaternion(unturn.invert());
        foundAgain = gripLost[i] && sameHold;
      }
      gripSet[i] = true;
      gripLost[i] = lost;
    } else gripSet[i] = gripLost[i] = false;
    // (a hand changing how it holds, a fist round the mug opened to push it: its wrist carried from where it was and
    // eased onto the new hold's, not moved the grip's length in a frame, 17.6 cm, `lab tavern`)
    // (and on its way there that same frame: its hold changing back and forth at a table's edge, it was begun again each
    // frame and his hand stood still in the air, `lab keeperday --parts serve`, #1689)
    if ((kind !== kindWas[i] && wristSeen[i]) || foundAgain) {
      // (from where it was on him, his turn and his step with it: from its place in the room, it stopped dead as he turned)
      comesOn(j.root.localToWorld(kindOff[i].copy(lastWrist[i])).sub(solvedWrist), frameDt);
    }
    kindWas[i] = kind;
    flatShare[i] += clamp((kind === 3 ? 1 : 0) - flatShare[i], -frameDt / FLAT_EASE, frameDt / FLAT_EASE);
    if (kindOff[i].lengthSq() > 1e-8) {
      solvedWrist.add(kindOff[i]);
      reachArm(shoulder, elbow, P.upperL, P.foreL, chestLocal(solvedWrist), pole, 1, 0.08);
      j.root.updateMatrixWorld(true);
      seat();
    }
    j.root.worldToLocal(lastWrist[i].copy(solvedWrist));
    wristSeen[i] = true;
  };



  /** His rag in a hand sent somewhere with no hold on it of its own (coming off a table to be put away, opening over one
   *  to lay it): hung from his closed fist, or from under his palm as his hand opens, straight down. Left where it was in
   *  the hand, it swung round his wrist with each turn of it, up to 22 cm off his fingers. (Under his palm till his
   *  fingers have closed on it: it hung where his fist would be with his hand still flat as he lifted it off the bar.) */
  const hangRag = (): void => {
    fistAxisLocal(handR, RAG_R, ragPlace).lerp(FLAT_PALM, smooth(Math.max(flatShare[1], fingersOpen())));
    j.handR.worldToLocal(handR.vis.localToWorld(ragPlace));
    rag.position.copy(ragPlace);
    rag.quaternion.copy(j.handR.getWorldQuaternion(turn).invert());
  };
  /** how far his right fingers still are from closed on what they hold, 0 to 1 */
  const fingersOpen = (): number => clamp(digits[1].behind / DIGITS_OPEN, 0, 1);
  /** His rag held, brought up under his palm by as much as his fingers have yet to close on it. */
  const ragUnderPalm = (): void => {
    const open = smooth(fingersOpen());
    if (!open) return;
    handR.vis.localToWorld(fistAxisLocal(handR, RAG_R, ragPlace));
    j.handR.worldToLocal(ragPlace);
    rag.position.sub(ragPlace);
    handR.vis.localToWorld(fistAxisLocal(handR, RAG_R, ragPlace).lerp(FLAT_PALM, open));
    rag.position.add(j.handR.worldToLocal(ragPlace));
  };

  /** How far he must lean in and bend his knees for his hands to reach their goals from his shoulders as they stand. */
  /** each sprung value's speed: his bend, his lean, his knees' bend */
  const springV = [0, 0, 0];
  /** `x` a frame nearer `to` on a critically damped spring of `rate` (1/s), its speed kept in `springV[i]` */
  const spring = (i: number, x: number, to: number, rate: number, dt: number): number => {
    if (KEEPER_STEADY.snapLean) return damp(x, to, rate, dt);
    // (in steps it settles by: over a frame of 0.1 s it swung wider each time, and he folded over backwards on a game
    // of ten frames a second)
    const steps = Math.max(1, Math.ceil(dt * 30)), h = dt / steps;
    for (let k = 0; k < steps; k++) {
      springV[i] += (rate * rate * (to - x) - 2 * rate * springV[i]) * h;
      x += springV[i] * h;
    }
    return x;
  };
  const reachAsked = (p: KeeperPose): { lean: number; knees: number } => {
    let far = 0, low = 0;
    j.root.updateMatrixWorld(true);
    for (const [goal, shoulder] of [[p.left, j.shoulderL], [p.right, j.shoulderR]] as const) {
      if (!goal || goal.on || goal.carried) continue;
      shoulder.getWorldPosition(tmp);
      far = Math.max(far, tmp.distanceTo(goal.at) - REACH_EASY);
      j.root.worldToLocal(at.copy(goal.at));
      low = Math.max(low, 0.8 - at.y);
    }
    return { lean: clamp(far * LEAN_PER, 0, LEAN_MOST), knees: clamp(low * KNEES_PER, 0, 0.35) };
  };

  function pose(dt: number, p: KeeperPose): void {
    resetPose(j);
    frameDt = dt;
    if (seating) {
      seating.t += dt / SEAT_EASE;
      if (seating.t >= 1) seating = null;
    }
    // --- his legs: the heroes' own walk (folkGait.ts: rig.ts `walkCycle` and ik.ts `LegIK`, as a hero's and every
    // walking foe's, and every folk figure's), its cycle moved on by how fast the brain walks him or his root really
    // moved, the more; his feet set afresh where he's been put at once (`placed`, this frame and not the frame he was
    // moved). From play: "reuse player characters for walking animations, just use that one": his own heel-to-toe
    // walker (Odo's) read as a robot's walk ---
    const speed = gait.advance(dt, p.speed);
    // (his lean and his crouch eased, never snapped: a step's end drops both at once)
    // (on a critically damped spring, their speed growing from rest: eased as a share a frame, their speed was its most
    // the frame a step began, his chest's turn jumped with it, and a hand reaching for a mug on the shelf, read in his
    // chest's frame, came 2 cm back in a frame, `lab tavern`'s hands)
    bend = spring(0, bend, p.bend, BEND_SPRING, dt);
    crouch = damp(crouch, p.crouch, 4, dt);
    // (leaning in and bending his knees as far as his hands' goals ask, from his hips and not his neck)
    const asked = reachAsked(p);
    lean = spring(1, lean, Math.max(asked.lean, lean * (p.staysLeant ?? 0)), LEAN_SPRING, dt);
    knees = spring(2, knees, asked.knees, LEAN_SPRING, dt);
    // (from their rest height each frame: the pose doesn't put the hips back, and lowered from where they were they
    // sank 14 m in a serve, `lab tavern`)
    j.hips.position.y = hipY;
    gait.cycle();
    // (his arms' swing held out past his belly, which an arm blending to or from a goal starts from: from the heroes'
    // walk, his right forearm brushed it 2.1 cm as he came up to the broom, `lab tavern`; set on the free arm alone, it
    // still did, his hand reaching for the broom from that swing)
    j.shoulderL.rotation.z += ARMS_PAST_BELLY;
    j.shoulderR.rotation.z -= ARMS_PAST_BELLY;
    // His shoulders turn first. The loose arm on the advancing side trails, the
    // opposite forearm swings forward. The usual swing easing carries them to rest.
    const turning = clamp((p.pivotRate ?? 0) / 9, -1, 1);
    if (!p.left) {
      j.shoulderL.rotation.x -= 0.17 * turning;
      j.elbowL.rotation.x -= 0.20 * Math.max(0, turning);
    }
    if (!p.right) {
      j.shoulderR.rotation.x += 0.17 * turning;
      j.elbowR.rotation.x -= 0.20 * Math.max(0, -turning);
    }
    if (p.wipingInPlace && !p.left) {
      // (its elbow soft)
      j.elbowL.rotation.x -= 0.14;
    }
    if (p.armsStill) {
      j.shoulderL.rotation.x *= 1 - p.armsStill[0];
      j.shoulderR.rotation.x *= 1 - p.armsStill[1];
    }
    if (p.armsIn) {
      j.shoulderL.rotation.z -= ARMS_IN * p.armsIn[0];
      j.shoulderR.rotation.z += ARMS_IN * p.armsIn[1];
    }
    // (his arms' swing eased from the last frame's: the heroes' walk swings an arm by its thigh as the leg IK last placed
    // it, and his thighs held still for a few frames then caught up, a hair either way frame to frame, so his free hand
    // stood still, then stuttered back and forth, Victor's review of #1062: "His left arm is shaking", `lab tavern`)
    easeSwing(dt);
    // (lowered or raised no faster than his planted legs follow: stood up 11 cm at once as he walked off from the tub,
    // a planted foot fell short of its spot and slipped 10 cm, `lab tavern`)
    const dropWanted = (crouch + knees) * 0.32;
    hipsDrop += clamp(dropWanted - hipsDrop, -HIPS_RATE * dt, HIPS_RATE * dt);
    j.hips.position.y -= hipsDrop;
    // (the canary's: standing, his left foot planted where his right stands)
    // (standing, his feet given their places a hip's width either side of his middle, in his root's own frame as the
    // gait reads a stance, which it steps them to: turned on the spot, they were left 7.5 cm apart, `lab tavern`; the
    // canary's: his left foot's place across past his right's)
    const standing = speed < 0.2 && Math.hypot(p.goal?.x ?? 0, p.goal?.z ?? 0) < 0.2;
    if (KEEPER_GAIT.cross) {
      legs.stance(0, -STANCE_HALF - 0.14, 0.05, 0);
      legs.stance(1, -STANCE_HALF, 0, 0);
    } else if (p.feet) {
      // (his feet where the brain steps them, in his root's own frame as the gait reads a stance: it steps each to its
      // place once it's off it, and keeps it there; the other where it stands)
      for (const i of [0, 1]) {
        const spot = p.feet[i];
        if (!spot) {
          legs.stance(i, i === 0 ? STANCE_HALF : -STANCE_HALF, 0, 0);
          continue;
        }
        const dx = spot.x - j.root.position.x, dz = spot.z - j.root.position.z, f = j.root.rotation.y;
        legs.stance(i, dx * Math.cos(f) - dz * Math.sin(f), dx * Math.sin(f) + dz * Math.cos(f), spot.yaw - f);
      }
    } else gait.standOrWalk(standing);
    gait.plant(dt, p.goal ?? null);
    if (p.weightForward) braceOverFeet(p.weightForward);
    // (the canary's straight legs: his knees locked after the gait has placed them)
    if (KEEPER_GAIT.flat && speed > 0.3) { j.kneeL.quaternion.identity(); j.kneeR.quaternion.identity(); }
    j.root.updateMatrixWorld(true);
    if (!KEEPER_STEADY.apronStill && !worn.dressed) apronCloth.lay();
    if (ragTucked) tuckIn();
    // --- the body: leaning over his work, the head on what he looks at ---
    j.spine.rotation.x += 0.03 + (bend + lean) * 0.42 + (crouch + knees) * 0.2;
    j.chest.rotation.x += (bend + lean) * 0.18;
    // (an arm with nothing to do hangs plumb however far he leans: square to his chest, it stood out stiff behind him as
    // he bent over the tub, a reviewer of #1689)
    const leant = (bend + lean) * 0.6 + (crouch + knees) * 0.2;
    j.shoulderL.rotation.x -= leant;
    j.shoulderR.rotation.x -= leant;
    j.root.updateMatrixWorld(true);
    // Pick up a pivot's heading early, while the feet are still stepping round.
    // Keep the slower glance when looking at a customer or down at his work.
    const pivoting = p.pivotRate !== undefined;
    const look = welcome?.at ?? p.look;
    gaze = damp(gaze, look ? 1 : 0, pivoting ? 11 : 4, dt);
    if (look) {
      j.neck.getWorldPosition(headAt);
      tmp.copy(look);
      j.root.worldToLocal(tmp);
      j.root.worldToLocal(headAt);
      tmp.sub(headAt);
      const yaw = clamp(Math.atan2(tmp.x, tmp.z), -1.1, 1.1), pitch = clamp(Math.atan2(tmp.y, Math.hypot(tmp.x, tmp.z)) + (bend + lean) * 0.5, -0.6, 0.5);
      lookYaw.v = damp(lookYaw.v, yaw, pivoting ? 12 : 6, dt);
      lookPitch.v = damp(lookPitch.v, pitch, 6, dt);
    }
    j.chest.rotation.y += lookYaw.v * 0.2 * gaze;
    // (his eyes do some of the looking down: his neck and head bend a little of it, never folded to his chest. At 0.58 of
    // it in all, his brow hid his eyes from whoever stood at his bar)
    j.neck.rotation.set(-lookPitch.v * 0.11 * gaze, lookYaw.v * 0.15 * gaze, 0);
    j.head.rotation.set(-lookPitch.v * 0.24 * gaze, lookYaw.v * 0.6 * gaze, 0);
    if (welcome) {
      // Let his eyes finish the turn while his head follows, and hold contact as he nods.
      j.head.rotation.x += welcome.nod;
      spot.place.worldToLocal(at.copy(welcome.at));
      for (const eye of spot.eyes) {
        tmp.subVectors(at, eye.position);
        const pitch = -Math.atan2(tmp.y, Math.hypot(tmp.x, tmp.z));
        const yaw = Math.atan2(tmp.x, tmp.z);
        eye.rotation.set(clamp(pitch, -0.35, 0.4), clamp(yaw, -0.45, 0.45), 0, 'YXZ');
      }
    } else for (const e of spot.eyes) e.rotation.set(0.05 - Math.min(0, lookPitch.v) * 0.25 * gaze, 0, 0);
    // (his shirt's belly turned with his chest's twist from his waist up, so its stripes meet the chest's: shirt twist)
    if (!worn.dressed) for (const layer of layers) layer.lay();
    j.root.updateMatrixWorld(true);
    // --- the arms: each to its goal, eased there, or swinging with his walk; between the two blended ---
    for (const left of [true, false]) {
      const i = left ? 0 : 1;
      let goal = left ? p.left : p.right;
      // (blended in from his swing as it was when the goal came, held there: blended from his swing as it went on, his
      // walk's swing easing back as the reach went forward, his hand sped out and came back 2 cm in a frame, `lab
      // tavern`'s hands)
      if (goal && blendOf[i] === 0) {
        blendFrom[i].qs.copy(left ? j.shoulderL.quaternion : j.shoulderR.quaternion);
        blendFrom[i].qe.copy(left ? j.elbowL.quaternion : j.elbowR.quaternion);
      }
      blendOf[i] = clamp(blendOf[i] + (goal ? dt : -dt) / ARM_BLEND, 0, 1);
      weight[i] = smooth(blendOf[i]);
      // (a goal let go: the hand still eases on to where it went, in his chest's frame, as the arm blends back to its
      // swing; posed from where the arm last was instead, a hand on its way stopped dead and its speed snapped, 6 to 7
      // cm a frame, `lab tavern`)
      if (goal) {
        letGo[i] = { at: j.chest.worldToLocal(letGoAt[i].copy(goal.carried ? j.chest.localToWorld(carryAt.copy(goal.at)) : goal.at)), r: goal.r, dir: undefined, grip: goal.grip, cup: goal.cup, };
      } else if (weight[i] > 0.001 && letGo[i]) {
        goal = { ...letGo[i]!, at: j.chest.localToWorld(handWorld.copy(letGo[i]!.at)) };
      } else letGo[i] = null;
      const [shoulder, elbow] = left ? [j.shoulderL, j.elbowL] : [j.shoulderR, j.elbowR];
      if (!goal) {
        wristSeen[i] = false;
        kindOff[i].set(0, 0, 0);
        easedSet[i] = false;
        lies[i] = false;
        continue;
      }
      // (carried, its place on his chest made the world's now, his body's moves taking it along)
      if (goal.carried) {
        j.root.updateMatrixWorld(true);
        const chestQ = j.chest.getWorldQuaternion(carryQ);
        goal = { ...goal, at: j.chest.localToWorld(carryAt.copy(goal.at)), ...(goal.dir ? { dir: carryDir.copy(goal.dir).applyQuaternion(chestQ) } : {}) };
      }
      // (the hand sets off from where it is, and follows its goal on a spring in his chest's own frame: his walk, lean
      // and turn carry it along, and a goal changed between his chest's frame and the room's is eased to, never jumped
      // to. Eased in the room's, a hand chased its goal 6 cm a frame as he walked, `lab tavern`)
      j.root.updateMatrixWorld(true);
      if (!easedSet[i]) {
        j.chest.worldToLocal(handOf(left).vis.localToWorld(fistAxisLocal(handOf(left), HANDLE_R, eased[i])));
        easeV[i].set(0, 0, 0);
        easedSet[i] = true;
      }
      // (a palm lying on a top follows its goal in the room: the table doesn't turn with him, and carried along with
      // his chest as he looked along his cloth, the hand he leant on slid 4 cm and came 2 cm up off the wood)
      if (lies[i]) j.chest.worldToLocal(eased[i].copy(laidAt[i]));
      follow(eased[i], j.chest.worldToLocal(goalLocal.copy(goal.at)), easeV[i], dt);
      const handAt = j.chest.localToWorld(handWorld.copy(eased[i]));
      // (a palm come down onto a top stays on it: carried on by its own speed, or down with him as his weight sank on a
      // step, his hand and wrist went 2 to 3 cm into the bar as he wiped it)
      if (goal.flat) {
        const over = handAt.y - goal.at.y;
        if (over >= 0) onTop[i] = goal.at.y;
        else if (onTop[i] !== null && Math.abs(onTop[i]! - goal.at.y) < SAME_TOP) {
          onTop[i] = handAt.y = goal.at.y;
          j.chest.worldToLocal(eased[i].copy(handAt));
          easeV[i].y = Math.max(easeV[i].y, 0);
        } else onTop[i] = null;
      } else onTop[i] = null;
      // (a goal inside him is met where his body lets the hand come: on him, not through him)
      if (KEEPER_ARMS.offBody) pushOutOf(handAt, goal.held && !KEEPER_ARMS.heldNear ? HELD_OFF_BODY : HAND_OFF_BODY);
      lies[i] = !!goal.flat && !goal.onWay && handAt.distanceTo(goal.at) < LIES.within;
      laidAt[i].copy(handAt);
      comesOn(kindOff[i], dt);
      if (KEEPER_STEADY.snapLean) { swing.qs.copy(shoulder.quaternion); swing.qe.copy(elbow.quaternion); } else { swing.qs.copy(blendFrom[i].qs); swing.qe.copy(blendFrom[i].qe); }
      reach(left, { ...goal, at: handAt }, handAt.distanceTo(goal.at) + (goal.onWay ?? 0));
      solved[i].qs.copy(shoulder.quaternion);
      solved[i].qe.copy(elbow.quaternion);
      if (weight[i] < 0.999) {
        shoulder.quaternion.slerpQuaternions(swing.qs, shoulder.quaternion.clone(), weight[i]);
        elbow.quaternion.slerpQuaternions(swing.qe, elbow.quaternion.clone(), weight[i]);
      }
      if (KEEPER_ARMS.offBody && KEEPER_ARMS.offHips) fingersOffHips(left);
    }
    if (!p.left) hang(handL, true);
    if (p.right) { /* posed by its goal */ }
    else if (!ragTucked) {
      // (his rag in his hanging right hand: the fist closed round it along the hand's own length as it swings; held
      // upright in the world, the fist turned over as the arm swung past straight down, 90 degrees in four frames)
      j.root.updateMatrixWorld(true);
      j.handR.getWorldQuaternion(turn);
      holdStick(handR, ragDir.set(0, -1, 0.35).normalize().applyQuaternion(turn), RAG_R);
      rag.quaternion.copy(ragRest);
      seatHeld(handR, rag, RAG_R);
    } else hang(handR, false);
    // (no hand moved further than a hand moves in a frame, whatever asked it to)
    for (const left of [true, false]) capArmStep(left, dt);
    // (each hand's turn eased from the last frame's, what it holds turned with it: a grip changed for another, the
    // poker's for the rag's, turned the wrist over in a frame)
    for (const [i, h] of [handL, handR].entries()) easeWrist(h, i, dt);
    // (his rag's turn in his hand eased from the last frame's, never more than `RAG_TURN_MOST` a frame: from the free
    // hand's hold to the wipe's and back it was set at once, a half turn in a frame, `lab tavern`)
    // (a thing just taken up eased from where it stood into the fist closing round it, before what each hand holds is
    // stood along its way (laid to the floor from its place eased, it went into the floor as it eased after), after all
    // that moves the hand: seated at once, it jumped the fist's 13 cm off its handle in a frame, `lab tavern`)
    if (seating && seating.t < 1 && seating.thing.parent) {
      j.root.updateMatrixWorld(true);
      seating.thing.getWorldPosition(seatAt);
      seatAt.lerp(seating.from, 1 - smooth(seating.t));
      seating.thing.parent.worldToLocal(seatAt);
      seating.thing.position.copy(seatAt);
    }
    // (what each hand holds stood along its way again, after the arm's and the wrist's limits turned the hand back part
    // of the way: turned with it, a broom just taken up pointed back through his legs and a sweeping broom up past his
    // shoulder, `lab tavern`)
    const seatedIn = (thing: Node) => (seating?.thing === thing ? smooth(Math.min(1, seating.t)) : 1);
    for (const [i, held] of heldWay.entries()) {
      const goal = i === 0 ? p.left : p.right;
      if (!goal?.held || !(held?.floor || goal.hooked || goal.swings)) {
        rolls[i].drop();
        laid[i].thing = null;
      }
      if (!held || !goal?.held || held.thing.parent === null) { heldWay[i] = null; continue; }
      j.root.updateMatrixWorld(true);
      held.thing.parent.getWorldQuaternion(turn).invert();
      const stand = (way: Vec3) => {
        held.thing.quaternion.copy(turnInv.copy(turn).multiply(along.setFromUnitVectors(up, way)).multiply(spinQ.setFromAxisAngle(up, held.spin)));
      };
      j.root.getWorldQuaternion(rootTurn);
      holdDir.copy(held.dir);
      rolls[i].as = goal.stands ?? null;
      let begun = false;
      const lay = (way: Vec3) => {
        if (KEEPER_ARMS.rollByLean) return stand(way);
        if (!begun) rolls[i].begin(held.thing, holdDir, way, rootTurn, dt, !goal.hooked);
        begun = true;
        held.thing.quaternion.copy(turn).multiply(rolls[i].stood(stood, holdDir, way, rootTurn));
      };
      if (!held.floor) {
        if (!goal.hooked && !goal.swings) {
          stand(held.dir);
          if (held.thing !== rag) closeOnCarried(i ? handR : handL, held.thing, goal.r ?? GRIPS.loose, seatedIn(held.thing), goal.below);
          continue;
        }
        lay(rolls[i].swing(held.thing, held.dir, rootTurn, dt));
        // (his fist closed on it as it lies, then it laid again from there)
        closeOnCarried(i ? handR : handL, held.thing, goal.r ?? GRIPS.loose, seatedIn(held.thing), 0, CLOSES.swung);
        j.root.updateMatrixWorld(true);
        lay(rolls[i].swing(held.thing, held.dir, rootTurn, dt));
        rolls[i].end(stood, rootTurn);
        noteLaid(i, held.thing, holdDir);
        continue;
      }
      // (laid from the fist as it is now down to the floor along its way across it, then its lowest point read and the
      // lay corrected: its head rolls on the handle and its splayed tufts reach lower at one side, and laid by its length
      // alone it went 5 cm into the floor and swept 3 cm over it, `lab tavern`)
      const onFloor = held.floor, level = onFloor.level, flat = (held.floor.aside ?? held.dir).clone().setY(0).normalize();
      // (by its slope: the share of its length that goes down, from where its length alone puts the floor)
      const reach = onFloor.reach, lean = clamp((onFloor.aside?.length() ?? 0) / reach, 0, 0.8);
      const layDown = () => {
        const fist = held.thing.getWorldPosition(floorAt).y;
        let down = clamp((fist - level) / reach, 0.05, Math.sqrt(1 - lean * lean));
        for (let pass = 0; pass < FLOOR_PASSES; pass++) {
          held.dir.copy(flat).multiplyScalar(Math.sqrt(1 - down * down)).add(floorAt.set(0, -down, 0)).normalize();
          lay(goal.swings ? rolls[i].swing(held.thing, held.dir, rootTurn, dt) : held.dir);
          const low = lowestOf(held.thing) - level;
          // (swept, its lowest point brought onto the floor; carried, only kept off it)
          if (onFloor.touch ? Math.abs(low) < 0.001 : low >= 0) break;
          down = clamp(down + low / reach, 0.05, 1);
        }
      };
      layDown();
      // (his fist closed on it as it lies, then it laid again from there)
      closeOnCarried(i ? handR : handL, held.thing, goal.r ?? GRIPS.loose, seatedIn(held.thing));
      j.root.updateMatrixWorld(true);
      layDown();
      rolls[i].end(stood, rootTurn);
      noteLaid(i, held.thing, holdDir);
    }
    for (const [i, goal] of [p.left, p.right].entries()) {
      if (goal?.on) {
        const { thing, along } = goal.on;
        thing.updateWorldMatrix(true, false);
        brought[i].onto(thing.localToWorld(heldAt.set(0, along, 0)), heldAlong.copy(up).applyQuaternion(thing.getWorldQuaternion(heldTurn)), goal.r ?? GRIPS.broom, dt);
      } else if (goal?.grip && !goal.carried && !goal.open) {
        brought[i].onto(heldAt.copy(goal.at), heldAlong.copy(goal.dir ?? up).normalize(), goal.r ?? GRIPS.broom, dt);
      } else brought[i].leaves(dt);
      digits[i].ease(dt);
    }
    if (p.right && !ragTucked && !KEEPER_FIST_SEAT.ragLoose) (p.right.held === rag ? ragUnderPalm : hangRag)();
    // (his rag's turn in his hand eased from the last frame's, never more than `RAG_TURN_MOST` a frame: from the free
    // hand's hold to the wipe's and back it was set at once, a half turn in a frame, `lab tavern`; capped after all that
    // turns it, a rag fetched from his apron and stood in his fist turned 99 degrees in a frame, round 5)
    if (rag.parent === j.handR && ragSeen) {
      const turned = ragWas.angleTo(rag.quaternion), most = RAG_TURN_MOST * Math.min(1, dt * 60);
      if (turned > most) rag.quaternion.copy(ragWas.slerp(rag.quaternion, most / turned));
    }
    ragSeen = rag.parent === j.handR;
    ragWas.copy(rag.quaternion);
    if (BARE_FOREARM.follows) for (const forearm of forearms) forearm.bend();
    // (everything he holds placed where his hands are now: the leg IK's working leaves world matrices of its own, and
    // read after it his hands stood 13 m under the floor with the mug in them, `lab tavern`)
    j.root.updateMatrixWorld(true);
  }

  /** One arm's move this frame held to `ARM_STEP_MOST` of its hand's travel in his chest's frame (his torso's own moves
   *  are eased apart): past it, the arm goes
   *  as far towards its new pose as that allows, from where it was. A goal, a hold or a blend changed between frames
   *  left one of his hands 10 to 17 cm from the frame before, a twitch (`lab tavern`), each from a cause of its own. */
  function capArmStep(left: boolean, dt: number): void {
    const i = left ? 0 : 1, [shoulder, elbow] = left ? [j.shoulderL, j.elbowL] : [j.shoulderR, j.elbowR];
    const hand = left ? j.handL : j.handR;
    j.root.updateMatrixWorld(true);
    j.chest.worldToLocal(hand.getWorldPosition(armHand));
    const was = armWas[i];
    if (was.seen && dt > 0) {
      // (as far as its speed may change from the last frame's, and no further than its most a frame)
      const frames = Math.min(1, dt * 60), wanted = armMove.subVectors(armHand, was.hand);
      const change = armChange.subVectors(wanted, was.v), changeMost = ARM_SPEED_CHANGE_MOST * frames;
      if (change.length() > changeMost) change.setLength(changeMost);
      const allowed = armAllowed.copy(was.v).add(change);
      if (allowed.length() > ARM_STEP_MOST * frames) allowed.setLength(ARM_STEP_MOST * frames);
      const most = Math.max(allowed.length(), 1e-4);
      // (and its elbow no further a frame, nor bent more: an elbow swung round the line from the shoulder to a wrist
      // that stays read as a flick, 17 degrees in a frame, `lab tavern`)
      const elbowMost = ELBOW_MOVE_MOST * frames, bendMost = ELBOW_BEND_MOST * frames;
      const toQs = armToQs.copy(shoulder.quaternion), toQe = armToQe.copy(elbow.quaternion);
      /** how far over its most a frame the arm is at `t` of the way from the last pose to this one (1 at its most) */
      const over = (t: number) => {
        shoulder.quaternion.slerpQuaternions(was.qs, toQs, t);
        elbow.quaternion.slerpQuaternions(was.qe, toQe, t);
        j.root.updateMatrixWorld(true);
        const handMoved = j.chest.worldToLocal(hand.getWorldPosition(armHand)).distanceTo(was.hand);
        const elbowMoved = j.chest.worldToLocal(elbow.getWorldPosition(armElbow)).distanceTo(was.elbow);
        const bent = Math.abs(bendOf(elbow.quaternion) - was.bend);
        return Math.max(handMoved / most, elbowMoved / elbowMost, bent / bendMost);
      };
      if (over(1) > 1 + 1e-3) {
        // (the share of the way that keeps it within them, found by halving: an arm swings on arcs, so a share of the
        // turn isn't that share of the way, and a guess overshot it. Halved on till what's found
        // is fine beside itself: stopped at 1/128, a frame's share on a fast screen (360 Hz) came to none, frame after frame, and his arm stayed
        // stuck out over the bar all the way to the chess table and back, #1760)
        let lo = 0, hi = 1;
        for (let k = 0; k < SHARE_HALVED || (!KEEPER_STEADY.coarse && hi - lo > lo / 8 && k < SHARE_HALVED_MOST); k++) {
          const mid = (lo + hi) / 2;
          if (over(mid) <= 1) lo = mid; else hi = mid;
        }
        over(lo);
      }
    }
    j.chest.worldToLocal(elbow.getWorldPosition(was.elbow));
    was.bend = bendOf(elbow.quaternion);
    was.qs.copy(shoulder.quaternion);
    was.qe.copy(elbow.quaternion);
    if (was.seen) was.v.subVectors(armHand, was.hand); else was.v.set(0, 0, 0);
    was.hand.copy(armHand);
    was.seen = true;
  }

  /** each arm's swing as the walk cycle sets it, eased from the last frame's (`ARM_SWING_EASE`), its shoulder and its
   *  elbow: the canary's (`KEEPER_STEADY.shake`) left as the cycle sets it */
  function easeSwing(dt: number): void {
    const by = 1 - Math.exp(-ARM_SWING_EASE * dt);
    for (const i of [0, 1] as const) {
      const [shoulder, elbow] = i ? [j.shoulderR, j.elbowR] : [j.shoulderL, j.elbowL];
      const was = swingWas[i];
      if (was.seen && !KEEPER_STEADY.shake) {
        shoulder.quaternion.copy(was.qs.slerp(shoulder.quaternion, by));
        elbow.quaternion.copy(was.qe.slerp(elbow.quaternion, by));
      }
      was.qs.copy(shoulder.quaternion);
      was.qe.copy(elbow.quaternion);
      was.seen = true;
    }
  }
  /** A hand with nothing to do, hanging. */
  function hang(h: Hand, left: boolean): void {
    poseHand(h, HANGING.curl, HANGING.spread, 0, 0, 0);
    h.vis.quaternion.copy(handHangs(left));
  }
  /** `h`'s turn this frame (its `vis`) eased from the last, and whatever its hand holds turned by as much about it. */
  function easeWrist(h: Hand, i: number, dt: number): void {
    const want = wristWant.copy(h.vis.quaternion);
    if (!wristSet[i] || dt <= 0) {
      wristWas[i].copy(want);
      wristSet[i] = true;
      return;
    }
    // (and never more than `WRIST_TURN_MOST` a frame: a grip's turn going round fast as the elbow straightens)
    const share = 1 - Math.exp(-WRIST_EASE * dt);
    const turnMost = wristQuick[i] > 0 ? WRIST_GRASP_MOST : WRIST_TURN_MOST;
    wristQuick[i] = Math.max(0, wristQuick[i] - dt);
    easeHand(wristWas[i], want, wristQuick[i] > 0 ? 1 : share, turnMost * Math.min(1, dt * 60), i === 0);
    h.vis.quaternion.copy(wristWas[i]);
    const by = wristBy.copy(wristWas[i]).multiply(want.invert());
    for (const thing of h.vis.parent!.children) {
      if (thing === h.vis) continue;
      thing.position.applyQuaternion(by);
      thing.quaternion.premultiply(by);
    }
  }

  pose(0, { speed: 0, bend: 0, crouch: 0, look: null, left: null, right: null });

  return {
    root: j.root,
    say: (speech) => worn.say(speech),
    wear: (grown, closeUp) => worn.wear(grown, closeUp),
    worn,
    beginWelcome(target) {
      const speech = worn.scene();
      welcome = target;
      return { pose: speech.pose, stop() { welcome = null; speech.stop(); } };
    },
    pose(dt, how) {
      pose(dt, how);
      worn.frame(dt);
    },
    dressSeated() {
      for (const layer of layers) layer.lay();
      j.root.updateMatrixWorld(true);
      apronCloth.lay();
    },
    carry(side, thing) {
      (side === 'left' ? j.handL : j.handR).attach(thing);
      // (the hand closing on it quickly, a grasp's turn: eased at an open hand's pace, the thing was turned back with it,
      // and a broom just taken up pointed back through his legs, `lab tavern`)
      wristQuick[side === 'left' ? 0 : 1] = GRASP_QUICK;
      seating = { thing, from: thing.getWorldPosition(new Vec3()), t: 0 };
      rolls[side === 'left' ? 0 : 1].taken(thing, thing.getWorldQuaternion(new Quat()), j.root.getWorldQuaternion(new Quat()));
    },
    drop(thing, to) {
      to.attach(thing);
      // (no longer coming into his fist: taken and put away with nobody there, his body never posed between, the broom in
      // its corner was drawn to where his hand had met it, half a metre into the floor, as a hero came in)
      if (seating?.thing === thing && !KEEPER_FIST_SEAT.seatsDropped) seating = null;
    },
    rag,
    get tucksAt() { return tuckedNow().at; },
    tuckRag(tucked) {
      if (tucked === ragTucked) return;
      ragTucked = tucked;
      if (tucked) {
        j.hips.add(rag);
        tuckIn();
      } else j.handR.add(rag);
    },
    get ragTucked() { return ragTucked; },
    placed() {
      gait.place();
      for (const i of [0, 1]) {
        easedSet[i] = wristSet[i] = wristSeen[i] = armWas[i].seen = false;
        weight[i] = blendOf[i] = 0;
        kindOff[i].set(0, 0, 0);
      }
    },
    get placings() { return gait.placings; },
    handBones: [handL, handR],
    hands(out) {
      for (const [i, h] of [handL, handR].entries()) {
        h.vis.updateWorldMatrix(true, false);
        // (a hand laid flat, its palm's middle: the grip a fist closes round lies on an open hand's back, 9 cm over the
        // towel it pressed, `lab tavern`)
        // (eased from the one to the other as the hand changes its hold, as the hand itself is: switched in a frame,
        // the point read jumped 6 cm)
        // (a point on the back of his fist, as every measure of his hands has read it: the fist's own axis is `fistAxisLocal`)
        h.vis.localToWorld(out[i].copy(FIST_BACK).lerp(FLAT_PALM, flatShare[i]));
      }
    },
    feet(out) {
      j.ankleL.getWorldPosition(out[0]);
      j.ankleR.getWorldPosition(out[1]);
      return gait.planted();
    },
    ankles: [j.ankleL, j.ankleR],
    joints: j,
    parts,
    legs,
    gait,
  };
}

/** A rag bunched in a fist and hanging from it in soft folds, its hem uneven: its origin where the fist holds it,
 *  hanging down its -y. */
function ragGeometry(): Geometry {
  const rng = mulberry(29), rows: Vec3[][] = [], N = 24, phase = rng() * 6;
  for (let k = 0; k <= 8; k++) {
    const s = k / 8, row: Vec3[] = [];
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * Math.PI * 2;
      // (gathered tight in the fist, opening as it falls; deep folds round it, flattened front to back)
      const r = lerp(0.012, 0.055, smooth(Math.min(1, s * 1.4))) * (1 + 0.28 * Math.sin(a * 5 + phase) * s);
      const hem = s * (0.13 + 0.03 * Math.sin(a * 3 + phase * 2) + 0.015 * Math.sin(a * 7));
      row.push(V(r * Math.cos(a), 0.012 - hem, r * Math.sin(a) * 0.55));
    }
    rows.push(row);
  }
  return rowsSurface(rows, 4);
}

/** His clothes on the rig: the striped shirt, its placket buttoned, soft folds at the waist, its collar under a red
 *  neckerchief knotted at the throat; the long oiled-leather apron, a bib on his chest on straps over his shoulders
 *  and a skirt from his waist to below his knees, stitched round its edges, a pocket on its front; a striped linen
 *  towel over his left shoulder; sleeves rolled in a thick cuff above the elbow, bare forearms; trousers and boots. */
function dressBody(j: Joints, add: Add, M: Mats) {
  /** what is sewn on the skirt, and the piece it is sewn on where not the leather itself */
  const sewn: { piece: Mesh; on?: Mesh }[] = [];
  const layers: Mesh[] = [];
  let skirt: Mesh;
  const N = 40;
  const ring = (y: number, w: number, d: number, fold: number, belly: number, seed: number) => {
    const row: Vec3[] = [];
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * Math.PI * 2;
      const [x, z] = oval(a, w, d);
      const f = 1 + fold * (Math.sin(a * 7 + seed) * 0.6 + Math.sin(a * 13 + seed * 2) * 0.4) * (0.6 + 0.4 * Math.cos(a));
      row.push(new Vec3(x * f, y, z * f + belly * Math.max(0, Math.cos(a)) ** 2));
    }
    return row;
  };
  type Row = [number, number, number, number, number];
  // --- the shirt: chest, up over the shoulders to the collar ---
  const chestRows: Row[] = [
    [-0.1, 0.205, 0.165, 0.012, 0.04], [0.0, 0.208, 0.16, 0.01, 0.03], [0.08, 0.215, 0.152, 0.008, 0.015],
    [0.14, 0.222, 0.142, 0.006, 0], [0.185, 0.225, 0.13, 0.004, 0], [0.215, 0.208, 0.115, 0.002, 0],
    [0.238, 0.16, 0.096, 0, 0], [0.255, 0.105, 0.08, 0, 0], [0.285, 0.062, 0.064, 0, 0],
  ];
  // (gathered where it's tucked in at the waist: deeper folds low)
  const waistRows: Row[] = [
    [SHIRT_FOOT, 0.2, 0.17, 0.022, 0.03], [-0.06, 0.2, 0.172, 0.018, 0.05], [0.02, 0.198, 0.17, 0.014, 0.06],
    [0.1, 0.196, 0.165, 0.012, 0.05], [0.2, 0.196, 0.16, 0.01, 0.04],
  ];
  // (the chest's hem laid on the belly's own cloth where it overlaps it, its width, depth and folds the belly's there:
  // a centimetre wider, a stripe at the same angle round him stood a few mm further out below the hem, and seen from
  // behind or the side each stepped sideways at it, from PC Manager on Victor's review of #704)
  const hemOnSpine = j.chest.position.y + chestRows[0][0];
  const hemAt = waistRows.findIndex((r) => r[0] >= hemOnSpine), hemHi = waistRows[Math.max(0, hemAt)];
  const hemLo = waistRows[Math.max(0, hemAt - 1)], hemT = hemHi === hemLo ? 0 : (hemOnSpine - hemLo[0]) / (hemHi[0] - hemLo[0]);
  const [, hemW, hemD, hemF, hemB] = hemLo.map((v, k) => lerp(v, hemHi[k], hemT));
  const chestRings = chestRows.map(([y, w, d, f, b], k) => (k === 0 ? ring(y, hemW, hemD, hemF, hemB, 2.4) : ring(y, w, d, f, b, 1.1)));
  stripesRound(add(rowsSurface(chestRings, 1.2), M.shirt, j.chest, 'shirt chest'), N + 1);
  const waist = waistRows.map(([y, w, d, f, b]) => ring(y, w, d, f, b, 2.4));
  // Tuck the hem into the trousers so the back stays inside them as his spine bends.
  for (const p of waist[0]) { p.x *= 0.89; p.z *= 0.65; }
  const belly = add(rowsSurface(waist, 1.2), M.shirt, j.spine, 'shirt belly');
  stripesRound(belly, N + 1);
  layers.push(belly);
  const front = (rows: Row[], y: number) => {
    const at = rows.findIndex((r) => r[0] >= y), hi = rows[Math.max(0, at)], lo = rows[Math.max(0, at - 1)];
    const t = hi === lo ? 0 : (y - lo[0]) / (hi[0] - lo[0]);
    return { w: lerp(lo[1], hi[1], t), d: lerp(lo[2], hi[2], t), b: lerp(lo[4], hi[4], t) };
  };
  /** a point on the body's front at (x, y), `lift` off it */
  const onFront = (rows: Row[], x: number, y: number, lift: number) => {
    // Invert oval's x = w * sin(a)^(2/2.4), including at the outer edges of the bib.
    const { w, d, b } = front(rows, y), a = Math.asin(clamp(Math.abs(x) / w, 0, 1) ** 1.2), [, z] = oval(a, w, d);
    return new Vec3(x, y, z + b * Math.cos(a) ** 2 + lift);
  };
  // --- the shirt's placket down his chest above the bib, two bone buttons on it ---
  {
    const rows: Vec3[][] = [];
    for (let k = 0; k <= 4; k++) {
      const y = lerp(0.2, 0.262, k / 4), row: Vec3[] = [];
      for (let i = 0; i <= 2; i++) row.push(onFront(chestRows, lerp(-0.012, 0.012, i / 2), y, 0.004));
      rows.push(row);
    }
    stripesByAngle(add(rowsSurface(rows, 3), M.shirt, j.chest, 'shirt placket'));
    for (const y of [0.21, 0.235]) {
      add(shapes.cylinder(0.0055, 0.0055, 0.003, 10).rotateX(Math.PI / 2), M.bone, j.chest, 'shirt button', false)
        .position.copy(onFront(chestRows, 0, y, 0.007));
    }
  }
  // --- the shirt's collar standing up round his neck behind the neckerchief, highest at the back: with none, his
  // neck showed long and bare from the shirt's neckline to his hair, "slightly too long neck... especially when he
  // looks down" ---
  {
    const rows: Vec3[][] = [];
    // (outside his neck's base, about 6.6 cm round and set back under his skull: inside it, the collar showed nowhere at
    // his back, a loose flap at his throat's side)
    // (its foot on the shirt's shoulders, wider, so no skin shows under it)
    for (const [y, r, back] of [[0.236, 0.096, 0], [0.265, 0.083, 0.014], [0.293, 0.077, 0.03]] as const) {
      const row: Vec3[] = [];
      for (let i = 0; i <= 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        // (cut low at his throat, under the knot, standing at the back and sides)
        const front = Math.max(0, Math.cos(a)) ** 3;
        row.push(new Vec3(Math.sin(a) * r, y + back * (1 - front) - (y - 0.236) * front, Math.cos(a) * r * (Math.cos(a) < 0 ? 1.15 : 0.95) - 0.005));
      }
      rows.push(row);
    }
    stripesRound(add(rowsSurface(rows, 2), M.shirt, j.chest, 'shirt collar'), 25);
  }
  // The neckerchief wraps over the collar and dips towards the knot. Both tails lie on the shirt's
  // actual curve, clear of the bib at their tips. A cord round the neck disappeared inside the collar.
  {
    const folds: Vec3[][] = [];
    for (const [height, radius] of [[0.248, 0.101], [0.253, 0.113], [0.267, 0.106], [0.271, 0.096],
      [0.279, 0.102], [0.291, 0.095], [0.294, 0.077]]) {
      const row: Vec3[] = [];
      for (let i = 0; i <= N; i++) {
        const a = i / N * Math.PI * 2, dip = Math.max(0, Math.cos(a)) ** 4;
        const r = radius + 0.002 * Math.sin(a * 9 + height * 130);
        row.push(V(r * Math.sin(a), height + 0.012 - 0.033 * dip + 0.004 * Math.sin(a * 3), r * Math.cos(a)));
      }
      folds.push(row);
    }
    const cloth = [rowsSurface(folds, 3)];
    for (const s of [-1, 1]) {
      const tail: Vec3[][] = [];
      for (let k = 0; k <= 10; k++) {
        const t = k / 10, row: Vec3[] = [];
        for (let i = -4; i <= 4; i++) {
          const u = i / 4, x = s * (0.012 + t * 0.043) + u * (0.012 + 0.012 * Math.sin(2.6 * t));
          const y = 0.241 - t * (s > 0 ? 0.066 : 0.09) + s * u * 0.015 * t;
          row.push(onFront(chestRows, x, y, 0.023 + 0.004 * Math.cos(5 * u + 2 * t)));
        }
        tail.push(row);
      }
      cloth.push(rowsSurface(tail.reverse(), 3));
    }
    cloth.push(shapes.sphere(1, 16, 10).scale(0.03, 0.022, 0.022).rotateZ(-0.28).translate(0, 0.239, 0.115));
    add(mergeGeometries(cloth), M.scarf, j.chest, 'neckerchief');
  }
  // Cut the bib in one piece from the waist to the buckles. Below the chest it follows the shirt's
  // twist, so leaning across the bar can't open a stripe of shirt between the two pieces of leather.
  {
    const pivot = j.chest.position.y, seam = pivot + CHEST_HEM, top = pivot + 0.19;
    const heights = [-0.027, 0, 0.03, 0.065, 0.1, seam, pivot - 0.05, pivot, pivot + 0.04,
      pivot + 0.08, pivot + 0.11, pivot + 0.14, top - 0.016, top];
    const bib = (y: number, u: number, inset = 0, lift = 0) => {
      const half = lerp(0.193, 0.115, smooth(clamp(y / top, 0, 1))) - inset;
      const off = 0.013 + lift + 0.002 * Math.cos(u * 7 + y * 27);
      return y <= seam ? onFront(waistRows, half * u, y, off)
        : onFront(chestRows, half * u, y - pivot, off).add(j.chest.position);
    };
    const panel = heights.map(y => Array.from({ length: 17 }, (_, i) => bib(y, i / 8 - 1)));
    layers.push(add(rowsSurface(panel, 2), M.apron, j.spine, 'apron bib'));
    const stitches = [-1, 1].map(s => cord(heights.map(y => bib(y, s, 0.009, 0.002)), 0.0012, false, 40));
    stitches.push(cord(panel[0].map((_, i) => bib(top - 0.009, i / 8 - 1, 0.009, 0.002)), 0.0012, false, 20));
    layers.push(add(mergeGeometries(stitches), M.thread, j.spine, 'apron stitching', false));

    // Wide straps cross at his shoulder blades and turn through brass rings at the bib.
    const straps: Geometry[] = [], fittings: Geometry[] = [];
    for (const s of [-1, 1]) {
      const path = [
        V(s * 0.094, 0.148, 0.162), V(s * 0.094, 0.19, 0.147), V(s * 0.101, 0.223, 0.115),
        V(s * 0.109, 0.256, 0.073), V(s * 0.112, 0.266, 0.018), V(s * 0.111, 0.26, -0.052),
        V(s * 0.106, 0.23, -0.091), V(s * 0.084, 0.18, -0.136), V(s * 0.045, 0.12, -0.156),
        V(0, 0.065, -0.168 - 0.003 * s), V(-s * 0.055, 0, -0.169), V(-s * 0.096, -0.06, -0.157),
        V(-s * 0.141, -0.14, -0.144), V(-s * 0.164, -0.213, -0.124),
      ];
      const curve = new CatmullRom3(path), rows: Vec3[][] = [];
      for (let i = 0; i <= 38; i++) {
        const p = curve.getPointAt(i / 38), sign = Math.sign(p.z);
        rows.push([-1, -0.85, 0, 0.85, 1].map(u => {
          const x = p.x + u * 0.016, y = p.y + pivot, crown = 0.003 * (1 - u * u);
          let z = p.z + sign * (crown - p.x * u * 0.032);
          if (sign < 0 && p.y < 0.22) {
            const { w, d } = y < seam ? front(waistRows, y) : front(chestRows, p.y);
            const back = -d * Math.max(0, 1 - (Math.abs(x) / w) ** 2.4) ** (1 / 2.4);
            z = lerp(z, back - 0.009 - s * 0.003 - crown, smooth(clamp((0.22 - p.y) / 0.05, 0, 1)));
          }
          return V(x, y, z);
        }));
      }
      straps.push(rowsSurface(rows, 3));
      fittings.push(shapes.torus(0.017, 0.0032, 6, 18).rotateX(-0.36).translate(s * 0.094, 0.184, 0.151),
        shapes.sphere(1, 10, 6).scale(0.006, 0.006, 0.003).translate(s * 0.094, 0.156, 0.164));
    }
    layers.push(add(mergeGeometries(straps), M.strap, j.spine, 'apron straps'));

    // A small beaten oak leaf for the Ember & Oak. Fold it down the midrib so the two halves catch
    // different light and set the stem and lobes on the curve of the leather.
    const widths = [0, 10, 13, 9, 19, 21, 14, 22, 21, 12, 14, 9, 1];
    const leaf = widths.map((w, i) => [-1, 0, 1].map(s => {
      const x = (i - 6) * 0.002 + s * w * 0.001, y = 0.058 + i * 0.006 - s * w * 0.00028;
      return onFront(chestRows, x, y, s ? 0.018 : 0.024);
    }));
    fittings.push(rowsSurface(leaf), cord([onFront(chestRows, -0.019, 0.041, 0.022), leaf[0][1], leaf[10][1]], 0.002, false, 10));
    add(mergeGeometries(fittings), M.brass, j.chest, 'apron rings, rivets and oak leaf', false);
  }
  // --- the apron's skirt: from his waist to below his knees round his front and sides, stitched at its hem, a pocket
  // on its front, a tie at the back ---
  {
    const at = (t: number, i: number) => {
      const y = lerp(-0.64, 0.06, t), w = lerp(0.24, 0.21, t), d = lerp(0.2, 0.18, t), half = lerp(0.23, 0.19, t);
      const x = lerp(-half, half, i / 10), a = Math.asin(clamp(x / (w + 0.01), -1, 1)), [, z] = oval(a, w, d);
      return new Vec3(x, y, z + lerp(0.015, 0.04, t) * Math.cos(a) ** 2 + 0.02 + 0.008 * Math.sin(i * 1.9 + t * 9) * (1 - t));
    };
    const lap: Vec3[][] = [];
    for (let k = 0; k <= 12; k++) {
      const row: Vec3[] = [];
      for (let i = 0; i <= 10; i++) row.push(at(k / 12, i));
      lap.push(row);
    }
    skirt = add(rowsSurface(lap, 2), M.apron, j.hips, 'apron skirt');
    // (each piece sewn on lies on the faces of the one under it, not on the curve those were cut from: up to 4 mm off it
    // between two points, the thread sank)
    const onto = (under: Mesh, p: Vec3, over: number) => {
      const { position } = under.geometry.attributes;
      const face = faceUnder(position.array, under.geometry.index!.array, p.x, p.y);
      return p.setZ(face.z + over / Math.max(0.35, face.ahead));
    };
    /** a thread through `ends` ([how far up the skirt, how far across it]), sewn on `under` */
    const thread = (under: Mesh, ends: [number, number][]) => {
      const points: Vec3[] = [];
      ends.slice(1).forEach(([t, i], leg) => {
        for (let k = leg ? 1 : 0; k <= 12; k++) points.push(onto(under, at(lerp(ends[leg][0], t, k / 12), lerp(ends[leg][1], i, k / 12)), 0.001));
      });
      return cord(points, 0.0012, false, points.length * 2);
    };
    const hemmed = add(thread(skirt, [[0.025, 0], [0.025, 3.3], [0.025, 6.7], [0.025, 10]]), M.thread, j.hips, 'apron hem stitching', false);
    sewn.push({ piece: hemmed });
    // (a pocket: a patch of the leather over the skirt, its sides and foot stitched)
    const under = skirt, pocketRows = [0.45, 6 / 12, 7 / 12, 0.66].map(t => [3, 4, 5, 6, 7].map(i => onto(under, at(t, i), 0.004)));
    const pocket = add(rowsSurface(pocketRows, 2), M.apron, j.hips, 'apron pocket', false);
    const seam = thread(pocket, [[0.66, 3.1], [0.46, 3.1], [0.46, 6.9], [0.66, 6.9]]);
    sewn.push({ piece: pocket }, { piece: add(seam, M.thread, j.hips, 'apron pocket stitching', false), on: pocket });
    const belt = [-0.033, -0.029, 0.014, 0.018].map((y, i) =>
      ring(y, 0.216, i === 0 || i === 3 ? 0.18 : 0.185, 0, 0.072, 0));
    // (its back goes with his shirt as he leans, its front stays on the apron: left behind whole, his shirt came 3 cm
    // through it at his back and the braces ended in the cloth; taken whole, its front went into his trousers)
    const tie = add(rowsSurface(belt, 2), M.strap, j.spine, 'apron tie');
    tie.userData.layBack = BELT_BACK;
    layers.push(tie);
  }
  // --- the towel over his left shoulder: down his chest a hand's length, over the shoulder and down his back, its
  // cloth folded in long creases along it ---
  {
    const path = [
      V(0.149, -0.028, 0.18), V(0.148, 0.08, 0.16), V(0.142, 0.188, 0.127),
      V(0.145, 0.253, 0.077), V(0.151, 0.275, 0), V(0.149, 0.248, -0.077),
      V(0.152, 0.17, -0.122), V(0.145, 0.08, -0.143), V(0.14, -0.055, -0.154),
    ];
    const curve = new CatmullRom3(path), rows: Vec3[][] = [];
    for (let k = 0; k <= 32; k++) {
      const t = k / 32, p = curve.getPointAt(t), row: Vec3[] = [];
      const turn = Math.PI * smooth(clamp((t - 0.31) / 0.38, 0, 1));
      for (let i = 0; i <= 16; i++) {
        const u = i / 8 - 1, x = 0.051 * u;
        const fold = 0.008 * Math.sin(10 * u + 2 * t) + 0.003 * Math.sin(17 * u - 3 * t);
        const rise = 0.013 + fold - x * 0.42;
        row.push(V(p.x + x, p.y + Math.sin(turn) * rise + x * 0.13, p.z + Math.cos(turn) * rise));
      }
      rows.push(row);
    }
    // The selvage follows the long folds at a constant distance from the edge.
    const towel = rowsSurface(rows, 4), uv = towel.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setX(i, (i % 17) / 16);
    add(towel, M.towel, j.chest, 'towel');
  }
  // --- trousers from the hips to the boots ---
  add(rowsSurface([0, 1, 2, 3, 4].map((k) => ring(lerp(-0.1, 0.08, k / 4), lerp(0.215, 0.2, k / 4), 0.175, 0.012, lerp(0.02, 0.03, k / 4), 5.1)), 1.2),
    M.trousers, j.hips, 'trouser seat');
  // (his trousers fall straight over his boots to the instep, their hem flared a little; the boots' shafts ride his
  // shins inside them and their feet his ankles, so nothing of a boot's top shows. A cylinder on the ankle wider than
  // the trouser leg, its top open with the leg standing inside it, read "like some logs... not attached to his leg")
  const shin = j.P.shinL;
  for (const [thigh, knee, ankle, s] of [[j.thighL, j.kneeL, j.ankleL, 1], [j.thighR, j.kneeR, j.ankleR, -1]] as const) {
    add(sleeve([[0.08, -j.P.thighL - 0.02], [0.086, -0.3], [0.092, -0.15], [0.098, 0.02]], 0.04, 1 + s), M.trousers, thigh, 'trouser thigh');
    add(sleeve([[0.067, -shin + 0.022], [0.066, -shin + 0.05], [0.062, -0.32], [0.061, -0.24], [0.064, -0.15], [0.07, 0], [0.078, 0.06]], 0.035, 3 + s),
      M.trousers, knee, 'trouser');
    add(sleeve([[0.044, -shin - 0.035], [0.049, -shin - 0.01], [0.052, -shin + 0.04], [0.05, -shin + 0.1], [0.047, -shin + 0.14]], 0.01, 15 + s),
      M.boot, knee, 'boot shaft');
    add(bootFoot(), M.boot, ankle, 'boot foot');
    // (its sole up to the upper's foot and inside its edge: thin and wider than it, a gap between, it read as a
    // slab the shoe stood on)
    add(bootSole(-0.012, 0, 1, 0.02), M.sole, ankle, 'boot sole');
    add(bootSole(-0.014, 0, 0.3, 0.032), M.sole, ankle, 'boot heel');
  }
  // --- the sleeves: the shirt's, full, rolled above the elbow in a thick cuff of two turns; his forearms bare below ---
  for (const [shoulder, s] of [[j.shoulderL, 1], [j.shoulderR, -1]] as const) {
    // (closed at its top over the shoulder joint: open, the shirt's inside showed there as a hole, "small holes from
    // the top of his shoulder")
    const linen = sleeve([[0.062, -0.253], [0.07, -0.232], [0.079, -0.222], [0.081, -0.207],
      [0.074, -0.193], [0.078, -0.186], [0.083, -0.171], [0.081, -0.155], [0.076, -0.143],
      [0.081, -0.126], [0.085, -0.085], [0.086, -0.035], [0.083, 0.009], [0.075, 0.04],
      [0.059, 0.06], [0.034, 0.074], [0.0005, 0.08]], 0.074, 5 + s);
    // Cut the stripes across the rounded shoulder like a flat sleeve pattern. Angular UVs
    // drew a six-pointed star where all the stripes came together on top of the shoulder.
    const pos = linen.attributes.position, uv = linen.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i), x = pos.getX(i), z = pos.getZ(i);
      const gathered = Math.exp(-(((y + 0.18) / 0.063) ** 2));
      pos.setY(i, y + (s * x * 0.16 + z * 0.07) * gathered);
      uv.setX(i, 0.64 + x * 11 + gathered * 0.06 * Math.sin(45 * y));
    }
    linen.computeVertexNormals();
    add(linen, M.shirt, shoulder, 'sleeve');
    // The rolled end shows the weft across the sleeve, with a narrow border on the outer turn.
    const cuff = sleeve([[0.05, -0.279], [0.064, -0.285], [0.072, -0.281], [0.076, -0.27],
      [0.076, -0.257], [0.071, -0.252], [0.078, -0.247], [0.079, -0.237], [0.077, -0.226],
      [0.07, -0.219]], 0.035, 7 + s);
    const roll = cuff.attributes.position;
    for (let i = 0; i < roll.count; i++) {
      const y = roll.getY(i);
      cuff.attributes.uv.setX(i, (y + 0.28) * 13);
      roll.setY(i, y + 0.075 * s * roll.getX(i));
    }
    cuff.computeVertexNormals();
    add(cuff, M.shirt, shoulder, 'sleeve cuff');
    // (his bare arm runs on up inside the rolled sleeve, `keeperForearm.ts`: looking up into the cuff from below or
    // behind, the shirt's inside and the dark past it showed through, Kenneth's round 4)
  }
  return { skirt, cols: 11, sewn, layers };
}

const _solidInv = new Mat4(), _inSolid = new Vec3(), heldUp = new Vec3();
/** `point` (world) moved out of `solid` grown by `r`, along the line from its middle, if it's inside */
function outOfSolid(point: Vec3, solid: Solid, r: number): void {
  solid.at.updateWorldMatrix(true, false);
  _solidInv.copy(solid.at.matrixWorld).invert();
  _inSolid.copy(point).applyMatrix4(_solidInv).sub(solid.c);
  const rx = solid.r.x + r, ry = solid.r.y + r, rz = solid.r.z + r;
  const k = Math.hypot(_inSolid.x / rx, _inSolid.y / ry, _inSolid.z / rz);
  if (k >= 1 || k < 1e-6) return;
  _inSolid.multiplyScalar(1 / k).add(solid.c).applyMatrix4(solid.at.matrixWorld);
  point.copy(_inSolid);
}

/** His shirt as one cloth (from Victor's review: "why stripes not matching /aligned"): its stripes laid by his body,
 *  never by each part's own UVs. Round his trunk a part's stripes are placed by the angle round him from his front, a
 *  whole number of repeats round, so they meet across every seam between the parts (the chest's, the belly's, the
 *  collar's, the placket's) and close on themselves at his spine. The sleeves use the same spacing across a flat
 *  pattern (about 9 cm a repeat). Laid by each part's own UVs, the stripes broke
 *  at every seam, met in a V down his back and ran at their own spacing on the sleeves. */
const STRIPES = { round: 14 };

/** a ring-made part (merchant.ts `rowsSurface`, rows of `n` points from his front round, closing on itself): each
 *  point's u by its true angle round him, unwrapped along its ring (by its place in the ring, the rings being ovals of
 *  their own widths, the same place was another angle at his sides, and the stripes stepped there) */
function stripesRound(mesh: Mesh, n: number): void {
  const uv = mesh.geometry.attributes.uv as Attribute, pos = mesh.geometry.attributes.position;
  for (let row = 0; row * n < uv.count; row++) {
    let was = 0;
    for (let i = 0; i < n; i++) {
      const k = row * n + i;
      let a = Math.atan2(pos.getX(k), pos.getZ(k));
      // (round from his front: each point a little further round than the last, its last back at his front)
      while (a < was - Math.PI) a += Math.PI * 2;
      while (a > was + Math.PI) a -= Math.PI * 2;
      if (i === n - 1) a = Math.PI * 2 + Math.atan2(pos.getX(k), pos.getZ(k));
      was = a;
      uv.setX(k, (a / (Math.PI * 2)) * STRIPES.round);
    }
  }
  uv.needsUpdate = true;
}

/** a patch on his front (the placket): each point's u by its angle round him, as the rings' */
function stripesByAngle(mesh: Mesh): void {
  const uv = mesh.geometry.attributes.uv as Attribute, pos = mesh.geometry.attributes.position;
  for (let k = 0; k < uv.count; k++) {
    // (from -half a turn to half: the placket is on his front, where a turn's wrap would cut it)
    const a = Math.atan2(pos.getX(k), pos.getZ(k));
    uv.setX(k, (a / (Math.PI * 2)) * STRIPES.round);
  }
  uv.needsUpdate = true;
}

/** the least of his chest's turn since his shirt was last laid that lays it again (its quaternion's parts, summed: some
 *  0.02 degrees, 0.2 mm of cloth): laid at the least stir, its normals were a fifth of his time a frame */
const SHIRT_STILL = 2e-4;

/** The shirt's belly (on his spine) turned with his chest's twist on it, by none of it at the belly's foot and all of
 *  it at its top, under the chest's piece: the two pieces hang on two joints, and as his chest turned against his hips
 *  (his walk's swing, his looking round) their stripes stepped a stripe apart at the seam between them (Victor: "why
 *  stripes not matching /aligned"). */
class ShirtTwist {
  private readonly rest: Float32Array;
  private readonly shares: Float32Array;
  private readonly qWas = new Quat(0, 0, 0, 0);

  /** Every layer takes exactly the same turn at the same height on the spine, even a strap
   *  starting halfway up the shirt. Above the seam each follows the chest rigidly. */
  constructor(private readonly mesh: Mesh, private readonly chest: Node, seam: number) {
    this.rest = Float32Array.from(mesh.geometry.attributes.position.array as Float32Array);
    const count = this.rest.length / 3;
    const shares = new Float32Array(count);
    const span = seam - SHIRT_FOOT, behind = mesh.userData.layBack as readonly [number, number] | undefined;
    for (let i = 0, p = 0; p < count; i += 3, p++) {
      shares[p] = smooth(clamp((this.rest[i + 1] - SHIRT_FOOT) / span, 0, 1));
      if (behind) shares[p] *= smooth(clamp((behind[0] - this.rest[i + 2]) / (behind[0] - behind[1]), 0, 1));
    }
    this.shares = shares;
  }

  /** laid for the frame, the chest's turn on the spine as the pose left it, about the chest joint: its twist and its
   *  lean both (taken by its twist alone, the chest's lean over his walk still stepped the stripes at his sides) */
  lay(): void {
    const q = this.chest.quaternion;
    let qx = q.x, qy = q.y, qz = q.z, qw = q.w;
    if (Math.abs(qx - this.qWas.x) + Math.abs(qy - this.qWas.y) + Math.abs(qz - this.qWas.z) < SHIRT_STILL) return;
    this.qWas.set(qx, qy, qz, qw);
    const pos = this.mesh.geometry.attributes.position as Attribute, arr = pos.array as Float32Array, rest = this.rest;
    if (qw < 0) { qx = -qx; qy = -qy; qz = -qz; qw = -qw; }
    const sinHalf = Math.hypot(qx, qy, qz);
    if (sinHalf < 1e-7) {
      arr.set(rest);
      pos.needsUpdate = true;
      this.mesh.geometry.computeVertexNormals();
      return;
    }
    const halfAngle = Math.atan2(sinHalf, qw);
    const invSin = 1 / sinHalf;
    const ax = qx * invSin, ay = qy * invSin, az = qz * invSin;
    const pivot = this.chest.position;
    const pivX = pivot.x, pivY = pivot.y, pivZ = pivot.z;
    const shares = this.shares;
    let lastShare = -1, rx = 0, ry = 0, rz = 0, rw = 1;
    for (let i = 0, p = 0; i < arr.length; i += 3, p++) {
      const share = shares[p];
      if (share === 0) continue;
      if (share !== lastShare) {
        lastShare = share;
        const a = share * halfAngle, s = Math.sin(a);
        rx = ax * s; ry = ay * s; rz = az * s; rw = Math.cos(a);
      }
      const vx = rest[i] - pivX, vy = rest[i + 1] - pivY, vz = rest[i + 2] - pivZ;
      const tx = 2 * (ry * vz - rz * vy), ty = 2 * (rz * vx - rx * vz), tz = 2 * (rx * vy - ry * vx);
      arr[i] = pivX + vx + rw * tx + (ry * tz - rz * ty);
      arr[i + 1] = pivY + vy + rw * ty + (rz * tx - rx * tz);
      arr[i + 2] = pivZ + vz + rw * tz + (rx * ty - ry * tx);
    }
    pos.needsUpdate = true;
    this.mesh.geometry.computeVertexNormals();
  }
}

/** a hinge joint's bend (rad), from its turn */
const bendOf = (q: Quat): number => 2 * Math.acos(Math.min(1, Math.abs(q.w)));
