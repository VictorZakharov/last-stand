// The tavern's keeper, his mugs and his ale (tools/lab `tavern`; src/world/tavern.ts, src/game/mugs.ts,
// src/entities/models/keeper.ts, src/combat/skills/ale.ts, src/entities/models/flask.ts). Into the Ember & Oak by its
// door, the hero stood by the door while the keeper goes about his tasks (wiping the bar along its length, sweeping,
// stoking the fire, wiping a table), each pictured; then at the bar, where he must come to the tap. Talked to by E, the
// card within the window and a free beer its first reply; asked, he must take a clean mug off the back counter (empty
// as he takes it), fill it at the tap and slide it across, and the hero take it up and drink it for its 5 s, standing
// still through it whatever is pressed (W held), the mug in his hand in the flask's place, the rim's nearest point on
// his lower lip at each swallow, tipped no more than 70° and further at each, the mug gone from the bar once taken. At
// its end the hero sets the mug down on the bar, and the keeper must clear it, wash it, dry it and stand it back with
// the clean ones. Then every mug left dirty on the bar and another asked for: he must wash one first and serve it; and
// every mug out in heroes' hands: he serves none until one comes back.
// Every frame, the mugs must add up to their count,
// none may jump or go from sight but into a hero's hand, and his planted feet must not slide. Frames drawn during the
// check must request no engine pipelines. `--canary` includes letting the hero walk at full pace while drinking.
import { Maths, Node, Quat, Vec3 } from './sceneApi.ts';
import { groundHeight } from '../../../src/world/ground';
import { boxOf } from './lab';
import type { Frame, Lab, Pictured, Report, ViewName } from './lab';
import { G } from '../../../src/state';
import { enterRoom } from '../../../src/game/rooms';
import {
  ALE,
  ALE_BEATS,
  ALE_DRINK,
  BAR,
  BAR_STOOL_X,
  BAR_STOOLS,
  KEEPER_SPOT,
  MUG_COUNT,
  PLACES,
  TUB,
} from '../../../src/data/tavern';
import { SIT } from '../../../src/entities/sitting';
import { SIT_FREE } from '../../../src/entities/models/sit';
import { satWhole } from './sit';
import { villageObject } from '../../../src/game/village';
import { seatSpot } from '../../../src/world/seats';
import { MUG } from '../../../src/entities/models/flask';
import type { TavernKeeper } from '../../../src/world/tavernKeeper';
import type { WorkFilm } from './keeperWorkFilm';
import type { HandGoal } from '../../../src/entities/models/keeper';
import { toVillage } from './village';
import { stand, useByE, viewAs } from './houses';
import { slipOf } from './feet';
import { BodyClear, HandsSmooth, LimbsClear, MugsHeld } from './keeperWatch';
import { KEEPER_ARMS, KEEPER_GAIT } from '../../../src/entities/models/keeper';
import { KEEPER_WAYS } from '../../../src/world/tavernKeeper';
import { GaitWatch } from './keeperGait';
import { plannedWays } from './keeperWays';
import { choosingAle, lastOffer, pickAle, takeMug, waitingMug } from './takeAle';
import { boostRead } from './keeperBoost';
import { ClothAndBroom } from './keeperCloth';
import { takeWays } from './keeperTakeWays';
import { KEEPER_WIPES } from '../../../src/world/tavernKeeper';
import { drawsSaid, PoseTimes } from './keeperCost';
import { aleBoost, ALE_STACKS } from '../../../src/game/aleBoost';
import { seenBy, throughTheEyes } from './tavernEyes';
import { armsCamera } from '../../../src/core/renderer';
import { ALE_WAITS_MOST } from './keeperAleWaits';
import { ProgressSaid } from './progressSaid';
import { keeperLooks } from './keeperLooks';
import { momentsSeen, type Moment } from './keeperMoments';
import { ChoreHandsWatch } from './keeperChoreHands';
import { FlatHands } from './keeperFlatHands';
import { HandsClear } from './keeperHandsClear';
import { palmOnTankard } from './keeperTableware';
import { BroomOffApron } from './keeperBroomApron';
import { ReachWait } from './keeperReachWait';
import { LeanWatch } from './keeperLean';
import type { Found } from './keeperKit';
import { QUIET_TASKS, ROOM_TASKS, tasksWhole } from './keeperTasksWhole';
import { tablePickups } from './keeperTableCollect';
import { putDowns } from './heroPutDown';
import { ePriority } from './heroStoolE';
import { talkE } from './heroTalkE';
import { stuckRuns } from './keeperStuck';
import { RagWatch } from './ragSeen';
import { QuietTasksWatch } from './keeperQuietTasks';
import { PickReachWatch } from './keeperPickReach';
import { barCalls } from './keeperBarCall';
import { CarryWatch } from './carrySeen';
import { BarWipeWatch } from './barWipe';
import { FurnitureWatch } from './keeperFurniture';
import { KeeperTrail } from './keeperTrail';
import { TurnWaitWatch } from './keeperTurnWait';
import { putAway, setTraceConsent, traceConsent } from '../../../src/perf/consent';
import { ToolRoll } from './keeperToolRoll';
import { HOUSES } from '../../../src/data/houses';
import { tubSeen } from './tubSeen';
import { keeperHops } from './keeperHops';
import { roundTheBar } from './keeperRoundBar';
import {
  KEEPER_BAR_WIPE,
  KEEPER_BROOM,
  KEEPER_CALLS,
  KEEPER_FREE_HAND,
  KEEPER_PICKUP,
  KEEPER_RAG,
  KEEPER_ROUTES,
  KEEPER_TAKE,
  KEEPER_TOOLS,
  KEEPER_TURNS,
} from '../../../src/world/tavernKeeper';
import { KEEPER_FIST_SEAT, KEEPER_STEADY } from '../../../src/entities/models/keeper';
import { CLOSES, KEEPER_WRISTS, STICK } from './keeperArmSwitches';
import { BROOM_CARRY } from './keeperBroomCarry';
import { HELD_ROLL } from '../../../src/entities/models/heldRoll';
import { KEEPER_EDGE } from '../../../src/world/keeperEdge';
import { GripsSound } from './keeperGrips';
import { WristsSound } from './keeperWrists';
import { tavernLink } from '../../../src/net/tavernLink';
import { solePoints } from './soles';
import { talkAnswerable } from '../../../src/ui/screens/talk/talk';
import type { FootShape } from '../../../src/entities/models/ik';
import { PIPELINES } from '../../../src/engine/pipelinesAside';
import { tavernTouch } from './tavernTouch';
import { boostThroughRun } from './keeperBoostRun';
import { builtRoom } from './roomFrame';
import { wearGrown } from './wearGrown';

/** `--canary`: the ale made a cast he may walk through; `--looks`: him pictured from Kenneth's angles alone. */
export interface TavernOptions {
  film?: 'barWipe' | 'carry' | 'turn' | 'eyesDrink' | WorkFilm;
  /** with `film`: him in the head and body made for him */
  finest?: boolean;
  canary: boolean;
  looks?: boolean;
  parts?: (
    | 'eyes'
    | 'seated'
    | 'talke'
    | 'touch'
    | 'cost'
    | 'boost'
    | 'ways'
    | 'turnback'
    | 'pickups'
    | 'broomback'
    | 'hops'
    | 'sweepoff'
    | 'tasks'
  )[];
  /** with `parts` pickups: the spots it runs, by name (their ids, `MugSpot.id`: the command's choices in
   * node/commands/tavern.mjs; every one by default) */
  scenarios?: string[];
  /** with `looks`: only these moments, each as the player sees it (`MOMENTS`; `chores` with `canary`, as they were
   *  before Kenneth's notes) */
  moments?: Moment[];
}

/** the frames a stand or a press settles for */
/** how long a served mug is watched waiting on the bar, how long a choice may take to show (frames), how long the
 *  drink is watched held while it shows, and the share it's held at (world/tavernKeeper.ts's `HOLD_AT`) */
const WAITS_FOR = 120,
  CHOICE_IN = 90,
  HELD_FOR = 60,
  HELD_AT = 0.16;
/** how long he's given to walk up to a bar stool and sit (frames) */
const SIT_IN = 900;
/** the share of the drink sat at the bar at which it's pictured: past its last swallow read (`sips`) */
const SAT_PICTURED_AT = 0.64;
/** how far off facing the bar a hero sat on a bar stool may face (degrees) */
const FACING_BAR_MOST = 10;
const SETTLE = 12;
/** the most frames the keeper's lines are given to show, all of them, before his replies are read */
const TALK_READ = 10 * 60;
/** the drink's beats pictured (shares of its time), and the frames W is held over its start (then S as long) */
const PICTURED = [0.15, 0.3, 0.46, 0.62, 0.8, 0.95];
const HELD_W = 45;
/** how far the rim's nearest point may stand from his lower lip at a swallow's middle (m), the most the mug may tip
 *  from upright (degrees: a mug is never drunk upside down) */
const RIM_NEAR = 0.015,
  MOST_TILT = 70;
/** drinking with W held: his fastest pace a share of his own (Kenneth's round 6), within this */
const ALE_DRINK_PACE = 0.5,
  PACE_SLACK = 0.08;
/** the steps of a mug's round pictured once each, this many frames into it, and what each is */
const STEP_SHOT_AT = 25;
const STEP_SHOTS: Record<string, string> = {
  take: 'he takes a clean mug off the back counter',
  pour: 'he fills it at the tap',
  slide: 'he slides it across',
  collect: 'he collects a mug set down',
  wash: 'he washes it in the tub',
  dry: 'he dries it',
  shelve: 'he stands it back with the clean ones',
};
/** the steps filmed a frame at a time for a look at how he moves (Kenneth's: the table wiped, a mug taken and washed,
 *  his walk): from which frame of the step, every how many, how many pictures, from where (by his own facing) */
interface Film {
  from: number;
  every: number;
  count: number;
  views: ViewName[];
}
const FILMS: Record<string, Film> = {
  'wipe table': { from: 60, every: 6, count: 4, views: ['left', 'above'] },
  take: { from: 0, every: 8, count: 4, views: ['left', 'above'] },
  wash: { from: 20, every: 50, count: 4, views: ['left', 'above'] },
  walk: { from: 20, every: 7, count: 4, views: ['left', 'front'] },
};
/** how far a mug may move in a frame (m: slid across the bar, about 3 m/s), and a planted foot */
// (a planted foot's slip a frame no worse than the heroes' own gait's: `lab feet --class ranger --scenarios level`
// read 5.2 cm at its worst frame, and no stance slid 10 cm all told)
const MUG_JUMP = 0.12,
  FOOT_SLIDE = 0.055;
/** a place as the reports say it (m) */
const placeOf = (at: Vec3): string =>
  at
    .toArray()
    .map(metres => metres.toFixed(2))
    .join(', ');
/** how far his body may move in a frame (m: his walk is 1.05 m/s, under 2 cm a frame) */
const BODY_STEP = 0.03;
/** an ankle this near the floor is planted (m) */
const PLANTED = 0.13;
/** where the hero waits by the door while the keeper works (the room's m), out of his reach of the bar */
const BY_DOOR: [number, number] = [0.3, 2.9];
/** his tasks pictured, each by the step he's on at its height */
const TASKS: [string, string][] = [
  ['wipeBar', 'wipe bar'],
  ['sweep', 'sweep'],
  ['stoke', 'stoke fire'],
  ['longTable', 'wipe table'],
];
/** the frames a task, a serving or a clearing is given before it's called stuck */
const TASK_IN = 1500,
  SERVE_IN = 900,
  CLEAR_IN = 2400;
/** how near his stand at the tap he must be, standing, to be back at it (m) */
const STAND_NEAR = 0.6;
/** how far under the head's `mouth` point the lower lip is (m: models/flask.ts `ALE_DRINK.lowerLip`) */
const LOWER_LIP = 0.006;

const _lips = new Vec3(),
  _rim = new Vec3(),
  _foot = new Vec3(),
  _axis = new Vec3();
const _turn = new Quat();

/** How far into his drink the hero is (0..1), or -1 while he isn't drinking the ale. */
function drinkShare(): number {
  const c = G.player.casting;
  return c?.skill.def.ale ? c.t / c.dur : -1;
}

/** The mug in his hand as drawn: shown in the flask's place, how far its rim's nearest point is from his lower lip
 *  (m: the head's `mouth` point, under it by the drink's `lowerLip`), and how far it's tipped from upright in the world
 *  (degrees). (Read off the rim's middle against the mouth point, a mug
 * stood upside down past his brow read 3.7 cm.) */
function mugInHand(): { shown: boolean; flaskHidden: boolean; rimOff: number; tilt: number } {
  const root = G.player.model.root;
  const flask = root.getObjectByName('flask'),
    mouth = root.getObjectByName('mouth'),
    head = mouth?.parent;
  const mug = flask?.getObjectByName('mug');
  if (!flask || !mouth || !mug || !head) return { shown: false, flaskHidden: false, rimOff: Infinity, tilt: 0 };
  root.updateWorldMatrix(true, true);
  const scale = root.getWorldScale(_foot).x;
  mouth
    .getWorldPosition(_lips)
    .add(_axis.set(0, -LOWER_LIP * scale, 0).applyQuaternion(head.getWorldQuaternion(_turn)));
  const axis = _axis.set(0, 1, 0).applyQuaternion(mug.getWorldQuaternion(_turn)).normalize();
  const middle = mug.getWorldPosition(_rim).addScaledVector(axis, MUG.up * scale);
  const toLip = _foot.subVectors(_lips, middle);
  toLip.addScaledVector(axis, -toLip.dot(axis));
  const edge = middle.clone().addScaledVector(toLip.normalize(), MUG.rimR * scale);
  const parts = (flask.userData.flaskParts as Node[] | undefined) ?? [];
  return {
    shown: flask.visible && mug.visible,
    flaskHidden: parts.every(o => !o.visible),
    rimOff: edge.distanceTo(_lips),
    tilt: (Math.acos(Maths.clamp(axis.y, -1, 1)) * 180) / Math.PI,
  };
}

/** the game's time between two reads (s) past which frames went by unread between them (two frames' time in one is the
 *  game's own now and then), and the most reads in a hundred that may come after such a gap: past it the watch reads
 *  next to nothing of his moves */
const UNREAD_FROM = 2.5 / 60,
  AFRESH_MOST = 1;

/** What every frame must keep: the mugs adding up, none jumping or gone from sight but into a hero's hand, his planted
 *  feet still. */
export class Watch {
  worstSum = '';
  worstJump = 0;
  jumpAt = '';
  unseen = 0;
  worstSlide = 0;
  worstStep = 0;
  stepAt = '';
  private wasDoing = '';
  slideAt = '';
  private readonly last: (Vec3 | null)[] = [];
  private readonly lastPlace: string[] = [];
  private readonly feet: [Vec3, Vec3] = [new Vec3(), new Vec3()];
  private feetSeen = false;
  private plantedWas: [boolean, boolean] = [false, false];
  private readonly footYawWas = [0, 0];
  private readonly footSpotWas = [new Vec3(), new Vec3()];
  private placings = 0;
  private readonly root = new Vec3();
  private readonly rootWas = new Vec3();
  private yawWas = 0;
  /** each foot's shape, and its sole's points this frame and the last: a slip is the least any point on the floor
   *  moved (`slipOf`, as `feet` reads the heroes': by the ankle, a foot turning on its ball read as a slide) */
  private shapes: FootShape[] | null = null;
  private readonly soles: [Vec3[], Vec3[]] = [[], []];
  private readonly solesWas: [Vec3[], Vec3[]] = [[], []];
  private stepWas = '';
  private timeWas = 0;
  /** frames read, and how many of them came after frames the lab stepped unread */
  reads = 0;
  afresh = 0;
  /** and how many after two frames' time, each of his moves then two frames' */
  twice = 0;
  /** the frames he wasn't posed in, the hero out of the tavern */
  out = 0;
  private readonly at = new Vec3();
  private readonly scale = new Vec3();
  /** his hands' smoothness, his body against the counters, the mugs never in the air (keeperWatch.ts) */
  readonly hands = new HandsSmooth();
  /** what led up to each fault of his hands and arms (keeperTrail.ts) */
  readonly trail = new KeeperTrail();
  readonly body = new BodyClear();
  readonly held = new MugsHeld();
  readonly limbs = new LimbsClear();
  readonly gait = new GaitWatch();
  readonly cloth = new ClothAndBroom();
  readonly choreHands = new ChoreHandsWatch();
  readonly rag = new RagWatch();
  readonly quietTasks = new QuietTasksWatch();
  readonly pickReach = new PickReachWatch();
  readonly carry = new CarryWatch();
  readonly barWipe = new BarWipeWatch();
  readonly furniture = new FurnitureWatch(HOUSES.tavern.half, HOUSES.tavern.high);
  readonly turnWait = new TurnWaitWatch();
  /** his broom and poker about their own sticks (keeperToolRoll.ts) */
  readonly tools = new ToolRoll();
  /** how smoothly he leans (keeperLean.ts) */
  readonly lean = new LeanWatch();
  /** his hands clear of the bar and the tables (keeperHandsClear.ts) */
  readonly handsClear = new HandsClear();
  /** his flat hands on the tops they lie on (keeperFlatHands.ts) */
  readonly flatHands = new FlatHands();
  /** the broom's head clear of his apron (keeperBroomApron.ts) */
  readonly broomApron = new BroomOffApron();
  readonly reachWait = new ReachWait();
  /** his wrists within what a wrist gives (keeperWrists.ts) */
  readonly wrists = new WristsSound();
  /** his fingers round what he holds (keeperGrips.ts) */
  readonly grips = new GripsSound();

  constructor(private readonly tv: TavernKeeper) {}

  /** every reading of its own, in the order they're said */
  private readonly parts = [
    this.tools,
    this.lean,
    this.handsClear,
    this.flatHands,
    this.broomApron,
    this.reachWait,
    this.hands,
    this.body,
    this.held,
    this.limbs,
    this.gait,
    this.cloth,
    this.choreHands,
    this.rag,
    this.quietTasks,
    this.pickReach,
    this.carry,
    this.barWipe,
    this.furniture,
    this.turnWait,
    this.wrists,
    this.grips,
  ];

  /** Everything read of every frame, for `lab tavern` and the headless day
   * alike. (Each kept a list of its own, and what
   *  the day left out, his hands crossed at the bottles, a mug's hand
   * shaking, came up only in the whole run, #1689.) */
  problems(): string[] {
    const cm = (metres: number, digits = 1) => `${(metres * 100).toFixed(digits)} cm`;
    const out = this.parts.flatMap(part => part.problems());
    if (this.worstSum) out.push(`the mugs didn't add up: ${this.worstSum}`);
    if (this.afresh > (this.reads * AFRESH_MOST) / 100) {
      out.push(
        `the watch began afresh at ${this.afresh} of its ${this.reads} reads: it saw next to none of his moves`
      );
    }
    if (this.worstJump > MUG_JUMP) out.push(`a mug jumped ${cm(this.worstJump, 0)} in a frame (${this.jumpAt})`);
    if (this.unseen) out.push(`a mug out of a hero's hand went unseen for ${this.unseen} frames`);
    if (this.worstStep > BODY_STEP) out.push(`his body jumped ${cm(this.worstStep)} in a frame (${this.stepAt})`);
    if (this.worstSlide > FOOT_SLIDE) out.push(`a planted foot slid ${cm(this.worstSlide)} in a frame`);
    return out;
  }

  said(): string[] {
    const cm = (metres: number) => `${(metres * 100).toFixed(1)} cm`;
    return [
      `every frame: the mugs ${this.worstSum ? `didn't add up (${this.worstSum})` : `added up to ${MUG_COUNT}`}, ` +
        `the most a mug moved in a frame ${cm(this.worstJump)} (${this.jumpAt}), ${this.unseen} mug-frames unseen, ` +
        `the most a planted foot slid ${cm(this.worstSlide)} (${this.slideAt}), ` +
        `the most his body moved in a frame ${cm(this.worstStep)} (${this.stepAt})`,
      `the watch: ${this.reads} frames read, ${this.afresh} of them after frames the lab stepped unread, ` +
        `${this.twice} after two frames' time, ${this.out} with the hero out of the door (his body unread)`,
      ...this.parts.map(part => part.said()),
    ];
  }

  /** what it last saw forgotten: the lab moved the mugs itself, or stepped frames it didn't read (a stand, a press),
   *  whose moves would read as one frame's */
  forget(): void {
    this.timeWas = G.time;
    this.last.length = 0;
    this.feetSeen = false;
    this.hands.forget();
    this.gait.forget();
    this.tools.forget();
    this.lean.forget();
    this.rag.forget();
  }

  read(): void {
    // (frames the lab stepped between two reads, a picture of the page waiting for its fonts or a key pressed: their
    // moves read as one frame's were a hand's jump of 6 cm at the tap, #1689)
    this.reads++;
    if (G.time - this.timeWas > UNREAD_FROM) {
      const lastRead = this.timeWas;
      this.afresh++;
      this.forget();
      this.timeWas = lastRead;
    }
    const ledger = this.tv.mugs,
      c = ledger.counts();
    if (c.total !== MUG_COUNT || c.clean + c.out + c.dirty !== MUG_COUNT)
      this.worstSum ||= `${c.clean} clean, ${c.out} out, ${c.dirty} dirty`;
    for (const m of ledger.mugs) {
      const place = m.place.at,
        was = this.lastPlace[m.id];
      this.lastPlace[m.id] = place;
      if (place === 'hero') {
        this.last[m.id] = null;
        continue;
      }
      const mesh = this.tv.mugAt(m.id);
      const shown = this.tv.mugMesh(m.id).getWorldScale(this.scale).x > 0.5;
      if (!shown) this.unseen++;
      const last = this.last[m.id];
      if (last && was !== 'hero') {
        const jump = mesh.distanceTo(last);
        if (jump > this.worstJump) {
          this.worstJump = jump;
          const doing = this.tv.doing(),
            passed = Math.round((G.time - this.timeWas) * 60);
          this.jumpAt =
            `mug ${m.id} ${was}->${place}, ${doing.job}: ${doing.step}, ${passed} frame(s) since the last read, ` +
            `from ${placeOf(last)} to ${placeOf(mesh)}, ${doing.where}`;
        }
      }
      this.last[m.id] = mesh.clone();
    }
    const keeper = this.tv.keeper();
    if (!keeper) return;
    // (nobody poses him with the hero out of the door: he worked on, his
    // body as it last stood, and his hand closing round
    // a mug as the hero left read as shut 12 mm into it for 21 frames)
    if (G.arena.room !== 'tavern') {
      this.out++;
      this.forget();
      return;
    }
    const now = `${this.tv.doing().job}: ${this.tv.doing().step}`;
    // (his feet and arms set afresh under him this frame, as he was put somewhere at once: not a slide, not a jump)
    if (keeper.placings !== this.placings) {
      this.placings = keeper.placings;
      this.feetSeen = false;
      this.hands.forget();
    }
    const passed = Math.round((G.time - this.timeWas) * 60);
    if (passed === 2) this.twice++;
    this.hands.read(keeper, `${now} (${this.tv.doing().where})`, this.tv.body(), Math.max(1, passed));
    this.trail.read(keeper, this.tv, this.hands.places);
    this.body.read(keeper, now);
    this.held.read(this.tv, keeper, now);
    this.limbs.read(keeper, keeper.root.parent!, now);
    // (named with who placed his feet then: his footwork's phase, or his walk and how long its way was)
    this.gait.read(this.tv, keeper, builtRoom('tavern').seats, `${now} (${this.tv.doing().foot})`);
    this.cloth.read(keeper, keeper.root.parent!, this.tv.doing().step, now, this.tv.doing().broom);
    this.choreHands.read(this.tv, keeper, keeper.root.parent!, now);
    this.rag.read(keeper, keeper.root.parent!, `${now} (his rag ${this.tv.doing().rag})`, this.tv.doing().step);
    this.quietTasks.read(this.tv, keeper, now);
    this.pickReach.read(this.tv, keeper, now);
    this.carry.read(this.tv, keeper, now);
    this.barWipe.read(keeper, keeper.root.parent!, this.tv.doing().step, now, this.tv.doing().wiping);
    this.furniture.read(
      keeper,
      keeper.root.parent!,
      this.tv.doing().job,
      this.tv.doing().step,
      `${now} (${this.tv.doing().where})`
    );
    this.turnWait.read(this.tv, now);
    this.tools.read(keeper, keeper.root.parent!, now);
    this.lean.read(keeper, now);
    this.handsClear.read(this.tv, keeper, now);
    this.flatHands.read(this.tv, keeper, now);
    this.broomApron.read(keeper, keeper.root.parent!, now);
    this.reachWait.read(this.tv.doing().reachWaited, now);
    this.wrists.read(keeper, this.tv.body(), now);
    this.grips.read(keeper, this.tv.body(), now, G.time);
    this.trail.see([
      this.hands.problems(),
      this.limbs.problems(),
      this.handsClear.problems(),
      this.rag.heldProblems(),
    ]);
    const planted = keeper.feet(this.feet);
    this.shapes ??= keeper.legs.measureFeet();
    for (let i = 0; i < 2; i++) {
      this.solesWas[i] = this.soles[i].map(point => point.clone());
      solePoints(keeper.ankles[i], this.shapes[i], this.soles[i]);
    }
    // (his feet set afresh under him this frame, as the tavern came into view: not a slide)
    if (this.feetSeen) {
      for (let i = 0; i < 2; i++) {
        const now = this.feet[i];
        const slide = slipOf(this.soles[i], this.solesWas[i]);
        // (planted by the leg IK both frames: a foot swung low past the floor isn't one)
        if (planted[i] && this.plantedWas[i] && now.y < PLANTED && slide > this.worstSlide) {
          this.worstSlide = slide;
          this.root.copy(keeper.root.getWorldPosition(this.at));
          const foot = keeper.legs.feet[i];
          this.slideAt = `${this.tv.doing().job}: ${this.tv.doing().step}, foot ${i} at ${now.y.toFixed(2)} m (${
            foot.state
          }, its spot ${
            foot.P.x.toFixed(2)
          }, ${
            foot.P.z.toFixed(2)
          }, planted ${
            foot.stance.toFixed(2)
          } s, its heading ${
            this.footYawWas[i].toFixed(2)
          } to ${
            foot.yaw.toFixed(2)
          }, its spot moved ${
            Math.hypot(foot.P.x - this.footSpotWas[i].x, foot.P.z - this.footSpotWas[i].z).toFixed(3)
          } m${
            foot.over ? ', out of reach' : ''
          }${
            foot.dragged ? ', dragged' : ''
          }), his body moved ${
            (this.root.distanceTo(this.rootWas) * 100).toFixed(1)
          } cm and turned ${
            ((Math.abs(keeper.root.rotation.y - this.yawWas) * 180) / Math.PI).toFixed(0)
          }° that frame, from ${
            this.stepWas
          }`;
        }
      }
    }
    this.plantedWas = planted;
    for (let i = 0; i < 2; i++) {
      this.footYawWas[i] = keeper.legs.feet[i].yaw;
      this.footSpotWas[i].copy(keeper.legs.feet[i].P);
    }
    const doing = `${this.tv.doing().job}: ${this.tv.doing().step}`;
    // (his move scaled to a 60th of a second by the frame's own time: now and then the game is stepped two frames'
    // time in one, and his walk went twice as far in it)
    const frameTime = G.time - this.timeWas;
    this.timeWas = G.time;
    if (this.feetSeen && frameTime > 0) {
      keeper.root.getWorldPosition(this.root);
      const moved = Math.hypot(this.root.x - this.rootWas.x, this.root.z - this.rootWas.z) / (frameTime * 60);
      if (moved > this.worstStep) {
        this.worstStep = moved;
        this.stepAt = `${this.wasDoing} -> ${doing}, from ${this.rootWas.x.toFixed(2)}, ${
          this.rootWas.z.toFixed(2)
        } to ${
          this.root.x.toFixed(2)
        }, ${
          this.root.z.toFixed(2)
        }`;
      }
    }
    this.wasDoing = doing;
    keeper.root.getWorldPosition(this.rootWas);
    this.yawWas = keeper.root.rotation.y;
    this.stepWas = doing;
    this.feetSeen = true;
  }
}

/** `--canary`'s plants, each with what its problem must say: walking while drinking, his arms let through his body */
const CANARIES: readonly [string, string][] = [
  ['walking at full pace while drinking', 'while drinking'],
  ['his arms through his body', 'into his body'],
  ['his ways straight through the furniture', 'a way planned passes'],
  ['a stop at each bend', 'stopped on his way'],
  ['his feet set on each other', 'his feet '],
  ['his walk with straight legs', 'knee'],
  ['a second ale stacked on the first', '(stacked)'],
  ['his wipe reaching past the table', 'went off its top'],
  ['his broom swept low', 'into the floor sweeping'],
  ['his rag spun in his hand', 'spun in his hand'],
  ['no mug taken by standing close', 'by E standing close'],
  ['no mug taken by a click', 'taken by a click'],
  ['the mug kept past the door', 'lost at the door'],
  ['his drinking hand rested sat', 'sat on a bar stool, the rim stood'],
  ['his broom swept with his fists together', 'swept with his hands together'],
  ["his broom carried in the sweep's hold", "in the sweep's hold before his first stroke"],
  ['his rag spread before his hand was down', 'lay spread with his hand not on it'],
  ['his free hand on the cask', 'free hand was held up as he wiped the cask'],
  ['his rag bunched in his fist at the bar', "rag wasn't seen spread as he waited"],
  ['his rag let go mid-wipe, hanging into the top', 'hung into a top out of sight'],
  ['a mug collected stood in the table', 'top collecting a mug'],
  ['the mug put down back on the counter', 'it went on the bar'],
  ['E both sat him and drank', 'drank his ale too'],
  ['E read by the drink after the sit let the seat go', 'chose the drink as he went to sit'],
  ['his free hand pressed on the bar wiping it standing', 'free hand was held up on the bar'],
  ['the bottles tidied with both hands, crossed', 'his hands crossed tidying the bottles'],
  ['a served hero at the bar calling him back', 'a served hero stood at the bar called him'],
  ['a talk opened with him unheard', 'left him at his work'],
  ['his carried hand shaken', 'a hand shook walking with a mug'],
  ['his broom turned by the room, not by him', 'a tool spun in his hand'],
  ["his hand sent straight through a top's edge", 'into a top at wipe'],
  ["his poker put away in the chimney's stone", 'a tool put away'],
  ['his hands let through his hips', 'into his hips'],
  ['his rag left loose in his opening hand', 'it hung in the air'],
  ['his lean and bend eased as a share a frame', 'his lean snapped'],
  ['the cloth under his hand a pale sheet of its own', "isn't his towel"],
  ['his hand a fist wiping the bar', 'his hand wiping the bar was shut'],
  ['his open hand left on its edge wiping the bar', "his hand wiping the bar wasn't flat on it"],
  ['his towel hidden two frames in a second of a wipe', 'not seen anywhere'],
  ['the bar wiped under the cask', 'went into the cask'],
  ['his sweep along the bar stools', 'came near a stool'],
  ["the plates' shelf looked at from beside the kegs", 'stood near a barrel'],
  ['his feet settled before he turns', 'stood before turning'],
  ["his bar wipe in circles a hand's width round", 'barely moving'],
  ['his wipe at the counter without a rest', 'without a rest'],
  ["his lower hand off the broom's handle, his fist seated by its back", "right fist wasn't round the handle"],
  ['his ways the same line every time', 'planned round one side alone'],
  ['his turn back walked round in an arc', 'turned back walking in a loop'],
  ["the tub's water dark", 'water reads dark from above'],
  ['his fists square to all they hold', 'his wrist folded'],
  ['a wall across his way in', 'he was stuck'],
  ['a wall across his way in, his last resort', 'put back at his stand'],
];
/** each of the canary's plants set (`on`) or taken away */
function plant(on: boolean): void {
  KEEPER_ARMS.offBody = !on;
  KEEPER_ARMS.offHips = !on;
  KEEPER_WAYS.planned = !on;
  KEEPER_WAYS.stopToTurn = on;
  KEEPER_GAIT.cross = on;
  KEEPER_GAIT.flat = on;
  ALE_STACKS.canary = on;
  KEEPER_WIPES.offTop = on;
  KEEPER_WIPES.ragLetGo = on;
  KEEPER_TAKE.sitLate = on;
  KEEPER_FREE_HAND.leftOnBar = on;
  KEEPER_FREE_HAND.bottlesBothHands = on;
  KEEPER_STEADY.shake = on;
  KEEPER_STEADY.snapLean = on;
  HELD_ROLL.byRoom = on;
  KEEPER_EDGE.through = on;
  KEEPER_BAR_WIPE.edge = on;
  KEEPER_BAR_WIPE.blink = on;
  KEEPER_BAR_WIPE.underCask = on;
  KEEPER_ROUTES.sweepByStools = on;
  KEEPER_ROUTES.shelfAtKegs = on;
  KEEPER_TURNS.settleFirst = on;
  KEEPER_BAR_WIPE.fist = on;
  KEEPER_BAR_WIPE.paper = on;
  KEEPER_BAR_WIPE.small = on;
  KEEPER_BAR_WIPE.nonstop = on;
  KEEPER_BROOM.lowerFloats = on;
  KEEPER_TOOLS.inStone = on;
  KEEPER_FIST_SEAT.back = on;
  KEEPER_FIST_SEAT.ragLoose = on;
  KEEPER_ROUTES.oneWay = on;
  KEEPER_TURNS.arcBack = on;
  KEEPER_WIPES.broomDip = on;
  SIT_FREE.drink = !on;
  KEEPER_BROOM.sweepTogether = on;
  KEEPER_BROOM.carrySweeping = on;
  KEEPER_RAG.padEarly = on;
  KEEPER_FREE_HAND.caskSteady = on;
  KEEPER_RAG.attendBunched = on;
  squareFists(on);
}
/** the canary's: his broom's foot brought straight to his side, and
 * carried as low and as far back as it was then (where
 *  it's carried now, no way it's brought there meets his apron) */
function acrossKnees(on: boolean): void {
  KEEPER_BROOM.acrossKnees = on;
  carriedAsNow ??= { ...BROOM_CARRY, at: [...BROOM_CARRY.at] };
  Object.assign(BROOM_CARRY, on ? { at: [0.39, -0.34, 0.06], along: 0.68 } : carriedAsNow);
}
let carriedAsNow: typeof BROOM_CARRY | null = null;
/** the canary's: his fists held square to all they hold, his wrists folded to it, as they were */
function squareFists(on: boolean): void {
  KEEPER_WRISTS.on = on ? 0 : 1;
}
/** the canary's: his fists held thumb down on what hangs from them, his forearms wrung to it, as they were */
function thumbsDown(on: boolean): void {
  KEEPER_WRISTS.thumbUp = on ? 0 : 1;
}

/** the canary's: his fingers closed on one circle round a handle and his thumb swung over it, as they were */
function ringFists(on: boolean): void {
  STICK.on = on ? 0 : 1;
}
/** the canary's: his fists left as they closed for where his broom was sent, not brought onto it as it lies */
function fistsLeft(on: boolean): void {
  CLOSES.on = on ? 0 : 1;
}

/** the canary's plants that show in one of his tasks, each with the tasks
 * that show it, and what's `said` of one planted
 *  there alone (the rest are `CANARIES`') */
const TASK_PLANTS: readonly {
  tasks: readonly string[];
  plant: string;
  said?: string;
  set: (on: boolean) => void;
}[] = [
  {
    tasks: ['plates'],
    plant: "the plates' shelf looked at from beside the kegs",
    set: (on: boolean) => {
      KEEPER_ROUTES.shelfAtKegs = on;
    },
  },
  {
    tasks: ['wipeBar'],
    plant: 'the bar wiped under the cask',
    set: (on: boolean) => {
      KEEPER_BAR_WIPE.underCask = on;
    },
  },
  {
    tasks: ['wipeBar'],
    plant: "his hand sent straight through a top's edge",
    set: (on: boolean) => {
      KEEPER_EDGE.through = on;
    },
  },
  {
    tasks: ['stoke'],
    plant: "his poker put away in the chimney's stone",
    set: (on: boolean) => {
      KEEPER_TOOLS.inStone = on;
    },
  },
  {
    tasks: ['stoke'],
    plant: 'his tools leapt to their corners',
    said: 'a tool leapt',
    set: on => {
      KEEPER_TOOLS.leaps = on;
    },
  },
  // (before the fists thumb down, whose fingers come off what they hold too)
  {
    tasks: ['stoke'],
    plant: 'his fists closed on a ring round what they hold',
    said: 'deep in what it holds',
    set: ringFists,
  },
  // (before the square fists, which wring his forearm too)
  {
    tasks: ['stoke'],
    plant: 'his fists thumb down on what he carries',
    said: 'his forearm wrung',
    set: thumbsDown,
  },
  { tasks: ['stoke'], plant: 'his fists square to all they hold', set: squareFists },
  // (before the broom's, one of which takes his arm into his hips too)
  {
    tasks: ['longTable'],
    plant: 'his hands let through his hips',
    set: (on: boolean) => {
      KEEPER_ARMS.offHips = !on;
    },
  },
  {
    tasks: ['sweep'],
    plant: "his fists left off his broom as it's laid",
    said: 'his grip: left hand, sweep',
    set: fistsLeft,
  },
  { tasks: ['sweep'], plant: 'his broom brought across his bent knees', said: 'into his apron', set: acrossKnees },
  {
    tasks: ['sweep'],
    plant: 'his broom turned by the room, not by him',
    set: (on: boolean) => {
      HELD_ROLL.byRoom = on;
    },
  },
  {
    tasks: ['longTable'],
    plant: 'his rag left loose in his opening hand',
    set: (on: boolean) => {
      KEEPER_FIST_SEAT.ragLoose = on;
    },
  },
  {
    tasks: ['longTable'],
    plant: 'his flat hands held over the table',
    said: 'laid flat hangs over the top',
    set: on => {
      KEEPER_FIST_SEAT.palmHigh = on;
    },
  },
  {
    tasks: ['longTable'],
    plant: 'his palm laid where a tankard stands',
    said: 'into what stands on the table',
    set: palmOnTankard,
  },
  {
    tasks: ['longTable'],
    plant: 'his lean and bend eased as a share a frame',
    set: (on: boolean) => {
      KEEPER_STEADY.snapLean = on;
    },
  },
  // (last: on their way into the tub his hands go through his hips, which is another plant's sign)
  {
    tasks: ['bottles', 'longTable', 'lookBottles', 'longTable'],
    plant: 'his empty hands put into the wash tub as he goes by',
    said: 'into the wash tub',
    set: on => {
      KEEPER_EDGE.intoTub = on;
    },
  },
];

/** `--parts tasks`: every task of his whole, read by the day's watch; with `canary`, each of `TASK_PLANTS` caught in
 *  its own task (`only`: the plants of these tasks alone, while tuning one). */
export async function tasksRead(
  watch: Watch,
  tv: TavernKeeper,
  frames: (most: number, done?: () => boolean) => Promise<number>,
  canary: boolean,
  only: readonly string[] | null = null
): Promise<Found> {
  const parts = [
    watch.limbs,
    watch.gait,
    watch.hands,
    watch.tools,
    watch.lean,
    watch.furniture,
    watch.choreHands,
    watch.turnWait,
    watch.handsClear,
    watch.flatHands,
    watch.broomApron,
    watch.wrists,
    watch.grips,
  ];
  // (no hero stands at the bar in his tasks: his waits there are the day's to read)
  const read = () => [
    ...watch.rag.heldProblems(),
    ...parts.flatMap(part => (part === watch.choreHands ? watch.choreHands.taskProblems() : part.problems())),
  ];
  if (!canary) {
    const whole = await tasksWhole(tv, frames, [...ROOM_TASKS, ...QUIET_TASKS]);
    return {
      lines: [...whole.lines, ...parts.map(part => part.said()), watch.rag.said()],
      problems: [...whole.problems, ...read()],
    };
  }
  const lines: string[] = [],
    problems: string[] = [];
  const planted = TASK_PLANTS.filter(({ tasks }) => !only || tasks.some(task => only.includes(task)));
  for (const { tasks, plant: named, set, said = CANARIES.find(([plant]) => plant === named)![1] } of planted) {
    const caught = () => read().some(problem => problem.includes(said));
    if (caught()) problems.push(`tasks canary: ${named} was said before it was planted`);
    set(true);
    await tasksWhole(tv, frames, tasks)
      .then(() => frames(30))
      .finally(() => set(false));
    if (caught()) lines.push(`tasks canary: caught ${named}`);
    else problems.push(`tasks canary: ${named} went unseen`);
  }
  return { lines, problems };
}

/** The tavern's day, its films and its looks, with no slow boot's report asked for meanwhile: on a loaded PC the ask
 *  lay over the keeper's head in every picture and clip. */
export async function tavern(lab: Lab, options: TavernOptions): Promise<Report> {
  const consent = traceConsent();
  setTraceConsent('off');
  putAway();
  try {
    return await tavernDay(lab, options);
  } finally {
    setTraceConsent(consent);
  }
}

async function tavernDay(lab: Lab, options: TavernOptions): Promise<Report> {
  const lines: string[] = [];
  const problems: string[] = [];
  const moments: Pictured[] = [];
  await toVillage(lab);
  await viewAs(lab, 'third');
  const before = PIPELINES.made;
  enterRoom('tavern');
  await lab.until(() => G.arena.room === 'tavern', 600, 'the tavern never opened');
  const room = builtRoom('tavern'),
    tv = room.tavern?.(),
    keeper = tv?.keeper();
  if (!tv || !keeper) return { text: 'no keeper', problems: ['the tavern has no keeper seated'], moments };
  if (options.film) {
    if (options.finest) await wearGrown(lab, 'bertram', keeper.worn, problems, true);
    if (problems.length) return { text: 'not filmed', problems, moments };
    if (options.film === 'eyesDrink') return (await import('./heroAleFilm')).eyesDrinkFilm(lab, tv);
    const work = await import('./keeperWorkFilm');
    if (options.film in work.WORK_FILMS) return work.workFilm(lab, tv, keeper, options.film as WorkFilm);
    return (await import('./keeperFilm')).keeperFilm(lab, tv, keeper, options.film as 'barWipe' | 'carry' | 'turn');
  }
  if (options.looks && options.moments?.length) {
    const seen = await momentsSeen(lab, tv, keeper, options.moments, !!options.canary);
    return {
      text: [`looks (${options.moments.join(', ')}): ${seen.moments.length} pictured`, ...seen.lines].join('\n'),
      problems: seen.problems,
      moments: seen.moments,
    };
  }
  if (options.looks) {
    const looks = await keeperLooks(lab, tv, keeper, false, !!options.canary);
    return { text: `looks: ${looks.moments.length} pictured`, problems: looks.problems, moments: looks.moments };
  }
  const watch = new Watch(tv);
  const progress = new ProgressSaid(() => {
    const { job, step } = tv.doing(),
      last = lines[lines.length - 1] ?? 'nothing read yet';
    return `he's at ${job}: ${step}; ${lines.length} lines, the last "${last.slice(0, 90)}"`;
  });
  const poseTimes = new PoseTimes(keeper);
  // (no boost of an ale before this one's: his life's most as his gear has it)
  aleBoost.waiting = false;
  aleBoost.waves = 0;
  G.player.recomputeStats(G.player.equipped);
  const lifeBase = G.player.stats.maxLife;
  if (options.canary && !options.parts) {
    plant(true);
    watch.cloth.spin = true;
  }
  /** frames stepped, each read by the watch; until `done` or `most` frames, which it returns (-1: never done) */
  /** the mug waiting taken up by E and drunk by E, as a player does (`takeAle.ts`); whether his drink began */
  const takeAndDrink = async (): Promise<boolean> => {
    if (!(await takeMug(lab, tv, waitingMug(tv), watched))) return false;
    if ((await frames(CHOICE_IN, choosingAle)) < 0) return false;
    await pickAle(lab, 'drink', watched);
    return (await frames(CHOICE_IN, () => drinkShare() > HELD_AT + 0.02)) >= 0;
  };
  /** The served mug waits on the bar, never handed over by itself; taken up by E it's held at the lift while the choice
   *  shows; put down, it's back on the bar full and clean; taken up again
   * and drunk (Kenneth's round 3, notes 18, 24). */
  const mugWaitsAndIsChosen = async (): Promise<void> => {
    await frames(WAITS_FOR);
    const waiting = waitingMug(tv);
    lines.push(
      `the mug waits: ${
        waiting >= 0 && drinkShare() < 0 ? `on the bar ${(WAITS_FOR / 60).toFixed(0)} s on, not drunk` : 'NOT waiting'
      }`
    );
    if (waiting < 0 || drinkShare() >= 0)
      problems.push('the mug served was handed over by itself, not left waiting on the bar');
    if (!(await takeMug(lab, tv, waiting, watched))) return;
    const chosen = await frames(CHOICE_IN, choosingAle);
    await frames(HELD_FOR);
    const held = drinkShare();
    const mugAt = tv.mugs.get(waiting).place as { x: number; z: number },
      feet = room.group.worldToLocal(G.player.pos.clone());
    if (chosen < 0) lines.push(`  (${lastOffer})`);
    if (chosen < 0)
      lines.push(
        `  (offered ${tv.doing().offered}, mug ${waiting} at ${tv.mugs.get(waiting).place.at}, ` +
        `${Math.hypot(mugAt.x - feet.x, mugAt.z - feet.z).toFixed(2)} m from his feet, casting ` +
        `${G.player.casting?.skill.def.name ?? 'nothing'}, mode ${G.mode})`
      );
    lines.push(
      `taken up by E: the choice ${chosen < 0 ? 'NEVER shown' : `shown, his drink held at ${(held * 100).toFixed(0)}%`}`
    );
    if (chosen < 0) problems.push('the mug taken up by E, its choice (drink or put down) never showed');
    if (Math.abs(held - HELD_AT) > 0.02) {
      problems.push(`with the choice up, his drink did not hold at 16% (read ${(held * 100).toFixed(0)}%)`);
    }
    await pickAle(lab, 'down', watched);
    await frames(CHOICE_IN);
    const back = tv.mugs.get(waiting);
    const down = back.place.at === 'bar' && back.full > 0.5 && !back.dirty && drinkShare() < 0;
    lines.push(
      `put down: ${
        down ? 'back on the bar, full and clean' : `NOT (${back.place.at}, full ${back.full.toFixed(2)}, ${
          back.dirty ? 'dirty' : 'clean'
        })`
      }`
    );
    if (!down) problems.push("put down, the mug wasn't back on the bar full for anyone to take");
    if (!(await takeAndDrink())) problems.push('the mug put down, taken up again and drunk, never drunk');
  };
  /** `count` frames of `input`, the watch reading each (a take's steps:
   * stepped round it, its frames went unread and the
   *  keeper's walk over them read as one frame's jump) */
  const watched = async (count: number, input: () => Frame): Promise<void> => {
    await frames(count, undefined, input);
  };
  /** Sat on the bar stool nearest the keeper's stand (as `lab sit` lets him sit idle), ale asked for from it, its mug
   *  taken up by E and drunk there: sat down whole from the ask to the drink's end (Kenneth's round 3: "the hero can
   *  sit on the bar stools and drink while seated"). */
  /** the view switched, its frames stepped outside the watch forgotten by
   * it (read as one frame, the keeper's moves over
   *  them were a 60 cm jump of his hand) */
  const viewWatched = async (view: 'top' | 'third' | 'first'): Promise<void> => {
    await viewAs(lab, view);
    watch.forget();
  };
  const drinkSeated = async (view: 'third' | 'first' | 'top' = 'third'): Promise<void> => {
    await viewWatched(view);
    const seen = view === 'first' ? ' through the eyes' : view === 'top' ? ' from above' : '';
    const seats = builtRoom('tavern').seats;
    const stoolAt = BAR_STOOLS.reduce((a, b) =>
      Math.abs(b - KEEPER_SPOT.z) < Math.abs(a - KEEPER_SPOT.z) ? b : a
    );
    const seat = seats.find(s => Math.abs(s.ax - BAR_STOOL_X) < 0.01 && Math.abs(s.az - stoolAt) < 0.01);
    if (!seat) {
      problems.push('the bar stools are no seats');
      return;
    }
    const before = SIT.auto;
    G.player.walkTo = null;
    G.player.place(room.group.localToWorld(new Vec3(BAR_STOOL_X - 0.6, 0, stoolAt)), Math.PI / 2);
    SIT.auto = true;
    G.player.sitting.only = seat;
    G.player.sits = true;
    const sat = await frames(SIT_IN, () => satWhole(G.player.sitting.pose));
    try {
      lines.push(`sat on a bar stool${seen}: ${sat < 0 ? 'NEVER' : `in ${(sat / 60).toFixed(1)} s`}`);
      if (sat < 0) {
        const spot = seatSpot(seat, seat.ax + 1, seat.az, G.player.radius);
        lines.push(
          `  (its spot to sit from: ${spot ? `${spot.fx.toFixed(2)}, ${spot.fz.toFixed(2)}` : 'NONE'}, ` +
          `his radius ${G.player.radius.toFixed(2)}, he stands at ${room.group
            .worldToLocal(G.player.pos.clone())
            .toArray()
            .map(v => v.toFixed(2))
            .join(', ')})`
        );
        problems.push(`he never sat on the bar stool${seen}`);
        return;
      }
      // (facing the bar, the counter at +x: "should sit the other way, facing the counter", Kenneth's round 4)
      const off =
        (Math.abs(Math.atan2(Math.sin(G.player.facing - Math.PI / 2), Math.cos(G.player.facing - Math.PI / 2))) *
          180) /
        Math.PI;
      lines.push(`sat facing the bar within ${off.toFixed(0)}°`);
      if (off > FACING_BAR_MOST) problems.push(`sat on a bar stool, he faced ${off.toFixed(0)}° off the bar`);
      // (by now he's back at whatever work his day has come to, the far
      // corner's broom among it: given the 15 s of an ale
      // asked for at the bar, the check failed the runs in which the hero asked as he swept)
      const { job, step } = tv.doing();
      room.serveAle?.(G.player);
      const waited = await frames(ALE_WAITS_MOST * 60, () => waitingMug(tv) >= 0);
      const came = waited < 0 ? `never came in ${ALE_WAITS_MOST} s` : `came in ${(waited / 60).toFixed(1)} s`;
      lines.push(`sat on a bar stool${seen}: his ale ${came}, asked for as the keeper was at ${job}: ${step}`);
      let stood = 0,
        most = 0;
      const drank = waited >= 0 && (await takeAndDrink());
      // (the rim at his lips at each swallow, as stood: rested on his thigh, his drinking hand kept the mug in his lap)
      const sips = [...ALE_BEATS.gulps];
      let worstRim = 0;
      let hidden = 0;
      const drinking = (): boolean => {
        if (!satWhole(G.player.sitting.pose)) stood++;
        most = Math.max(most, drinkShare());
        if (sips.length && drinkShare() >= sips[0]) {
          sips.shift();
          if (view === 'first') {
            const mug = G.player.model.root.getObjectByName('flask')?.getObjectByName('mug');
            const visible = mug && seenBy(mug, armsCamera(), MUG.rimR + 0.02);
            if (!visible?.shown || !visible.drawn || !visible.inView || visible.clear <= 0) hidden++;
          } else worstRim = Math.max(worstRim, mugInHand().rimOff);
        }
        return drinkShare() < 0;
      };
      // (sat at the bar with his drink two-thirds down, the mug at his lips: the whole screen from above in the room's
      // own light, and close from either side (over the shoulder from behind his head hid the mug, brought round a
      // chandelier did; from before him the bar stood in the way, dark). In a drink of its own: a view switched in the
      // drink's middle took its end)
      await frames(
        (ALE.castTime * 60) / 2 + 30,
        () => drinking() || (view === 'top' && drinkShare() > SAT_PICTURED_AT)
      );
      if (view === 'top' && drinkShare() > SAT_PICTURED_AT) {
        moments.push(
          await lab.screen('sat-at-the-bar', [
            'a hero sat on a bar stool facing the bar, his ale two-thirds ' +
              'drunk, the mug at his lips: as the player sees it, from above',
          ])
        );
        moments.push(lab.picture('sat-at-the-bar-close', ['left', 'right'], ['the same, close from either side']));
        watch.forget();
      }
      await frames(ALE.castTime * 60 + 60, drinking);
      if (!drank && waited >= 0) lines.push(`  (${lastOffer}, now offered ${tv.doing().offered})`);
      lines.push(
        `drunk sat${seen}: ${
          !drank ? 'NOT taken up and drunk' : `drunk to ${(most * 100).toFixed(0)}%, ${
            stood ? `up for ${stood} frames` : 'sat all the while'
          }`
        }`
      );
      if (!drank || most < ALE_BEATS.setDown) problems.push(`sat on a bar stool${seen}, his ale was never drunk`);
      if (stood) problems.push(`sat on a bar stool${seen}, his drink got him up (${stood} frames)`);
      if (sips.length) problems.push(`sat on a bar stool${seen}, the drink missed ${sips.length} swallows`);
      if (hidden)
        problems.push(`sat on a bar stool through the eyes, the mug was out of view at ${hidden} swallows`);
      if (view !== 'first') {
        lines.push(
          `drunk sat${seen}: the rim at most ${(worstRim * 100).toFixed(1)} cm from his lower lip at a swallow`
        );
        if (worstRim > RIM_NEAR)
          problems.push(
            `sat on a bar stool${seen}, the rim stood ${(worstRim * 100).toFixed(1)} cm from his lower lip at a swallow`
          );
      }
    } finally {
      SIT.auto = before;
      G.player.sits = false;
      G.player.sitting.only = null;
      G.player.sitting.clear();
      await frames(30);
    }
  };
  const seatedCases = async (): Promise<void> => {
    await drinkSeated('top');
    await drinkSeated('third');
    await drinkSeated('first');
    await viewWatched('third');
  };
  const frames = async (most: number, done: () => boolean = () => false, input?: () => Frame): Promise<number> => {
    for (let f = 0; f < most; f++) {
      if (done()) return f;
      await lab.step(1, input);
      watch.read();
      progress.frame();
      shootStep();
      if (watch.gait.newWorst) crossedShot = shootFeet(`feet-crossed`, watch.gait.across.at);
    }
    return done() ? most : -1;
  };
  /** each step of a mug's round pictured once, a little into it */
  let stepNow = '',
    stepFor = 0;
  const shot = new Set<string>();
  const filmed = new Map<string, number>();
  const shootStep = () => {
    const name = tv.doing().step;
    stepFor = name === stepNow ? stepFor + 1 : 0;
    stepNow = name;
    filmStep(name);
    if (stepFor !== STEP_SHOT_AT || !(name in STEP_SHOTS) || shot.has(name)) return;
    shot.add(name);
    // (from his sides along the aisle behind the bar, whichever way he faces: from the bar's front, what he does at the
    // back counter is behind him; the views go by the hero's facing, so the hero, hidden for it, is turned as he is and
    // turned back after)
    const at = keeper.root.getWorldPosition(new Vec3()).setY(1.0),
      facing = G.player.facing;
    G.player.facing = keeper.root.rotation.y;
    lab.model.root.visible = false;
    moments.push(lab.picture(`step-${name}`, ['left', 'right'], [STEP_SHOTS[name]], { at, distance: 2.8 }));
    lab.model.root.visible = true;
    G.player.facing = facing;
  };
  /** a filmed step's next frame, from his own facing's sides, the hero hidden (a walk's only while he's under way) */
  const filmStep = (name: string) => {
    const film = FILMS[name],
      done = filmed.get(name) ?? 0;
    if (!film || done >= film.count || stepFor < film.from || (stepFor - film.from) % film.every) return;
    if (name === 'walk' && tv.body().speed < 0.5) return;
    filmed.set(name, done + 1);
    const at = keeper.root.getWorldPosition(new Vec3()).setY(1.0),
      facing = G.player.facing;
    G.player.facing = keeper.root.rotation.y;
    lab.model.root.visible = false;
    const label = `film-${name.replace(' ', '-')}-${done + 1}`;
    moments.push(lab.picture(label, film.views, [`${name}, frame ${stepFor}`], { at, distance: 2.6 }));
    lab.model.root.visible = true;
    G.player.facing = facing;
  };
  /** his legs pictured from behind and above as he is now (the worst crossing of his feet, kept to the run's end) */
  let crossedShot: Pictured | null = null;
  const shootFeet = (label: string, note: string): Pictured => {
    const at = keeper.root.getWorldPosition(new Vec3()).setY(0.35),
      facing = G.player.facing;
    G.player.facing = keeper.root.rotation.y;
    lab.model.root.visible = false;
    const shot = lab.picture(label, ['back', 'above'], [note], { at, distance: 1.5 });
    lab.model.root.visible = true;
    G.player.facing = facing;
    return shot;
  };
  const keeperAt = (y = 1.2) => keeper.root.getWorldPosition(new Vec3()).setY(y);
  /** the keeper pictured from the hero's side, the hero turned to him where he stands */
  const picture = async (label: string, note: string, distance = 2.4) => {
    const at = keeperAt(),
      me = G.player.pos;
    G.player.facing = Math.atan2(at.x - me.x, at.z - me.z);
    moments.push(lab.picture(label, ['back', 'left'], [note], { at, distance }));
  };

  /** how far each of his hands is from where it was sent (cm), or 'free' */
  const handsOff = (): string => {
    const at: [Vec3, Vec3] = [new Vec3(), new Vec3()],
      b = tv.body();
    keeper.hands(at);
    // (a hand gripping what the other holds is sent to where that thing is, not where it was asked to be)
    const goalOf = (goal: HandGoal) =>
      goal.on ? goal.on.thing.localToWorld(new Vec3(0, goal.on.along, 0)) : goal.at;
    // (a fist round a thing seats that thing's grip on its goal: the thing measured there, not the fist's point)
    const handAt = (goal: HandGoal, i: number) => (goal.held ? goal.held.getWorldPosition(new Vec3()) : at[i]);
    const off = (goal: HandGoal | null, i: number) =>
      goal ? `${(handAt(goal, i).distanceTo(goalOf(goal)) * 100).toFixed(1)} cm` : 'free';
    return `left hand ${off(b.left, 0)} from its goal, right ${off(b.right, 1)}`;
  };

  const him = villageObject('keeper')!;
  const standAtBar = () => stand(lab, him.stand, Math.atan2(him.at[0] - him.stand[0], him.at[1] - him.stand[1]));
  // (put there with no frame stepped, as a measure reading each frame needs: `stand` settles him over frames unread)
  const putAtBar = (): void => {
    G.player.walkTo = null;
    G.player.place(
      new Vec3(him.stand[0], groundHeight(him.stand[0], him.stand[1]), him.stand[1]),
      Math.atan2(him.at[0] - him.stand[0], him.at[1] - him.stand[1])
    );
  };
  const eyesCase = async (hideMug = false): Promise<void> => {
    await standAtBar();
    watch.forget();
    moments.push(
      ...(await throughTheEyes(
        lab,
        {
          frames,
          drinkShare,
          tv,
          keeper: him,
          hideMug,
          serve: () => room.serveAle?.(G.player),
          take: () => takeMug(lab, tv, waitingMug(tv), watched),
          drink: async () => (await frames(CHOICE_IN, choosingAle)) >= 0 && (await pickAle(lab, 'drink', watched)),
        },
        lines,
        problems
      ))
    );
    watch.forget();
  };
  /** E on Bertram with a mug in hand, from above (heroTalkE.ts), the hero left where he stood */
  const talkECase = async (): Promise<void> => {
    await viewWatched('top');
    await standAtBar();
    watch.forget();
    const canary = !!options.canary,
      myId = tavernLink.self() || 'me';
    const e = await talkE({ tv, keeper, run: watched, frames, drinkShare, myId, canary });
    lines.push(...e.lines);
    const tooMuch = (problem: string) => problem.includes('drank the ale too');
    if (canary && !e.problems.some(tooMuch))
      problems.push('talk E canary: one E that talks and drinks went unseen');
    problems.push(...e.problems.filter(problem => !canary || !tooMuch(problem)));
    watch.forget();
  };
  const costCase = async (): Promise<void> => {
    await viewWatched('third');
    await standAtBar();
    lines.push(poseTimes.said(), drawsSaid(lab, tv, keeper, problems));
    watch.forget();
  };
  const checkPipelines = (): void => {
    const compiled = PIPELINES.made - before;
    lines.push(`engine pipelines requested since tavern entry: ${compiled}`);
    if (compiled) problems.push(`${compiled} engine pipelines requested since tavern entry`);
  };
  if (options.parts) {
    // (a return visit's talk, as in the whole day: his first is a welcome of 21 s, its card up over the parts after it)
    (G.profile.talk ??= {}).keeper = { visits: 1, heard: ['start'] };
    if (options.parts.includes('cost')) await costCase();
    // (the turn back before any part that serves the hero: a hero given his ale no longer calls him to the bar, and he
    // walked on to the hearth)
    if (options.parts.includes('turnback')) {
      // (turned back as he walks, read as in his day, with the day's watch of his gait, hands and the furniture)
      await stand(lab, BY_DOOR, Math.PI / 2);
      watch.forget();
      watch.furniture.sweepAsked = false;
      if (options.canary) KEEPER_TURNS.arcBack = true;
      try {
        const { turnBack } = await import('./keeperTurnBack');
        const turned = await turnBack(() => frames(1).then(() => undefined), tv, keeper, putAtBar);
        await frames(120);
        lines.push(...turned.lines, watch.gait.said(), watch.hands.said(), watch.furniture.said());
        problems.push(
          ...turned.problems,
          ...watch.gait.problems(),
          ...watch.hands.problems(),
          ...watch.furniture.problems()
        );
      } finally {
        KEEPER_TURNS.arcBack = false;
      }
    }
    if (options.parts.includes('eyes')) await eyesCase(options.canary);
    if (options.parts.includes('talke')) await talkECase();
    if (options.parts.includes('seated')) {
      const beforeSit = SIT_FREE.drink;
      const startProblems = problems.length;
      try {
        if (options.canary) SIT_FREE.drink = false;
        await seatedCases();
      } finally {
        SIT_FREE.drink = beforeSit;
      }
      if (options.canary) {
        const found = problems.splice(startProblems);
        const rim = found.filter(problem => problem.includes('the rim stood'));
        problems.push(
          ...found.filter(problem => !rim.includes(problem) && !problem.includes('the mug was out of view'))
        );
        if (!rim.length) problems.push('seated canary: a resting drinking hand went unseen');
        else lines.push('seated canary: caught the drinking hand resting on the thigh');
      }
    }
    // (his hands as he serves and is called back to the bar in these, as in
    // the whole day: the fastest one moved was there)
    if (!options.canary && (['eyes', 'talke', 'seated'] as const).some(part => options.parts!.includes(part))) {
      lines.push(watch.hands.said());
      problems.push(...watch.hands.problems());
    }
    if (options.parts.includes('touch')) {
      await viewAs(lab, 'top');
      await standAtBar();
      const touch = await tavernTouch(lab, tv, options.canary, moments);
      lines.push(touch.text);
      problems.push(...touch.problems);
    }
    checkPipelines();
    if (options.parts.includes('broomback')) {
      // (his rounds with the broom, read every frame, each the other way round from the last, his walk back round the
      // small table; the canary's the old route: swept down and back past the table's stool, straight home, one way)
      await stand(lab, BY_DOOR, Math.PI / 2);
      watch.forget();
      if (options.canary) KEEPER_ROUTES.oneWay = true;
      try {
        const { broomBack } = await import('./keeperBroomBack');
        // (each round read by the day's watch of the furniture too: sweeping, 30 cm from every stool, round 8; the
        // day itself leaves the sweep 1.5 s in)
        const back = await broomBack(lab, tv, keeper, () => frames(1).then(() => undefined), watch.furniture);
        lines.push(...back.lines);
        moments.push(...back.moments);
        if (options.canary) {
          // (the old route: every round one way, and him or his broom into the small table's stool)
          const same = (problem: string) => problem.includes('both went');
          const touched = (problem: string) => problem.includes('from the stool at 0.92, 0.22');
          if (back.problems.some(same)) lines.push('broomback canary: caught his rounds going the same way');
          else problems.push('broomback canary: his rounds the same way went unseen');
          if (back.problems.some(touched)) lines.push("broomback canary: caught him in the small table's stool");
          else problems.push("broomback canary: the old route into the small table's stool went unseen");
          const caught = (problem: string) => same(problem) || problem.includes('stool');
          problems.push(...back.problems.filter(problem => !caught(problem)));
        } else problems.push(...back.problems);
      } finally {
        KEEPER_ROUTES.oneWay = false;
      }
    }
    if (options.parts.includes('tasks')) {
      await stand(lab, BY_DOOR, Math.PI / 2);
      watch.forget();
      const found = await tasksRead(watch, tv, frames, !!options.canary);
      lines.push(...found.lines);
      problems.push(...found.problems);
    }
    if (options.parts.includes('sweepoff')) {
      await stand(lab, BY_DOOR, Math.PI / 2);
      const { sweepsOff } = await import('./keeperSweepOff');
      const off = await sweepsOff(
        tv,
        {
          frames: (most, done) => frames(most, done),
          forget: () => watch.forget(),
          said: () => [
            watch.limbs.said(),
            watch.gait.said(),
            watch.hands.said(),
            watch.choreHands.said(),
            watch.tools.said(),
          ],
          problems: () => [
            ...watch.limbs.problems(),
            ...watch.gait.problems(),
            ...watch.hands.problems(),
            ...watch.turnWait.problems(),
            ...watch.choreHands.sweepProblems(),
            ...watch.tools.problems(),
          ],
        },
        options.canary
      );
      lines.push(...off.lines);
      problems.push(...off.problems);
    }
    if (options.parts.includes('hops')) {
      await stand(lab, BY_DOOR, Math.PI / 2);
      KEEPER_TURNS.pause = options.canary;
      try {
        const hops = await keeperHops(tv, frames, () => watch.forget());
        lines.push(...hops.lines);
        const paused = (p: string) => p.startsWith('hops: paused mid-turn');
        if (options.canary && !hops.problems.some(paused))
          problems.push('hops: missed the pause before finishing a pivot');
        problems.push(...hops.problems.filter(p => !options.canary || !paused(p)));
      } finally {
        KEEPER_TURNS.pause = false;
      }
      const round = await roundTheBar(
        tv,
        async (most, done) => {
          await frames(most, done);
        },
        !!options.canary
      );
      lines.push(...round.lines);
      problems.push(...round.problems);
    }
    if (options.parts.includes('ways')) {
      // (his walks with a hero in his way, read by the day's watch: in a minute, where the day takes seven)
      await stand(lab, BY_DOOR, Math.PI / 2);
      watch.forget();
      watch.furniture.sweepAsked = false;
      const stuck = await stuckRuns(
        tv,
        watched,
        () => builtRoom('tavern').group,
        () => watch.forget(),
        options.canary
      );
      lines.push(...stuck.lines, watch.gait.said(), watch.hands.said(), watch.furniture.said());
      problems.push(
        ...stuck.problems,
        ...watch.gait.problems(),
        ...watch.hands.problems(),
        ...watch.furniture.problems()
      );
    }
    if (options.parts.includes('pickups')) {
      // (a dirty mug at every spot round every table, his body read against every bench and stool; the canary keeps
      // him off a bench by the one circle round its middle again, as he stood in its length, Kenneth's round 9)
      await stand(lab, BY_DOOR, Math.PI / 2);
      watch.forget();
      if (options.canary) {
        KEEPER_PICKUP.benchMiddles = true;
        KEEPER_PICKUP.braceFist = true;
      }
      try {
        const { pickups } = await import('./keeperPickups');
        const picked = await pickups(
          lab,
          tv,
          keeper,
          () => frames(1).then(() => undefined),
          () => watch.forget(),
          options.scenarios
        );
        lines.push(...picked.lines);
        moments.push(...picked.moments);
        if (options.canary) {
          const planted = (problem: string) =>
            problem.includes('his planted hand') || problem.includes('going to the mug together');
          const inBench = picked.problems.some(problem => problem.includes('into the bench'));
          const fist = picked.problems.some(planted);
          if (inBench) lines.push('pickups canary: caught him standing in a bench');
          if (fist) lines.push('pickups canary: caught his braced fist beside the reaching hand');
          problems.push(
            ...picked.problems.filter(problem => !problem.includes('into the bench') && !planted(problem))
          );
          if (!inBench) problems.push("pickups canary: his stand in a bench's length went unseen");
          if (!fist) problems.push('pickups canary: his braced fist beside the reaching hand went unseen');
        } else problems.push(...picked.problems);
      } finally {
        KEEPER_PICKUP.benchMiddles = false;
        KEEPER_PICKUP.braceFist = false;
      }
    }
    if (options.parts.includes('boost')) {
      const boost = await boostThroughRun(lab, options.canary);
      lines.push(boost.text);
      problems.push(...boost.problems);
    }
    return { text: lines.join('\n'), problems, moments };
  }

  // --- his tasks, the hero by the door ---
  await stand(lab, BY_DOOR, Math.PI / 2);
  watch.forget();
  for (const [task, work] of TASKS) {
    tv.setTask(task);
    // (all he did on the way to it, for one he never came to)
    const did: string[] = [];
    let waited = 0;
    const took = await frames(TASK_IN, () => {
      const { job, step, where } = tv.doing();
      const now = `${job}: ${step}`;
      if (!did.length || !did[did.length - 1].endsWith(now)) {
        did.push(
          `${(waited / 60).toFixed(1)} s ${where.slice(
            where.indexOf('] at ') + 2,
            where.indexOf(' facing', where.indexOf('] at '))
          )} ${now}`
        );
      }
      waited++;
      return step === work;
    });
    if (took < 0) lines.push(`  he did instead: ${did.join(' > ')}`);
    lines.push(`task ${task}: at its work in ${took < 0 ? 'never' : `${(took / 60).toFixed(1)} s`}`);
    if (took < 0) {
      problems.push(`he never got to ${work} (doing ${tv.doing().job}: ${tv.doing().step}, ${tv.doing().where})`);
      continue;
    }
    await frames(90);
    lines.push(`  ${work}: ${handsOff()}`);
    await picture(`task-${task}`, `the keeper, ${work}`, task === 'stoke' ? 3 : 2.6);
  }

  // --- turned back as he walks: sent to the hearth, called back to the tap (round 9) ---
  const { turnBack } = await import('./keeperTurnBack');
  // (the canary's arc planted alone: with his stops at each bend planted too, he stopped and turned and walked no arc)
  if (options.canary) {
    plant(false);
    KEEPER_TURNS.arcBack = true;
  }
  const turned = await turnBack(() => frames(1).then(() => undefined), tv, keeper, putAtBar);
  if (options.canary) plant(true);
  lines.push(...turned.lines);
  problems.push(...turned.problems);

  // --- the hero at the bar: he comes to the tap ---
  await standAtBar();
  watch.forget();
  const came = await frames(TASK_IN, () => tv.doing().step === 'attend');
  lines.push(`a hero at the bar: he came to the tap in ${came < 0 ? 'never' : `${(came / 60).toFixed(1)} s`}`);
  if (came < 0)
    problems.push(`a hero at the bar, he never came to the tap (doing ${tv.doing().job}: ${tv.doing().step})`);
  const roomDraws = drawsSaid(lab, tv, keeper, problems);

  // --- talked to by E: the card up within the window, a free beer its first reply ---
  // (a return visit's talk: the first one's, and its 21 s film, are keeperwelcome's)
  (G.profile.talk ??= {}).keeper = { visits: 1, heard: ['start'] };
  await useByE(lab, him, problems);
  watch.forget();
  await frames(SETTLE);
  // (the replies up with the card: ui/screens/talk/talk.ts)
  if ((await frames(TALK_READ, () => talkAnswerable())) < 0) problems.push("the keeper's lines never all showed");
  const card = document.getElementById('talk')!;
  if (card.classList.contains('hidden')) problems.push('E at the keeper opened no talk');
  await lab.step(3);
  const box = boxOf(card.querySelector('.tk-box')!);
  if (box.left < -1 || box.top < -1 || box.right > innerWidth + 1 || box.bottom > innerHeight + 1)
    problems.push('the talk card leaves the window');
  const first = card.querySelector('.tk-reply')?.textContent ?? '';
  if (!/\bale\b/i.test(first)) problems.push(`the keeper's first reply offers no ale: "${first}"`);
  moments.push(await lab.screen('tavern-talk'));

  // --- the beer asked for: a clean mug taken (empty), filled, slid across; the hero takes it up ---
  const pace = ALE_DRINK.pace;
  if (options.canary) ALE_DRINK.pace = 1;
  try {
    const clean = tv.mugs.counts().clean;
    await lab.step(1, () => ({ keys: ['1'] }));
    watch.forget();
    let taken = -1,
      emptyTaken = true;
    const pictured = new Set<string>();
    const served = await frames(SERVE_IN, () => {
      const inHand = tv.mugs.mugs.find(m => m.place.at === 'keeper');
      if (inHand && taken < 0) {
        taken = inHand.id;
        emptyTaken = inHand.full === 0;
      }
      const s = tv.doing().step;
      if (['take', 'pour', 'slide'].includes(s) && !pictured.has(s)) pictured.add(s);
      return waitingMug(tv) >= 0;
    });
    lines.push(
      `served: a mug of ${clean} clean taken (${taken}, ${emptyTaken ? 'empty' : 'NOT empty'}), waiting on the bar ` +
      `${served < 0 ? 'never' : `${(served / 60).toFixed(2)} s`} after he asked`
    );
    if (served >= 0) await mugWaitsAndIsChosen();
    if (taken < 0) problems.push('the beer asked for, he took no mug off the back counter');
    if (!emptyTaken) problems.push('the mug he took was full before he poured');
    if (served < 0)
      return {
        text: lines.join('\n'),
        problems: [...problems, `the hero never drank (doing ${tv.doing().job}: ${tv.doing().step})`],
        moments,
      };

    // --- the drink: walked at half his pace with W held, the mug at his lips through each swallow ---
    const from = G.player.pos.clone();
    // (timed from where his choice let it go on: the drink's share before it was held at the lift)
    const startShare = Math.max(0, drinkShare()),
      drinkLong = ALE.castTime * (1 - startShare);
    let moved = 0,
      worstRim = 0,
      mostTilt = 0,
      f = 0,
      fastest = 0;
    const was = G.player.pos.clone();
    const tilts: number[] = [],
      gulps = [...ALE_BEATS.gulps],
      shots = [...PICTURED];
    while (drinkShare() >= 0 && f < 600) {
      // (walked out and back again, so he sets it down at the bar he drank by)
      await lab.step(1, () => (f < HELD_W ? { keys: ['w'] } : f < 2 * HELD_W ? { keys: ['s'] } : { keys: [] }));
      watch.read();
      f++;
      const k = drinkShare();
      if (k < 0) break;
      moved = Math.max(moved, G.player.pos.distanceTo(from));
      // (his pace the fastest he went a frame while W was held, as a share of his own: read over a stretch, it took in
      // his walking into a stool by the bar and stopping there)
      if (f <= HELD_W) fastest = Math.max(fastest, G.player.pos.distanceTo(was) * 60);
      was.copy(G.player.pos);
      const mug = mugInHand();
      if (mug.shown && k > 0.2 && k < 0.75) mostTilt = Math.max(mostTilt, mug.tilt);
      if (gulps.length && k >= gulps[0]) {
        gulps.shift();
        if (!mug.shown || !mug.flaskHidden) {
          problems.push(`at the ${(k * 100).toFixed(0)}% swallow, the mug did not replace the flask in his hand`);
        }
        worstRim = Math.max(worstRim, mug.rimOff);
        tilts.push(mug.tilt);
        lines.push(
          `swallow at ${(k * 100).toFixed(0)}%: the rim ${
            (mug.rimOff * 100).toFixed(1)
          } cm from his lower lip, tipped ${
            mug.tilt.toFixed(0)
          }° from upright`
        );
      }
      if (shots.length && k >= shots[0]) {
        const share = shots.shift()!;
        moments.push(
          lab.picture(
            `drink-${Math.round(share * 100)}`,
            ['left', 'front'],
            [`${Math.round(share * 100)}% of the drink`],
            { focus: 'head', distance: 2.1 }
          )
        );
      }
    }
    const share = fastest / G.player.stats.moveSpeed;
    lines.push(
      `drink: ${(f / 60).toFixed(2)} s, walked at ${share.toFixed(2)} of his pace with W held (` +
      `${(moved * 100).toFixed(0)} cm), the mug tipped at most ${mostTilt.toFixed(0)}°`
    );
    if (Math.abs(f / 60 - drinkLong) > 0.1)
      problems.push(`the drink took ${(f / 60).toFixed(2)} s from its choice, not ${drinkLong.toFixed(2)}`);
    if (Math.abs(share - ALE_DRINK_PACE) > PACE_SLACK)
      problems.push(`he walked at ${share.toFixed(2)} of his pace while drinking, W held, not ${ALE_DRINK_PACE}`);
    if (worstRim > RIM_NEAR)
      problems.push(`the rim stood ${(worstRim * 100).toFixed(1)} cm from his lower lip at a swallow`);
    if (mostTilt > MOST_TILT)
      problems.push(`the mug tipped ${mostTilt.toFixed(0)}° from upright, past ${MOST_TILT}`);
    if (gulps.length) problems.push(`the drink never reached its last ${gulps.length} swallow(s)`);
    if (tilts.some((t, i) => i > 0 && t <= tilts[i - 1]))
      problems.push(`the swallows' tilts don't grow: ${tilts.map(t => t.toFixed(0)).join(', ')}`);

    // --- set down on the bar; cleared, washed, dried, stood back with the clean ones ---
    await frames(3);
    const down = taken >= 0 ? tv.mugs.get(taken) : undefined;
    lines.push(`set down: mug ${taken} ${down?.place.at ?? 'nowhere'}${down?.dirty ? ', dirty' : ''}`);
    if (!down || down.place.at !== 'bar' || !down.dirty)
      problems.push(`the empty mug wasn't set down dirty on the bar (${down?.place.at})`);
    if (taken < 0) return { text: lines.join('\n'), problems, moments };
    moments.push(
      lab.picture('set-down', ['left'], ['the empty mug set down on the bar'], {
        at: tv.mugAt(taken),
        distance: 1.6,
      })
    );
    const seen = new Set<string>();
    // (his steps on the way, each with when it began: where a clear's time goes)
    const steps: string[] = [];
    let stepWas = '',
      clearFor = 0;
    const back = await frames(CLEAR_IN, () => {
      const s = tv.doing().step,
        now = `${tv.doing().job}: ${s} (${tv
          .doing()
          .foot.replace(/,.*/, '')
          .replace(/ \d+%.*/, '')})`;
      if (now !== stepWas) steps.push(`${(clearFor / 60).toFixed(1)} s ${now}`);
      stepWas = now;
      clearFor++;
      if (['collect', 'wash', 'dry', 'shelve'].includes(s)) seen.add(s);
      return tv.mugs.get(taken).place.at === 'shelf' && !tv.mugs.get(taken).dirty;
    });
    lines.push(
      `cleared: ${[...seen].join(', ')}; back on the shelf ${back < 0 ? 'never' : `in ${(back / 60).toFixed(1)} s`} (${
        steps.join('; ')
      })`
    );
    if (back < 0)
      problems.push(
        `the mug never came back to the shelf (doing ${tv.doing().job}: ${tv.doing().step}, ${tv.doing().where})`
      );
    for (const s of ['collect', 'wash', 'dry', 'shelve'])
      if (!seen.has(s)) problems.push(`clearing it, he never did ${s}`);

    // --- running out: every mug left dirty, another asked for: one washed first, then served ---
    // (spread along the bar's length, its ends kept clear, however many mugs there are)
    const apart = (BAR.to - BAR.from - 0.6) / (MUG_COUNT - 1);
    for (const m of tv.mugs.mugs)
      tv.mugs.move(
        m.id,
        { at: 'bar', x: BAR.x - 0.1, z: BAR.from + 0.3 + m.id * apart },
        { full: 0.03, dirty: true }
      );
    watch.forget();
    const order: string[] = [];
    room.serveAle?.(G.player);
    const waited = await frames(CLEAR_IN, () => {
      const s = tv.doing().step;
      if (order[order.length - 1] !== s && ['collect', 'wash', 'dry', 'pour', 'slide'].includes(s)) order.push(s);
      return waitingMug(tv) >= 0;
    });
    const again = waited >= 0 && (await takeAndDrink()) ? waited : -1;
    lines.push(
      `out of clean mugs: ${order.join(' > ')}; served ${again < 0 ? 'never' : `in ${(again / 60).toFixed(1)} s`}`
    );
    if (again < 0) problems.push('with every mug dirty, he never served');
    if (order.indexOf('wash') < 0 || order.indexOf('pour') < order.indexOf('wash'))
      problems.push(`with every mug dirty he didn't wash one before pouring: ${order.join(' > ')}`);
    await frames(600, () => drinkShare() < 0);
    // (his mugs all back on the shelf first: he clears what's left about)
    // (every dirty mug drawn in, washed, dried and shelved one after another, about 15 s each)
    // (the tub as he washes in it, from the bar's front in the player's three views: open, its water seen, Kenneth's
    // round 4)
    if ((await frames(CLEAR_IN, () => tv.doing().step === 'wash')) >= 0) {
      G.player.walkTo = null;
      G.player.place(room.group.localToWorld(new Vec3(BAR.x - BAR.half - 0.45, 0, TUB.z)), Math.PI / 2);
      await frames(40);
      // (the whole screen as the player sees it, the room across it: a
      // tile cut round the hero left the tub off its side)
      await viewWatched('top');
      moments.push(
        await lab.screen('tub-washing-top', ['the tub as he washes a mug in it, from above: open, its water seen'])
      );
      await viewWatched('third');
      moments.push(
        await lab.screen('tub-washing-third', ["the tub as he washes, over the shoulder from the bar's front"])
      );
      watch.forget();
    } else problems.push('he never washed a mug to picture the tub');
    const cleared = await frames(
      CLEAR_IN * MUG_COUNT,
      () => tv.mugs.counts().clean === MUG_COUNT && !tv.mugs.mugs.some(m => m.place.at === 'keeper')
    );
    const where = tv.mugs.mugs.map(m => `${m.id}:${m.place.at}${m.dirty ? '*' : ''}`).join(' ');
    if (cleared < 0)
      problems.push(
        `his mugs never all came back to the shelf (${where}; he was at ${tv.doing().job}: ${tv.doing().step})`
      );

    // --- sat on a bar stool: asked from it, the mug taken up by E and drunk, sat all the while (note 11) ---
    // (from above first: the eyes' case after holds the view's heading on the keeper alone, and come into the eyes from
    // above its pitch left the bar below the frame)
    await seatedCases();
    // --- every mug out in heroes' hands: none served until one comes back ---
    // (his own hands empty first: a mug moved out of his hand as he carried it, he took it up again)
    await frames(CLEAR_IN, () => !tv.mugs.mugs.some(m => m.place.at === 'keeper'));
    for (const m of tv.mugs.mugs) tv.mugs.move(m.id, { at: 'hero', who: 'elsewhere' }, { full: 1, dirty: false });
    watch.forget();
    room.serveAle?.(G.player);
    const none = await frames(240, () => tv.mugs.mugs.some(m => m.place.at === 'keeper'));
    lines.push(`every mug out: ${none < 0 ? 'none taken in 4 s' : `one taken at ${none} frames`}`);
    if (none >= 0) problems.push('with every mug out, he took one anyway');
    tv.mugs.move(0, { at: 'bar', x: BAR.x - 0.1, z: -1.2 }, { full: 0.03, dirty: true });
    watch.forget();
    const fetched = await frames(TASK_IN, () => tv.mugs.get(0).place.at === 'keeper');
    lines.push(`one come back: ${fetched < 0 ? 'never taken up' : `taken up in ${(fetched / 60).toFixed(1)} s`}`);
    if (fetched < 0) problems.push('a mug come back, he never went for it');
  } finally {
    ALE_DRINK.pace = pace;
  }

  // --- through the eyes: the talk, the slide, the drink and the set-down as a player in first person sees them
  // (tavernEyes.ts), every mug not in his hand stood back on the shelf first ---
  // (his hands empty first: washing the mug come back, he served the beer after the case's wait for it)
  await frames(CLEAR_IN, () => !tv.mugs.mugs.some(m => m.place.at === 'keeper'));
  for (const m of tv.mugs.mugs)
    if (m.place.at !== 'keeper') tv.mugs.move(m.id, { at: 'shelf', slot: m.id }, { full: 0, dirty: false });
  await eyesCase();
  await talkECase();

  // --- the tub's water from above (`tubSeen.ts`), the cask wiped (`keeperChoreHands.ts`), a mug left at every table's
  // sides (`keeperTableCollect.ts`), put down by every top (`heroPutDown.ts`), E with a mug in hand on a stool
  // (`heroStoolE.ts`), and his day with a hero in his way
  // (`keeperStuck.ts`); each canary set for its own part alone ---
  {
    const canary = !!options.canary;
    const forget = () => watch.forget();
    const roomOf = () => builtRoom('tavern').group;
    const myId = tavernLink.self() || 'me';
    await viewWatched('top');
    const tub = await tubSeen(lab, tv, watched, canary);
    lines.push(...tub.lines);
    problems.push(...tub.problems);
    moments.push(...tub.moments);
    watch.forget();
    // (the hero out of the bar's reach while the keeper works, by the door)
    await stand(lab, [0.3, 2.9], Math.PI / 2);
    watch.forget();
    // (each of his tasks whole, whatever his own day had come to: `keeperTasksWhole.ts`)
    const whole = await tasksWhole(tv, frames, [...ROOM_TASKS, ...QUIET_TASKS]);
    lines.push(...whole.lines);
    problems.push(...whole.problems);
    // (his feet over the same short hops and turns every time, from rest: `keeperHops.ts`)
    const hops = await keeperHops(tv, frames, forget);
    lines.push(...hops.lines);
    problems.push(...hops.problems);
    // (his longest way round, never given up as he walks it: `keeperRoundBar.ts`)
    const round = await roundTheBar(
      tv,
      async (most, done) => {
        await frames(most, done);
      },
      canary
    );
    lines.push(...round.lines);
    problems.push(...round.problems);
    // (a served hero at the bar calls him no longer, a talk opened does: `keeperBarCall.ts`)
    KEEPER_CALLS.servedCalls = canary;
    const calls = await barCalls(tv, watched, null, canary).finally(() => {
      KEEPER_CALLS.servedCalls = KEEPER_CALLS.talkUnheard = false;
    });
    lines.push(...calls.lines);
    problems.push(...calls.problems);
    await stand(lab, [0.3, 2.9], Math.PI / 2);
    watch.forget();
    KEEPER_PICKUP.intoTable = canary;
    const picked = await tablePickups(tv, frames, forget, CLEAR_IN).finally(() => {
      KEEPER_PICKUP.intoTable = false;
    });
    lines.push(...picked.lines);
    problems.push(...picked.problems);
    KEEPER_TAKE.toCounter = canary;
    const down = await putDowns(tv, watched, frames, forget, roomOf, myId).finally(() => {
      KEEPER_TAKE.toCounter = false;
    });
    lines.push(...down.lines);
    problems.push(...down.problems);
    KEEPER_TAKE.bothE = canary;
    const e = await ePriority(tv, watched, frames, forget, roomOf, myId, drinkShare).finally(() => {
      KEEPER_TAKE.bothE = false;
    });
    lines.push(...e.lines);
    problems.push(...e.problems);
    const stuck = await stuckRuns(tv, watched, roomOf, forget, canary);
    lines.push(...stuck.lines);
    problems.push(...stuck.problems);
    // (the canary's problems of these parts said as lines too: a canary
    // run's problems are only its plants caught or missed)
    if (canary)
      lines.push(
        ...[tub, whole, picked, down, e, stuck].flatMap(part => part.problems.map(problem => `(canary) ${problem}`))
      );
    // (settled back at his stand before the ways of taking it: put back after the wall, he was still on his way; and
    // a frame between two steps is no stand: taken for one, he was still out by the bar's end as a mug was asked for,
    // and not back with it in the time given, round 8)
    const atStand = () => {
      const at = keeper.root.position,
        near = Math.hypot(at.x - PLACES.tap.x, at.z - PLACES.tap.z) < STAND_NEAR;
      return tv.doing().job === 'attend' || (near && !tv.doing().walking);
    };
    await frames(CLEAR_IN, atStand);
  }

  // --- every way of taking it up, a walk with it and the door (round 4); last, as it leaves the tavern ---
  const taken = await takeWays(lab, tv, watched, frames, !!options.canary, viewWatched, () => watch.forget());
  lines.push(...taken.lines);
  problems.push(...taken.problems);

  // --- what held every frame ---
  lines.push(...watch.said());
  problems.push(...watch.problems());
  const ways = plannedWays(tv, room.seats);
  lines.push(...ways.lines);
  problems.push(...ways.problems);
  lines.push(poseTimes.said(), roomDraws);
  const boost = boostRead(lifeBase);
  lines.push(...boost.lines);
  problems.push(...boost.problems);
  lines.push(...watch.trail.faults);
  if (tv.doing().jumped) lines.push(`his place jumped: ${tv.doing().jumped}`);
  if (crossedShot) moments.push(crossedShot);
  checkPipelines();
  if (options.canary) {
    plant(false);
    const missed = CANARIES.filter(([, said]) => !problems.some(p => p.includes(said))).map(
      ([plant]) => `canary: ${plant} went unseen`
    );
    return { text: lines.join('\n'), problems: missed, moments };
  }
  return { text: lines.join('\n'), problems, moments };
}
