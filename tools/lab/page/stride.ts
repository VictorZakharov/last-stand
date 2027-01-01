// `lab stride`: a hero's run, read as a body in motion: what `lab form` (the shape of the run against a runner's) and
// `lab gait` (how the walks start, turn and stop) don't. Over whole strides at full speed, straight on and with his
// aim off the way he goes:
// - his planted feet: how far each slid while it bore him (`slipOf` in `feet.ts`);
// - every joint, the arms' and the wrists' too: whether one snapped, and the most its turning changed in a frame;
// - the loop: each joint a whole stride on, against where it was (its end meeting its start, at every point of it);
// - his head: how far it turns, tilts and nods in the world, beside what his chest does under it;
// - each arm: how far the upper arm, the elbow and the wrist go, and how late the forearm follows the upper arm and
//   the hand the forearm;
// - every joint against a body's ranges (`measureBody`, `breaches`).
// Changing the way he goes (off from standing, a stop, a turn, an S to either side) is read a frame at a time instead.
// `--film` films the same runs instead, as the player sees him and from close up, at the game's own speed.
import { Node, Quat, Vec3 } from './sceneApi.ts';
import type { Armour, Frame, Lab, Pictured, ViewName } from './lab';
import type { ViewMode } from '../../../src/core/renderer';
import { showOverlays, showPanels } from '../../../src/core/renderer';
import { CAMERA } from '../../../src/data/balance';
import { breaches, drawnHand, measureBody, type BodyAngles } from '../../../src/entities/models/anatomy';
import type { LegIK } from '../../../src/entities/models/ik';
import type { Joints } from '../../../src/entities/models/rig';
import type { HeldStyle } from '../../../src/types';
import { blowNow } from './blowNow';
import { asFrame } from './clipFrame';
import { bootOf, placed } from './bootSlip';
import { causeOf, slipOf } from './feet';
import { stylesOf } from './form';
import { shapesOf, solePoints } from './soles';
import { setUpClear, straightProblems } from './straightRun';
import { armsCanary, armsListed, armsOver, judgeArms, type ArmsOver } from './strideArms';
import { bladesCanary, bladesListed, bladesOver, judgeBlades, type BladesOver } from './strideBlades';
import { coatCanary, coatOver, type CoatOver } from './strideCoat';
import { judgeLean, judgeSways, leanOf, leantOver, swayedOver } from './strideLean';
import { shieldCanary, shieldOver, type ShieldOver } from './strideShield';
import { judgeShield } from './strideShieldJudge';
import {
  bracedAt, fastestIn, jerksIn, lagOf, longestOff, movesOf, pushesOf, seamsIn, shortestUp, snapsIn, spanOf, swingOf,
  wholeStrides,
  type Turn, type Turns,
  type Worst,
} from './strideJudge';
import { setTunes, tunesNow } from './tunes';

/** What `lab stride` is asked. */
export interface StrideOptions {
  /** the runs (`RUNS`' names; all by default) */
  runs?: string[];
  /** the ways of holding the weapons to run with (the class's all by default) */
  gear?: HeldStyle[];
  /** the armour he wears (as the boot rolled it by default) */
  wear?: Armour[];
  /** the shield he carries, by its base (the full-size one by default: the boot rolls him a buckler) */
  offhand?: string;
  /** the weapon held, by its base */
  weapon?: string;
  /** plant the faults the measure must catch, one of each kind */
  canary?: boolean;
  /** stop and turn at this many points of his stride, evenly over one (1 by default) */
  points?: number;
  /** list every frame's legs and arms */
  frames?: boolean;
  /** as a partner's screen has him: his legs never told where his player steers him */
  partner?: boolean;
  /** film each stop and turn this many frames on in his stride, a film each (0 by default) */
  later?: number[];
  /** film the runs instead of measuring them */
  film?: boolean;
  /** the views filmed (`FILMED`'s by default) */
  views?: ViewName[];
  /** the camera keeps looking the way it did as the film began, so his turning is seen */
  still?: boolean;
  /** tunable values set at each run's set-up */
  tune?: Record<string, number[]>;
  /** film each run again with these set, for a look at both */
  beside?: Record<string, number[]>;
  /** what its films' names end in */
  suffix?: string;
}

/** What a run of `lab stride` says: its lines, its pictures and what it found wrong. */
export interface StrideReport {
  lines: string[];
  moments: Pictured[];
  problems: string[];
}

/** One way of running: the game's view, the keys held, and, his attack held, how far off the way he goes he aims (rad:
 *  he faces the way he goes but while he fights). */
interface Run {
  name: string;
  what: string;
  view: ViewMode;
  keys: string[];
  aimsOff?: number;
  /** what he does once he runs, instead of running on: the keys from then on; `rest`, from standing still */
  then?: string[];
  rest?: boolean;
  /** he runs in an S from then on: the way he goes swings this far either side (rad), his left first, there and back
   *  in so many frames. Steered by the mouse in the close views; from above, the keys of each side held in turn
   *  (`sides`) */
  weaves?: { by: number; every: number; sides?: [string[], string[]] };
  /** he goes one way and the other in turn from then on, each side's keys held for so many frames, his aim kept */
  strafes?: { every: number; sides: [string[], string[]] };
  /** he holds his attack down from first to last: the Warrior's blow wound up, never let go */
  winds?: boolean;
  /** he raises his shield and holds it up from then on: run with a shield alone */
  blocks?: boolean;
  /** filmed alone: it is the first over again, seen otherwise */
  filmed?: boolean;
}

const RUNS: Run[] = [
  { name: 'straight', what: 'straight on', view: 'top', keys: ['d'] },
  { name: 'aimed', what: 'attacking 60 deg off his way', view: 'top', keys: ['d'], aimsOff: Math.PI / 3 },
  { name: 'shootAhead', what: 'attacking the way he goes', view: 'top', keys: ['d'], aimsOff: 0 },
  { name: 'shootAside', what: 'attacking square to his way', view: 'top', keys: ['d'], aimsOff: Math.PI / 2 },
  { name: 'shootBack', what: 'attacking back the way he came', view: 'top', keys: ['d'], aimsOff: Math.PI },
  { name: 'start', what: 'off from standing', view: 'top', keys: ['d'], then: ['d'], rest: true },
  { name: 'stop', what: 'stopping', view: 'top', keys: ['d'], then: [] },
  { name: 'turnAside', what: 'turning square off his way', view: 'top', keys: ['d'], then: ['s'] },
  { name: 'turnBack', what: 'turning back the way he came', view: 'top', keys: ['d'], then: ['a'] },
  {
    name: 'startAside', what: 'off from standing, attacking square to his way', view: 'top',
    keys: ['d'], aimsOff: Math.PI / 2, then: ['d'], rest: true,
  },
  {
    name: 'stopAhead', what: 'attacking the way he goes, then stopping', view: 'top', keys: ['d'], aimsOff: 0, then: [],
  },
  {
    name: 'stopAside', what: 'attacking square to his way, then stopping', view: 'top',
    keys: ['d'], aimsOff: Math.PI / 2, then: [],
  },
  {
    name: 'stopAsideLeft', what: 'attacking square to his way, to his left, then stopping', view: 'top',
    keys: ['d'], aimsOff: -Math.PI / 2, then: [],
  },
  {
    name: 'shootTurn', what: 'attacking ahead, then backing up', view: 'top', keys: ['d'], aimsOff: 0, then: ['a'],
  },
  {
    name: 'strafe', what: 'attacking ahead, strafing one way and the other', view: 'top', keys: ['d'],
    aimsOff: Math.PI / 2, then: ['a'], strafes: { every: 42, sides: [['a'], ['d']] },
  },
  {
    name: 'windAside', what: 'a blow held wound up, square to his way', view: 'top', keys: ['d'],
    aimsOff: Math.PI / 2, winds: true,
  },
  {
    name: 'block', what: 'on behind his raised shield', view: 'top', keys: ['d'], aimsOff: 0, then: ['d'], blocks: true,
  },
  {
    name: 'curve', what: 'running in an S, steered by the mouse', view: 'third', keys: ['w'], then: ['w'],
    weaves: { by: 0.9, every: 96 },
  },
  {
    name: 'weave', what: 'running in an S on the keys', view: 'top', keys: ['d'], then: ['d'],
    weaves: { by: Math.PI / 4, every: 60, sides: [['d', 'w'], ['d', 's']] },
  },
  {
    name: 'swerve', what: 'running on, A and D pressed in quick turns', view: 'third', keys: ['w'], then: ['w'],
    weaves: { by: Math.PI / 4, every: 36, sides: [['w', 'a'], ['w', 'd']] },
  },
  { name: 'ahead', what: 'straight on, over the shoulder', view: 'third', keys: ['w'], filmed: true },
  { name: 'eyes', what: 'straight on, through his eyes', view: 'first', keys: ['w'], filmed: true },
];
/** the Warrior's attack tapped in rhythm (frames), which links his strikes: held down, he winds one up and keeps it */
const TAP = { every: 13, held: 4 };
/** how far off an aimed run's aim is (m) */
const AIM_FAR = 60;

/** the lane `lab form` runs on, and the way along it (`straightRun.ts` says why this one) */
const START: [number, number] = [-20.6, -8.5];
const WAY = Math.PI / 2;
/** frames to get up to speed, then frames measured: four strides and more */
const SETTLE = 70;
const MEASURED = 160;
/** frames a run's stride takes, both his steps: the points he is stopped and turned at are spread over it */
const STRIDE_FRAMES = 36;
/** frames read of a start, a stop or a turn: done, and standing or running on again */
const CHANGING = 100;
/** a hero slower than this share of his run is held up by something, or, attacking, than this share */
const HELD_UP = 0.5;
const HELD_UP_ATTACKING = 0.3;

/** a planted foot may slide this far in all while it bears him (m) */
const SLIDE_MOST = 0.03;
/** a foot is up at least this long (frames: a tenth of a second, half a person's quickest step), and moves this far in
 *  a frame at most (m: 18 m/s, a sprinter's at the fastest of his swing) */
const UP_LEAST = 6;
/** and he is off both his feet this long at most (frames: 0.2 s, his hips 5 cm up and down again; longer, he hovers) */
const OFF_MOST = 12;
const FOOT_MOST = 0.3;
/** he is pushed hard past this (m/s a second); a foot this near his hips is under them (m); and one may come down this
 *  far to the wrong side of them to push him so (m): a sprinter's first comes down behind his middle (Bezodis,
 *  Willwacher & Salo 2019) */
const PUSHED_LEAST = 7;
const PUSH_SLACK = 0.05;
const PUSH_LANDS_MOST = 0.12;
/** setting off, that is asked of his steps up to this speed (m/s): past it a runner's foot lands ahead of him, pushed
 *  on or not (the Warrior, by his weight, is still pushed at his third step, at 5 of 6) */
const SETS_OFF_TILL = 3.6;
/** stopping, a foot down this far ahead of his hips, the way he was going, holds him up (cm) */
const BRACES_LEAST = 15;
/** what is said where no step came down as he was pushed */
const NONE_DOWN = 'none came down';
/** what the fault of a foot down on the wrong side says */
const WRONG_SIDE = 'to the wrong side to push him';
/** a joint snaps where it turns at least this far in a frame (deg), and far more than in the frames round it */
const SNAP_LEAST = 4;
/** but a leg's only past this (deg a frame): a runner's knee and ankle turn 10 to 17 in the frame his foot lands, in
 *  the run the owner approved, where the legs of the run before it turned 27 to 40 */
const LEG_SNAP_MOST = 18;
/** an arm's, the trunk's or the head's turning may change this much from a frame to the next (deg) */
const JERK_MOST = 4;
/** a joint may be this far, a stride on, from where it was (deg); a leg's by the most it turns in a frame besides, as
 *  the frames of one stride and the next fall either side of a landing */
const SEAM_MOST = 4;
/** a leg may go this far through his coat (m) */
const COAT_INTO_MOST = 0.04;
/** and a thigh may show this far up from the knee out of a coat cut to cover it (m) */
const COAT_BARE_MOST = 0.1;
/** the head may turn, tilt and nod this far in all over a stride (deg) */
const HEAD_MOST = { yaw: 6, roll: 6, pitch: 12 };
/** a bow carried at a run keeps its top tip at least this far below his head's joint (cm): under his chin, out of his
 *  eyes and off his face from in front */
const BOW_LOWEST = 12;
/** a staff in his hand may rock this far in all, fore and aft or side to side (deg) */
const STAFF_MOST = 6;

/** the joints followed; the legs' turning changes at once as a foot lands, so only the others' is judged */
const LEGS = ['thighL', 'thighR', 'kneeL', 'kneeR', 'ankleL', 'ankleR'] as const;
const UPPER = [
  'hips', 'spine', 'chest', 'neck', 'head', 'shoulderL', 'shoulderR', 'elbowL', 'elbowR', 'handL', 'handR',
] as const;
const SIDES = ['L', 'R'] as const;
type Side = (typeof SIDES)[number];
const DEG = 180 / Math.PI;

/** How a part of him is turned in the world against the way he faces (deg): left, to his left side, nodding down. */
interface Attitude {
  yaw: number;
  roll: number;
  pitch: number;
}

/** An arm's three parts, each part's way in the world fore and aft (deg, forward of straight down). */
interface ArmWays {
  upper: number;
  fore: number;
  hand: number;
}

interface StrideFrame {
  phase: number;
  facing: number;
  planted: boolean[];
  soles: Vec3[][];
  /** the points of each boot that may bear on the ground: what a slip is read at */
  boots: Vec3[][];
  turns: Record<string, Turn>;
  angles: BodyAngles;
  head: Attitude;
  chest: Attitude;
  pelvis: Attitude;
  arms: Record<Side, ArmWays>;
  /** how far each foot's heel is up, its toes down (deg) */
  heels: number[];
  /** how far each foot is through its swing (%, 0 while down), and how far ahead of its hip it is to land (cm) */
  swings: { through: number; lands: number }[];
  /** where the leg IK has each foot stand and the way it points there, and whether the leg falls short of it */
  spots: { x: number; z: number; yaw: number; over: boolean; dragged: boolean }[];
  /** how far his run leans him to a side, the Warrior's, whose blows lean him besides (deg) */
  byRun?: number;
  /** the staff he holds: how far it leans ahead of him, and out to his right (deg) */
  staff?: { ahead: number; out: number };
  /** the bow he holds: how far its top tip is below his head's joint, and its lower tip off the floor (m) */
  bow?: { below: number; clear: number };
  /** where his hips and his head are, and how he moves (m/s) */
  hips: Vec3;
  headAt: Vec3;
  velocity: Vec3;
  /** how high the head and the hips are over the ground (m) */
  headHigh: number;
  hipsHigh: number;
  /** how his coat lies over his legs, if he wears one */
  coat?: CoatOver;
  /** how the arm that carries his shield and the leg beside it lie behind it, if he carries one */
  shield?: ShieldOver;
  /** how deep what each hand holds, but a shield, is in his legs */
  blades: BladesOver;
  /** the blow he makes, and how far through it he is */
  blow: string;
  /** where his elbows and wrists are on his chest, and the way what he holds points */
  over: ArmsOver;
}

const _q = new Quat();

/** `joint`'s attitude in the world, for a hero facing `facing`. */
function attitudeOf(joint: Node, facing: number): Attitude {
  joint.getWorldQuaternion(_q);
  const ahead = new Vec3(0, 0, 1).applyQuaternion(_q);
  const left = new Vec3(1, 0, 0).applyQuaternion(_q);
  const turn = Math.atan2(ahead.x, ahead.z) - facing;
  return {
    yaw: Math.atan2(Math.sin(turn), Math.cos(turn)) * DEG,
    roll: Math.asin(Math.max(-1, Math.min(1, left.y))) * DEG,
    pitch: -Math.asin(Math.max(-1, Math.min(1, ahead.y))) * DEG,
  };
}

/** `way`'s angle forward of straight down (deg), for a body facing `facing`. */
function forwardOf(way: Vec3, facing: number): number {
  return Math.atan2(way.x * Math.sin(facing) + way.z * Math.cos(facing), -way.y) * DEG;
}

function armOf(joints: Joints, side: Side, facing: number): ArmWays {
  const at = (joint: Node) => joint.getWorldPosition(new Vec3());
  const [shoulder, elbow, hand] = [joints[`shoulder${side}`], joints[`elbow${side}`], joints[`hand${side}`]];
  const along = new Vec3(0, -1, 0).applyQuaternion(hand.getWorldQuaternion(_q));
  return {
    upper: forwardOf(at(elbow).sub(at(shoulder)), facing),
    fore: forwardOf(at(hand).sub(at(elbow)), facing),
    hand: forwardOf(along, facing),
  };
}

/** How the staff he holds leans, none in his hands. */
function staffOf(lab: Lab, facing: number): StrideFrame['staff'] {
  const staff = lab.model.stows?.().find((held) => held.kind === 'staff')?.node;
  if (!staff) return undefined;
  const up = new Vec3(0, 1, 0).applyQuaternion(staff.getWorldQuaternion(_q));
  const ahead = up.x * Math.sin(facing) + up.z * Math.cos(facing);
  const out = -up.x * Math.cos(facing) + up.z * Math.sin(facing);
  return { ahead: Math.atan2(ahead, up.y) * DEG, out: Math.atan2(out, up.y) * DEG };
}

/** Where the tips of the bow he holds are, none in his hands. */
function bowOf(lab: Lab): StrideFrame['bow'] {
  let bow: { group: Node; tipU: Vec3; tipL: Vec3 } | undefined;
  lab.model.root.traverse((node) => { bow ??= node.userData.bow; });
  if (!bow) return undefined;
  const { group, tipU, tipL } = bow;
  const high = (tip: Vec3) => group.localToWorld(tip.clone()).y;
  const head = lab.joints.head.getWorldPosition(new Vec3()).y;
  return { below: head - high(tipU), clear: high(tipL) - lab.player.pos.y };
}

/** What each hand holds but a shield, whose own measure reads it. */
function holdsOf(lab: Lab): { L?: Node; R?: Node } {
  const held = lab.model.stows?.().filter(({ node }) => node.name !== 'shield') ?? [];
  return { L: held.find(({ left }) => left)?.node, R: held.find(({ left }) => !left)?.node };
}

/** Everything read of him this frame. */
function frameOf(lab: Lab, legs: LegIK, shapes: ReturnType<typeof shapesOf>, boots: Vec3[][]): StrideFrame {
  const joints = lab.joints;
  const facing = lab.player.facing;
  lab.model.root.updateMatrixWorld(true);
  const turns: Record<string, Turn> = {};
  for (const name of [...LEGS, ...UPPER]) {
    const { x, y, z, w } = (joints[name] as Node).quaternion;
    turns[name] = [x, y, z, w];
  }
  const high = (joint: Node) => joint.getWorldPosition(new Vec3()).y - lab.player.pos.y;
  return {
    phase: (lab.player as unknown as { phase: number }).phase,
    facing,
    planted: legs.contacts.map((foot) => foot.state === 'plant'),
    soles: [joints.ankleL, joints.ankleR].map((ankle, side) => solePoints(ankle, shapes[side])),
    boots: [joints.ankleL, joints.ankleR].map((ankle, side) => placed(boots[side], ankle)),
    turns,
    // The grip turns the palm on the hand joint. Use the same wrist as the range and comfort checks.
    angles: measureBody(joints, { L: drawnHand(joints.handL), R: drawnHand(joints.handR) }),
    head: attitudeOf(joints.head, facing),
    chest: attitudeOf(joints.chest, facing),
    pelvis: attitudeOf(joints.hips, facing),
    arms: { L: armOf(joints, 'L', facing), R: armOf(joints, 'R', facing) },
    heels: [joints.ankleL, joints.ankleR].map((ankle) => attitudeOf(ankle, facing).pitch),
    swings: legs.contacts.map((foot) => ({
      through: foot.state === 'plant' ? 0 : foot.t * 100,
      lands: (foot.landOff + foot.landShift) * 100,
    })),
    spots: legs.contacts.map(({ P, yaw, over, dragged }) => ({ x: P.x, z: P.z, yaw, over, dragged })),
    byRun: lab.player.cls.id === 'warrior' ? legs.leansAside * DEG : undefined,
    staff: staffOf(lab, facing),
    bow: bowOf(lab),
    hips: joints.hips.getWorldPosition(new Vec3()),
    headAt: joints.head.getWorldPosition(new Vec3()),
    velocity: new Vec3(lab.player.vel.x, 0, lab.player.vel.z),
    headHigh: high(joints.head),
    hipsHigh: high(joints.hips),
    coat: coatOver(joints),
    shield: shieldOver(lab.model.root, joints, lab.model.hands?.L.vis),
    blades: bladesOver(lab, holdsOf(lab)),
    blow: blowNow(lab),
    over: armsOver(joints, holdsOf(lab)),
  };
}

/** What the player holds through `run`, a frame at a time: as he gets up to speed, or once he is (`changing`). */
function inputOf(lab: Lab, run: Run, changing = true): () => Frame {
  const keys = changing ? run.then ?? run.keys : run.keys;
  if (changing && run.weaves) return weaving(keys, run.weaves);
  if (run.aimsOff === undefined) return () => ({ keys });
  const way = WAY + run.aimsOff;
  const strafes = changing ? run.strafes : undefined;
  const taps = lab.player.cls.id === 'warrior' && !run.winds;
  let frame = 0;
  return () => {
    const { x, z } = lab.player.pos;
    const at = frame++;
    const held = strafes ? strafes.sides[Math.floor(at / strafes.every) % 2] : keys;
    const [m0, m2] = [!run.blocks && (!taps || at % TAP.every < TAP.held), run.blocks];
    const aim = new Vec3(x + Math.sin(way) * AIM_FAR, 0, z + Math.cos(way) * AIM_FAR);
    return { keys: held, m0, m2, aim };
  };
}

/** What the player holds as he runs in an S: the keys of each side in turn, or the mouse swung from side to side. */
function weaving(keys: string[], { by, every, sides }: NonNullable<Run['weaves']>): () => Frame {
  let frame = 0;
  const offAt = (at: number): number => by * Math.sin((2 * Math.PI * at) / every);
  return () => {
    const at = frame++;
    if (sides) return { keys: sides[Math.floor((2 * at) / every) % 2] };
    return { keys, look: [-(offAt(at + 1) - offAt(at)) / CAMERA.lookSpeed, 0] };
  };
}

/** Where a run in an S takes him from where he sets off, at `speed` m/s: straight on for `straight` frames, then from
 *  side to side for `frames` more. */
function pathOf({ by, every, sides }: NonNullable<Run['weaves']>, speed: number, straight: number, frames: number) {
  const path: [number, number][] = [[0, 0]];
  for (let at = -straight; at < frames; at++) {
    const swing = Math.sin((2 * Math.PI * at) / every);
    const way = WAY + (at < 0 ? 0 : by * (sides ? Math.sign(swing) : swing));
    const [x, z] = path[path.length - 1];
    path.push([x + Math.sin(way) * speed / 60, z + Math.cos(way) * speed / 60]);
  }
  return path;
}

/** Whether he ran straight on where he was to go from side to side, `by` rad either way: held up, or his input lost.
 *  (Half of `by` in all: with his real weight the Warrior turns 26 degrees of 90 swerving.) */
function neverWeaved(what: string, frames: StrideFrame[], by: number): string[] {
  const ways = frames.map(({ facing }) => Math.atan2(Math.sin(facing - WAY), Math.cos(facing - WAY)));
  const swung = Math.max(...ways) - Math.min(...ways);
  return swung > by / 2 ? [] : [`${what}: he never went from side to side, turning ${one(swung * DEG)} deg in all`];
}

/** The hero set up for `run`, at full speed along the lane. */
async function upToSpeed(
  lab: Lab, run: Run, gear: HeldStyle | null, options: StrideOptions, later = 0,
): Promise<LegIK> {
  const fixture = {
    at: START, yaw: 0, view: run.view, nocked: run.aimsOff !== undefined && Boolean(lab.player.cls.quiver),
    gear: gear ?? undefined,
    wear: options.wear,
    offhand: gear === 'shield' ? options.offhand ?? 'Shield' : undefined,
    weapon: options.weapon, tune: options.tune,
  };
  const path = run.weaves && pathOf(run.weaves, lab.player.stats.moveSpeed, SETTLE + later, CHANGING);
  await setUpClear(lab, fixture, WAY, (SETTLE + later + MEASURED) / 60, path);
  const legs = lab.model.root.userData.legs as LegIK | undefined;
  if (!legs) throw new Error(`lab: stride: the ${lab.player.cls.id} has no leg IK`);
  if (options.partner) legs.intend = () => {};
  if (!run.rest) await lab.step(SETTLE + later, inputOf(lab, run, false));
  return legs;
}

// --- what the frames say -----------------------------------------------------------------------------------------

const one = (value: number): string => value.toFixed(1);
/** The least and the most of `values`. */
const range = (values: number[]): string => `${one(Math.min(...values))}..${one(Math.max(...values))}`;

/** How high the middle of a foot's sole gets over the ground in `frames` (m). */
function highest(frames: StrideFrame[], side: number): number {
  return Math.max(...frames.map(({ soles, hips, hipsHigh }) => middleOf(soles[side]).y - (hips.y - hipsHigh)));
}

/** How far each foot slid each time it was down (m), and the worst of them. */
function slidesOf(frames: StrideFrame[]): number[] {
  const slides: number[] = [];
  for (const side of [0, 1]) {
    let slid: number | null = null;
    for (let i = 1; i < frames.length; i++) {
      const down = frames[i].planted[side];
      if (down && frames[i - 1].planted[side]) {
        slid = (slid ?? 0) + slipOf(frames[i].boots[side], frames[i - 1].boots[side]);
      }
      if (!down && slid !== null) {
        slides.push(slid);
        slid = null;
      }
    }
    // (one still down as the reading ends slid as much: 31 cm of it were left out)
    if (slid !== null) slides.push(slid);
  }
  return slides;
}

/** Each joint of `names`' turns, frame by frame. */
const turnsOf = (frames: StrideFrame[], names: readonly string[]): Turns =>
  Object.fromEntries(names.map((name) => [name, frames.map((frame) => frame.turns[name])]));

const worstOf = (worst: Worst | undefined): string =>
  (worst ? `${worst.joint} ${one(worst.by)} deg at frame ${worst.frame}` : 'none');

/** The worst of each joint in `found` past `most` deg. */
function past(found: Worst[], most: number): string {
  const seen = new Set<string>();
  const each = found.filter((worst) => worst.by > most && !seen.has(worst.joint) && seen.add(worst.joint));
  return each.map(worstOf).join(', ');
}

/** Whether `joint` is one of the legs'. */
const isLeg = (joint: string): boolean => (LEGS as readonly string[]).includes(joint);

/** The most a joint turned in a frame (deg). */
const fastestTurn = (turns: readonly Turn[]): number => Math.max(...movesOf(turns).map((moved) => moved ?? 0));

/** The middle of a sole's points. */
const middleOf = (sole: Vec3[]): Vec3 => sole[Math.floor(sole.length / 2)];

/** The feet's slides and the joints' snaps through `frames`, and which are faults. */
function judgeFeetAndJoints(
  what: string, frames: StrideFrame[], turns: Turns,
): { lines: string[]; faults: string[] } {
  const faults: string[] = [];
  const slides = slidesOf(frames);
  const slid = Math.max(0, ...slides);
  const lines = [`  feet: ${slides.length} times down, slid ${one(slid * 100)} cm at most while down`];
  if (slid > SLIDE_MOST) {
    faults.push(`${what}: a planted foot slid ${one(slid * 100)} cm (${SLIDE_MOST * 100} at most)`);
  }
  const steps = SIDES.map((_, side) => ({
    shortest: shortestUp(frames.map((frame) => frame.planted[side])),
    fastest: fastestIn(frames.map((frame) => middleOf(frame.soles[side]))),
  }));
  for (const [side, { shortest, fastest }] of steps.entries()) {
    const foot = `the ${side ? 'right' : 'left'} foot`;
    lines.push(`  ${foot}: up ${shortest ? `${shortest.frames} frames at least (from ${shortest.at})` : 'never'}, `
      + `${one(fastest.by * 100)} cm a frame at most (at ${fastest.at}), ${one(highest(frames, side) * 100)} cm high`);
    if (shortest && shortest.frames < UP_LEAST) {
      faults.push(`${what}: ${foot} was up ${shortest.frames} frames alone at ${shortest.at} (${UP_LEAST} at least)`);
    }
    if (fastest.by > FOOT_MOST) {
      faults.push(`${what}: ${foot} leapt ${one(fastest.by * 100)} cm in a frame at ${fastest.at} `
        + `(${FOOT_MOST * 100} at most)`);
    }
  }
  const off = longestOff(frames.map((frame) => frame.planted));
  lines.push(`  in the air: ${off.frames} frames at most (from ${off.at})`);
  if (off.frames > OFF_MOST) {
    faults.push(`${what}: he hung off both feet for ${off.frames} frames from ${off.at} (${OFF_MOST} at most)`);
  }
  const snaps = snapsIn(turns, SNAP_LEAST);
  const [legJerk] = jerksIn(turnsOf(frames, LEGS));
  lines.push(`  joints: ${snaps.length} snapped (${past(snaps, 0) || 'none'}); ` +
    `the legs' turning changed at most in a frame: ${worstOf(legJerk)}`);
  const wrong = snaps.filter(({ joint, by }) => !isLeg(joint) || by > LEG_SNAP_MOST);
  if (wrong.length) {
    faults.push(`${what}: ${wrong.length} joints snapped: ${past(wrong, 0)} (a leg's over ${LEG_SNAP_MOST})`);
  }
  const coat = judgeCoat(what, frames);
  lines.push(...coat.lines);
  faults.push(...coat.faults);
  for (const { lines: said, faults: wrong } of [
    judgeShield(what, frames), judgeBlades(what, frames), judgeArms(what, frames),
  ]) {
    lines.push(...said);
    faults.push(...wrong);
  }
  return { lines, faults };
}

/** How his coat lay over his legs through `frames`, and whether a leg came through it. */
function judgeCoat(what: string, frames: StrideFrame[]): { lines: string[]; faults: string[] } {
  if (!frames[0].coat) return { lines: [], faults: [] };
  const most = (part: keyof CoatOver) => {
    const all = frames.map(({ coat }) => coat?.[part] ?? 0);
    const by = Math.max(...all);
    return { by, frame: all.indexOf(by), past: (limit: number) => all.filter((each) => each > limit).length };
  };
  const [into, bare] = [most('into'), most('bare')];
  const lines = [`  his coat: a leg ${one(into.by * 100)} cm through it at most (at ${into.frame}, over `
    + `${COAT_INTO_MOST * 100} cm in ${into.past(COAT_INTO_MOST)} frames), `
    + `a thigh bare ${one(bare.by * 100)} cm up from `
    + `the knee at most (at ${bare.frame}, bare in ${bare.past(0)} frames)`];
  const faults: string[] = [];
  if (into.by > COAT_INTO_MOST) {
    faults.push(`${what}: a leg came ${one(into.by * 100)} cm through his coat at ${into.frame} `
      + `(${COAT_INTO_MOST * 100} at most)`);
  }
  if (bare.by > COAT_BARE_MOST) {
    faults.push(`${what}: a thigh showed ${one(bare.by * 100)} cm out of his coat at ${bare.frame} `
      + `(${COAT_BARE_MOST * 100} at most)`);
  }
  return { lines, faults };
}

/** How his feet stood to push him as he changed the way he goes; and, setting off from standing (`fromRest`), whether
 *  one came down on the wrong side. */
function judgePushes(
  what: string, frames: StrideFrame[], fromRest: boolean,
): { lines: string[]; faults: string[] } {
  const upToSpeedAt = frames.findIndex(({ velocity }) => Math.hypot(velocity.x, velocity.z) > SETS_OFF_TILL);
  const setsOff = fromRest && upToSpeedAt > 0 ? frames.slice(0, upToSpeedAt) : frames;
  const pushes = pushesOf(setsOff.map(({ hips, velocity, planted, soles }) => ({
    hips,
    velocity,
    feet: planted.map((down, side) => (down ? middleOf(soles[side]) : null)),
  })), PUSHED_LEAST, PUSH_SLACK, { begun: fromRest });
  const landed = pushes.landed === -Infinity
    ? NONE_DOWN
    : `one came down ${one(pushes.landed * 100)} cm to the wrong side at most (at ${pushes.at})`;
  const lines = [`  pushed hard in ${pushes.frames} frames, his feet on the wrong side to push him so in `
    + `${pushes.wrong} of them; ${landed}`];
  // (a turn's is said alone: he still faces the way he came as he is pushed back, and no hip reaches a foot that far
  // behind it)
  const faults = fromRest && pushes.landed > PUSH_LANDS_MOST
    ? [`${what}: a foot came down ${one(pushes.landed * 100)} cm ${WRONG_SIDE}, at ${pushes.at} `
      + `(${PUSH_LANDS_MOST * 100} at most)`]
    : [];
  return { lines, faults };
}

/** The lines on a start's, a stop's or a turn's frames, and what in them is a fault. */
function judgeChange(
  what: string, frames: StrideFrame[], fromRest: boolean,
): { lines: string[]; faults: string[] } {
  const upper = turnsOf(frames, UPPER);
  const { lines, faults } = judgeFeetAndJoints(what, frames, { ...turnsOf(frames, LEGS), ...upper });
  const jerks = jerksIn(upper);
  lines.push(`  the arms', the trunk's and the head's turning changed at most in a frame: ${worstOf(jerks[0])}`);
  if (jerks[0].by > JERK_MOST) {
    faults.push(`${what}: a joint's turning changed at once: ${past(jerks, JERK_MOST)} (${JERK_MOST} at most)`);
  }
  const outside = breachesIn(frames);
  lines.push(`  past a body's range: ${outside.join(', ') || 'nothing'}`);
  if (outside.length) faults.push(`${what}: past a body's range: ${outside.join(', ')}`);
  const pushed = judgePushes(what, frames, fromRest);
  lines.push(...pushed.lines);
  faults.push(...pushed.faults);
  return { lines, faults };
}

/** The lines on a run's frames, and what in them is a fault. Fighting, his arms and his trunk are his blows': the feet
 *  and the legs alone are judged. */
function judge(what: string, frames: StrideFrame[], fighting = false): { lines: string[]; faults: string[] } {
  const lines: string[] = [];
  const faults: string[] = [];
  // (going back, the cycle runs back: its strides are read the way they go)
  const way = Math.sign(frames[frames.length - 1].phase - frames[0].phase) || 1;
  const phases = frames.map((frame) => frame.phase * way);
  const count = wholeStrides(phases);
  if (!count) return { lines: [`${what}: no whole stride in the frames`], faults: [`${what}: no whole stride`] };
  const whole = frames.slice(0, count);
  const at = phases.slice(0, count);
  const fault = (text: string): void => void faults.push(`${what}: ${text}`);

  const legs = turnsOf(frames, LEGS);
  const upper = turnsOf(frames, UPPER);
  const all = fighting ? legs : { ...legs, ...upper };
  const bearing = judgeFeetAndJoints(what, frames, all);
  lines.push(...bearing.lines);
  faults.push(...bearing.faults);
  if (fighting) return { lines, faults };
  const jerks = jerksIn(upper);
  lines.push(`  the arms', the trunk's and the head's turning changed at most in a frame: ${worstOf(jerks[0])}`);
  if (jerks[0].by > JERK_MOST) {
    fault(`a joint's turning changed at once: ${past(jerks, JERK_MOST)} (${JERK_MOST} at most)`);
  }

  const seams = seamsIn(all, phases);
  lines.push(`  loop: a stride on, the furthest from where it was: ${worstOf(seams[0])}`);
  const missed = seams.filter(({ joint, by }) => by > SEAM_MOST + (isLeg(joint) ? fastestTurn(all[joint]) : 0));
  if (missed.length) {
    fault(`the loop's end misses its start: ${past(missed, 0)} (${SEAM_MOST} at most)`);
  }

  const swept = (part: 'head' | 'chest' | 'pelvis', way: keyof Attitude) =>
    spanOf(whole.map((frame) => frame[part][way]));
  const part = (name: 'head' | 'chest' | 'pelvis'): string =>
    `${name} ${one(swept(name, 'yaw'))} turning, ${one(swept(name, 'roll'))} tilting, ` +
    `${one(swept(name, 'pitch'))} nodding`;
  lines.push(`  in the world, degrees in all: ${part('head')}; ${part('chest')}; ${part('pelvis')}`);
  const twist = whole.map((frame) => frame.chest.yaw - frame.pelvis.yaw);
  const headBob = spanOf(whole.map((frame) => frame.headHigh));
  const hipsBob = spanOf(whole.map((frame) => frame.hipsHigh));
  lines.push(`  the chest on the pelvis ${one(spanOf(twist))} deg in all; the head rises and falls ` +
    `${one(headBob * 100)} cm, the hips ${one(hipsBob * 100)}`);
  for (const way of ['yaw', 'roll', 'pitch'] as const) {
    if (swept('head', way) > HEAD_MOST[way]) {
      fault(`the head isn't held steady: its ${way} goes ${one(swept('head', way))} deg (${HEAD_MOST[way]} at most)`);
    }
  }

  for (const side of SIDES) lines.push(armLine(whole, at, side));
  const bows = whole.flatMap((frame) => frame.bow ?? []);
  if (bows.length && !fighting) {
    const [below, clear] = [bows.map((bow) => bow.below * 100), bows.map((bow) => bow.clear * 100)];
    const highest = Math.min(...below);
    lines.push(`  the bow's top tip ${range(below)} cm below his head's joint, its lower one ${range(clear)} off the `
      + 'floor');
    if (highest < BOW_LOWEST) {
      fault(`the bow's top tip comes up to ${one(highest)} cm below his head's joint (${BOW_LOWEST} at least)`);
    }
  }
  const staffs = whole.flatMap((frame) => frame.staff ?? []);
  if (staffs.length) {
    const [ahead, out] = [staffs.map((staff) => staff.ahead), staffs.map((staff) => staff.out)];
    lines.push(`  the staff leans ${range(ahead)} deg ahead of him, ${range(out)} out to his right`);
    const rocks = Math.max(spanOf(ahead), spanOf(out));
    if (rocks > STAFF_MOST) fault(`the staff rocks ${one(rocks)} deg in all (${STAFF_MOST} at most)`);
  }
  const beyond = breachesIn(whole);
  lines.push(`  past a body's range: ${beyond.length ? beyond.join('; ') : 'nothing'}`);
  faults.push(...beyond.map((text) => `${what}: past a body's range: ${text}`));
  return { lines, faults };
}

/** An arm's line: how far each part goes, and how late each follows the one above it. */
function armLine(frames: StrideFrame[], phases: number[], side: Side): string {
  const angle = (name: string): number[] => frames.map((frame) => frame.angles[`${name}`]);
  const ways = (part: keyof ArmWays) => frames.map((frame) => frame.arms[side][part]);
  const [upper, fore, hand] = (['upper', 'fore', 'hand'] as const).map((part) => swingOf(ways(part), phases));
  const lag = (before: typeof upper, after: typeof upper): string =>
    (Math.min(before.reach, after.reach) < 1 ? 'still' : `${lagOf(before, after).toFixed(0)}`);
  return `  ${side === 'L' ? 'left' : 'right'} arm: upper ${range(ways('upper'))}, ` +
    `elbow ${range(angle(`elbow${side}.flexion`))}, ` +
    `wrist bent ${range(angle(`wrist${side}.flexion`))}, to the thumb ${range(angle(`wrist${side}.radial`))}; ` +
    `the forearm ${lag(upper, fore)} deg of the stride after the upper arm, the hand ${lag(fore, hand)} after it`;
}

/** How far each foot is ahead of his hips along the way he first ran (cm), how fast he goes along it (dm/s), and how
 *  far round from it he faces (deg). */
function alongWay({ soles, hips, velocity, facing }: StrideFrame): number[] {
  const along = (at: Vec3): number => at.x * Math.sin(WAY) + at.z * Math.cos(WAY);
  const turn = facing - WAY;
  return [
    ...soles.map((sole) => (along(middleOf(sole)) - along(hips)) * 100),
    along(velocity) * 10,
    Math.atan2(Math.sin(turn), Math.cos(turn)) * DEG,
  ];
}

/** When a foot ahead of him first holds him up as he stops, attacking to a side: his left or his right by the way
 *  he goes, the other crossing under him. */
function braceLine(run: Run, frames: StrideFrame[]): string[] {
  if (!run.aimsOff || run.then?.length !== 0) return [];
  const side = run.aimsOff < 0 ? 0 : 1;
  const down = frames.map((frame) => frame.planted[side]);
  const at = bracedAt(down, frames.map((frame) => alongWay(frame)[side]), BRACES_LEAST);
  const when = at === null ? 'never' : `${at} frames after he lets go`;
  const foot = `his ${side ? 'right' : 'left'} foot, on the side he goes to`;
  return [`  ${foot}, down ${BRACES_LEAST} cm ahead of him: ${when}`];
}

/** Each foot's slip since the frame `before` (mm), and past a millimetre why (`causeOf`'s first letter: turned on its
 *  ball, skidded on with him, the leg short of it, or other). */
function slipsOf(frame: StrideFrame, before: StrideFrame | undefined): string {
  return frame.planted.map((down, side) => {
    if (!down || !before?.planted[side]) return '   0 ';
    const slip = slipOf(frame.boots[side], before.boots[side]);
    const [now, was] = [frame.spots[side], before.spots[side]];
    const moved = Math.hypot(now.x - was.x, now.z - was.z);
    const why = slip > 0.001 ? causeOf(slip, moved, Math.abs(now.yaw - was.yaw), now)[0] : ' ';
    return (slip * 1000).toFixed(0).padStart(4) + why;
  }).join('');
}

/** How far each foot is out to its own side of his hips, across the way he goes now (cm: less than nothing, across onto
 *  the other's), how far his chest and his hips tilt (deg, his left side up), and how far his trunk leans to his
 *  left. */
function acrossWay({ soles, hips, headAt, facing, velocity, chest, pelvis }: StrideFrame): number[] {
  const speed = velocity.length() || 1;
  const left = (at: Vec3): number => (at.x * velocity.z - at.z * velocity.x) / speed;
  const out = soles.map((sole, side) => (left(middleOf(sole)) - left(hips)) * (side ? -100 : 100));
  return [...out, chest.roll, pelvis.roll, leanOf({ hips, head: headAt, facing }).left];
}

/** Every frame's legs and arms, a line each. */
function listed(frames: StrideFrame[]): string[] {
  const numbers = (values: number[]): string => values.map((value) => value.toFixed(0).padStart(4)).join('');
  const head = '  frame  phase  down |  thigh  L   R | knee  L   R | ankle  L   R | upper L   R | elbow L   R | '
    + 'wrist L   R | chest, head yaw | heels L   R | pelvis tips, hips (cm) | swing L   R | lands L   R | '
    + 'slips (mm) L   R | feet ahead (cm) L   R, dm/s, facing | feet aside (cm) L   R, chest, hips tilt, '
    + 'trunk leans | elbow, wrist, what it holds, on his chest (cm: left, up, ahead) L, R | '
    + 'what he holds in his legs (cm) L, R, his blow';
  return [head, ...frames.map((frame, i) => {
    const both = (name: string) => numbers(SIDES.map((side) => frame.angles[name.replace('*', side)]));
    const turn = (frame.phase / (2 * Math.PI)) % 1;
    const feet = frame.planted.map((down) => (down ? '#' : '.')).join('');
    return `  ${String(i).padStart(4)}  ${turn.toFixed(3)}  ${feet}  | ` +
      [both('hip*.flexion'), both('knee*.flexion'), both('ankle*.dorsiflexion'),
        numbers(SIDES.map((side) => frame.arms[side].upper)), both('elbow*.flexion'), both('wrist*.flexion'),
        numbers([frame.chest.yaw, frame.head.yaw]), numbers(frame.heels),
        numbers([frame.pelvis.pitch, frame.hipsHigh * 100]), numbers(frame.swings.map((swing) => swing.through)),
        numbers(frame.swings.map((swing) => swing.lands)), slipsOf(frame, frames[i - 1]), numbers(alongWay(frame)),
        numbers(acrossWay(frame)), armsListed(frame), bladesListed(frame)].join(' | ');
  })];
}

/** Every angle past a body's range in the frames, its worst, once each. */
function breachesIn(frames: StrideFrame[]): string[] {
  const worst = new Map<string, number>();
  for (const frame of frames) {
    for (const breach of breaches(frame.angles, 1)) {
      worst.set(breach.name, Math.max(worst.get(breach.name) ?? 0, breach.by));
    }
  }
  return [...worst].sort((a, b) => b[1] - a[1]).map(([name, by]) => `${name} by ${one(by)}`);
}

// --- the canary --------------------------------------------------------------------------------------------------

interface Plant { name: string; says: string; of: string; plant(frames: StrideFrame[]): void }

const SLIDING: Plant = {
  name: 'a planted foot slid a centimetre a frame',
  says: 'a planted foot slid',
  of: '',
  plant: (frames) => frames.forEach((frame, i) => frame.boots[0].forEach((point) => void (point.x += i * 0.01))),
};

/** A fault of each kind planted in a copy of a run's frames, and what its report must say of it. */
const PLANTS: Plant[] = [
  SLIDING,
  {
    name: 'the right foot down again a frame after it left',
    says: 'was up 1 frames',
    of: 'the right foot',
    plant: (frames) => {
      for (const i of [80, 81, 82]) frames[i].planted[1] = i !== 81;
    },
  },
  {
    name: 'both feet up for a third of a second',
    says: 'he hung off both feet',
    of: '',
    plant: (frames) => {
      for (const { planted } of frames.slice(80, 100)) planted[0] = planted[1] = false;
    },
  },
  {
    name: 'the left foot half a metre on in a frame',
    says: 'leapt',
    of: 'the left foot',
    plant: (frames) => frames.slice(80).forEach((frame) => frame.soles[0].forEach((point) => void (point.x += 0.5))),
  },
  {
    name: 'the right wrist out of place for a frame',
    says: 'joints snapped',
    of: 'handR',
    plant: (frames) => void (frames[80].turns.handR = turned(frames[80].turns.handR, 20)),
  },
  {
    name: 'the left knee 30 deg out of place for a frame',
    says: 'joints snapped',
    of: 'kneeL',
    plant: (frames) => void (frames[80].turns.kneeL = turned(frames[80].turns.kneeL, 30)),
  },
  {
    name: 'the left elbow stopped at once',
    says: 'turning changed at once',
    of: 'elbowL',
    plant: (frames) => {
      const fastest = steepest(frames, 'elbowL');
      for (let i = fastest; i < frames.length; i++) frames[i].turns.elbowL = turned(frames[fastest].turns.elbowL, 5);
    },
  },
  {
    name: 'the spine turned 6 deg further each stride',
    says: 'the loop\'s end misses its start',
    of: 'spine',
    plant: (frames) => frames.forEach((frame) => {
      frame.turns.spine = turned(frame.turns.spine, 6 * (frame.phase - frames[0].phase) / (2 * Math.PI));
    }),
  },
  {
    name: 'the head turned 5 deg either way with the stride',
    says: 'the head isn\'t held steady: its yaw',
    of: '',
    plant: (frames) => frames.forEach((frame) => void (frame.head.yaw += 5 * Math.sin(frame.phase))),
  },
];

/** `turn` and `deg` more about its own x. */
function turned(turn: Turn, deg: number): Turn {
  const more = new Quat().setFromAxisAngle(new Vec3(1, 0, 0), deg / DEG);
  const { x, y, z, w } = new Quat(...turn).multiply(more);
  return [x, y, z, w];
}

/** The frame in the middle of the run `joint` turned the furthest into. */
function steepest(frames: StrideFrame[], joint: string): number {
  let best = 40;
  let most = 0;
  for (let i = 40; i < 100; i++) {
    const moved = new Quat(...frames[i - 1].turns[joint]).angleTo(new Quat(...frames[i].turns[joint]));
    if (moved > most) [best, most] = [i, moved];
  }
  return best;
}

/** Each fault planted in its own copy of `frames`: the lines, and those the measure missed. */
function plantFaults(what: string, frames: StrideFrame[], stopping = false): { lines: string[]; missed: string[] } {
  const lines: string[] = [];
  const missed: string[] = [];
  // A stop has no complete cycle. Judge its contacts through to idle just like the real take.
  const check = (sample: StrideFrame[]) => stopping ? judgeChange(what, sample, false) : judge(what, sample);
  const clean = check(frames).faults;
  for (const { name, says, of, plant } of stopping ? [SLIDING] : PLANTS) {
    const copy = frames.map((frame) => ({
      ...frame,
      planted: [...frame.planted],
      soles: frame.soles.map((points) => points.map((point) => point.clone())),
      boots: frame.boots.map((points) => points.map((point) => point.clone())),
      turns: { ...frame.turns },
      head: { ...frame.head },
    }));
    plant(copy);
    const found = check(copy).faults
      .filter((text) => text.includes(says) && text.includes(of) && !clean.includes(text));
    lines.push(`  canary, ${name}: ${found.length ? 'caught' : 'MISSED'}`);
    if (!found.length) missed.push(`${what}: the canary went unseen: ${name}`);
  }
  return { lines, missed };
}

/** The frames of a set-off with every foot down half a metre further on along the way he goes. */
function reachingAhead(frames: StrideFrame[]): StrideFrame[] {
  const way = frames[frames.length - 1].velocity.clone().normalize().multiplyScalar(0.5);
  return frames.map((frame) => ({
    ...frame,
    soles: frame.soles.map((points) => points.map((point) => point.clone().add(way))),
  }));
}

// --- the film ----------------------------------------------------------------------------------------------------

/** a frame in this many is filmed: 30 a second */
const EVERY = 2;
/** what each run is filmed from: close up from his side, his front and his back, and as the player sees him */
const FILMED: Record<string, ViewName[]> = {
  straight: ['left', 'front', 'back', 'top'],
  ahead: ['third'],
  eyes: ['eyes'],
  shootAhead: ['left', 'third'],
  shootAside: ['front', 'third'],
  shootBack: ['left', 'third'],
  strafe: ['front', 'third'],
};
/** a close-up is held on the middle of him, at this share of his height, so his rise and fall is seen */
const MIDDLE = 0.56;
/** how far off the camera that keeps its way stands (m): from a close-up's distance, his head left the frame as
 *  he leant into a turn */
const STILL_DISTANCE = 6.2;
/** how tall a clip's frame is */
const TALL = 540;

/** The films asked of a run: one from each start, and each again with the values it is to be seen beside. */
async function filmRun(lab: Lab, run: Run, gear: HeldStyle | null, options: StrideOptions): Promise<Pictured[]> {
  const starts = run.then && !run.rest ? options.later ?? [0] : [0];
  const films: Pictured[] = [];
  for (const later of starts) {
    const name = `${run.name}${gear ?? ''}${later ? `From${later}` : ''}${options.suffix ?? ''}`;
    films.push(...await filmFrom(lab, run, gear, options, later, name));
    if (!options.beside) continue;
    // (put back after it: left set, every film from the next start on was of the values it was to be seen beside)
    const asWas = tunesNow(Object.keys(options.beside));
    films.push(...await filmFrom(lab, run, gear, { ...options, tune: options.beside }, later, `${name}Beside`));
    setTunes(asWas);
  }
  return films;
}

async function filmFrom(
  lab: Lab, run: Run, gear: HeldStyle | null, options: StrideOptions, later: number, called: string,
): Promise<Pictured[]> {
  const views = options.views ?? FILMED[run.name] ?? ['third'];
  await upToSpeed(lab, run, gear, options, later);
  const kept: Pictured[] = [];
  const held = options.still ? { facing: lab.player.facing, distance: STILL_DISTANCE } : {};
  let taken: Promise<Pictured>[] = [];
  const picture = (frame: number): void => {
    if (frame % EVERY) return;
    const { x, y, z } = lab.player.pos;
    const at = new Vec3(x, y + lab.model.height * MIDDLE, z);
    for (const view of views) {
      const name = `${called}_${view}-${frame}`;
      taken.push(asFrame(lab.picture(name, [view], [], { at, ...held }), TALL));
    }
  };
  const input = inputOf(lab, run);
  // (made small a few at a time: held whole, a run's pictures are more than the browser holds)
  for (let from = 0; from < (run.weaves ? CHANGING : MEASURED); from += 20) {
    await lab.step(20, input, (frame) => picture(from + frame));
    kept.push(...await Promise.all(taken));
    taken = [];
  }
  return views.flatMap((view) => kept.filter((each) => each.label.includes(`_${view}-`)));
}

// --- the command -------------------------------------------------------------------------------------------------

/** `lab stride`'s work on the page. */
export async function stride(lab: Lab, options: StrideOptions = {}): Promise<StrideReport> {
  const report: StrideReport = { lines: [], moments: [], problems: [] };
  const names = options.runs?.length ? options.runs : options.film ? Object.keys(FILMED) : RUNS.map((run) => run.name);
  const gears: (HeldStyle | null)[] = options.gear?.length ? options.gear : stylesOf(lab);
  if (options.film) {
    // (the interface left out: his feet are under the skill bar)
    showPanels(false);
    showOverlays(false);
  }
  for (const gear of gears.length ? gears : [null]) {
    const asked = RUNS.filter((each) => names.includes(each.name) && (options.film || !each.filmed));
    for (const run of asked.filter((each) => !each.blocks || gear === 'shield')) {
      const what = `the ${lab.player.cls.id}${gear ? ` holding ${gear}` : ''}, ${run.what}`;
      if (options.film) report.moments.push(...await filmRun(lab, run, gear, options));
      else {
        const points = run.then && !run.rest ? options.points ?? 1 : 1;
        for (let point = 0; point < points; point++) {
          const later = Math.round(point * STRIDE_FRAMES / points);
          const from = later ? ` (${later} frames on in his stride)` : '';
          await measureRun(lab, run, gear, what + from, options, report, later);
        }
      }
    }
  }
  if (options.film) {
    showPanels(true);
    showOverlays(true);
  }
  return report;
}

/** How far his trunk leans through `frames`, judged where he attacks, and how it sways where he runs from side to side;
 *  and their canaries, asked for. */
function leanIn(
  what: string, frames: StrideFrame[], run: Run, options: StrideOptions,
): { lines: string[]; problems: string[] } {
  const fighting = run.aimsOff !== undefined;
  const leaning = frames.map(({ hips, headAt, facing, byRun }) => ({ hips, head: headAt, facing, byRun }));
  const { lines, faults } = judgeLean(what, leaning, fighting);
  const planted: [string, string[]][] = [];
  if (fighting) planted.push(['his head a hand\'s length to a side', judgeLean(what, leantOver(leaning), true).faults]);
  if (run.weaves) {
    const sways = judgeSways(what, leaning);
    lines.push(...sways.lines);
    faults.push(...sways.faults);
    planted.push(['his head swung from side to side', judgeSways(what, swayedOver(leaning)).faults]);
  }
  if (!options.canary || !planted.length) return { lines, problems: faults };
  lines.push(...planted.map(([plant, found]) => `  canary, ${plant}: ${found.length ? 'caught' : 'MISSED'}`));
  const missed = planted.filter(([, found]) => !found.length);
  return { lines, problems: missed.map(([plant]) => `${what}: the canary went unseen: ${plant}`) };
}

async function measureRun(
  lab: Lab, run: Run, gear: HeldStyle | null, what: string, options: StrideOptions, report: StrideReport, later = 0,
): Promise<void> {
  const legs = await upToSpeed(lab, run, gear, options, later);
  const planted = options.canary && !later
    ? [coatCanary(lab.joints), shieldCanary(lab.model.root, lab.joints), bladesCanary(lab, holdsOf(lab))]
    : [];
  for (const plant of planted) {
    if (plant) report.lines.push(`  canary, ${plant}`);
    if (plant?.startsWith('missed')) report.problems.push(`${what}: the canary went unseen: ${plant}`);
  }
  const ankles = [lab.joints.ankleL, lab.joints.ankleR];
  const shapes = shapesOf(lab, legs, ankles), boots = ankles.map((ankle) => bootOf(ankle, lab.model.root));
  if (run.then) {
    const read = () => frameOf(lab, legs, shapes, boots);
    const frames = await lab.step(CHANGING, inputOf(lab, run), read) as StrideFrame[];
    const fromRest = Boolean(run.rest);
    const { lines, faults } = judgeChange(what, frames, fromRest);
    const leant = leanIn(what, frames, run, options);
    report.lines.push(`${what}:`, ...lines, ...braceLine(run, frames), ...leant.lines);
    report.problems.push(...leant.problems);
    if (options.frames) report.lines.push(...listed(frames));
    if (run.weaves) faults.push(...neverWeaved(what, frames, run.weaves.by));
    if (options.canary && run.name === 'stop') {
      const canary = plantFaults(what, frames, true);
      report.lines.push(...canary.lines);
      report.problems.push(...canary.missed);
    }
    if (options.canary && fromRest) {
      const planted = judgeChange(what, reachingAhead(frames), fromRest).faults;
      // (attacking he is at his jog's speed before the Warrior's first step is down: there is none to plant it on)
      const steps = !lines.some((line) => line.endsWith(NONE_DOWN));
      const missed = steps && !planted.some((fault) => fault.includes(WRONG_SIDE));
      const seen = steps ? 'caught' : 'no step pushed him, none to plant it on';
      report.lines.push(`  canary, his first step reaching ahead of him: ${missed ? 'MISSED' : seen}`);
      if (missed) report.problems.push(`${what}: the canary went unseen: his first step reaching ahead of him`);
    } else report.problems.push(...faults);
    return;
  }
  const from = lab.player.pos.clone();
  const frames = await lab.step(MEASURED, inputOf(lab, run), () => frameOf(lab, legs, shapes, boots)) as StrideFrame[];
  const speed = lab.player.pos.distanceTo(from) / (MEASURED / 60);
  const strides = Math.abs(frames[frames.length - 1].phase - frames[0].phase) / (2 * Math.PI);
  const cadence = 2 * strides / ((MEASURED - 1) / 60);
  report.lines.push(`${what}: ${speed.toFixed(2)} m/s, ${cadence.toFixed(2)} steps a second`);
  const fighting = run.aimsOff !== undefined;
  if (!fighting) report.problems.push(...straightProblems(what, frames.map((frame) => frame.facing), WAY));
  const least = (fighting ? HELD_UP_ATTACKING : HELD_UP) * lab.player.stats.moveSpeed;
  if (speed < least) report.problems.push(`${what}: held up, ${speed.toFixed(2)} m/s`);
  const { lines, faults } = judge(what, frames, fighting);
  const leant = leanIn(what, frames, run, options);
  report.lines.push(...lines, ...leant.lines);
  report.problems.push(...leant.problems);
  if (options.frames) report.lines.push(...listed(frames));
  if (options.canary && !fighting) {
    const canary = plantFaults(what, frames);
    const arms = armsCanary(frames);
    const seen = arms.length ? 'MISSED' : 'caught';
    report.lines.push(...canary.lines, `  canary, an elbow and what he holds out of place for a frame: ${seen}`);
    report.problems.push(...canary.missed, ...arms.map((plant) => `${what}: the canary went unseen: ${plant}`));
  } else report.problems.push(...faults);
}
