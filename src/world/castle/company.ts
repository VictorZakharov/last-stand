// The castle's folk going about their day, in the ward and in the keep alike (data/castle.ts, data/castleKeep.ts: who's
// where and their rounds): each walks from stop to stop of their round and does there what they do, looks up as the hero
// comes by, stops for him, and turns to him as they're talked to. Their heads are made in workers, begun as he nears the
// place (ahead.ts). The opening bar stays up until the last body and interaction are in place.
import { HERO_RADIUS } from '../../data/balance';
import {
  FOLK_NOW, FOLK_THERE, INNER_WATCH, KEEP_DOOR, PLACES, TALK_FROM, type CastleFolk, type CastleSpeaker, type Hand, type Livery, type Stop,
} from '../../data/castle';
import { duty, supperSpot, type Duty } from '../../data/castleHours';
import { COURT, FRONT, FRONT_FOOT, KEEP_FLOOR, STEP } from '../../data/castlePlan';
import { Box3, Color, Frustum, Mat4, Node, Vec3 } from '../../engine/api/index.ts';
import { particles } from '../../fx/particles';
import { hourNow } from '../../game/clock';
import { weather } from '../../game/weatherState';
import { G } from '../../state';
import type { Obstacle } from '../../types';
import { clamp, damp, rand } from '../../util';
import { groundHeight, onStorey, standsAloft, upperFloor } from '../ground';
import { visitor } from './visitor';
import { keepApart } from '../rooms';
import { wayTo } from '../walkPath';
import { BOW, equip, SPEAR, struck, type Carry } from './acts';
import { Bread } from './bread';
import { falconHeld, FIST, Jess, offerReward } from './fist';
import { folkSteps, type Body, type Doing } from './folk';
import { caravanRound } from './bayQueue';
import { passingLoad } from './passWatch';
import { waterLane, waterWait } from './freightTraffic';
import { GalleryService } from './galleryService';
import { GalleryTreads } from './galleryTreads';
import { onGallery } from './stairFade';
import { stairTurn } from './stairTurn';
import { FOOT, LANDING as HALF_LANDING } from './sweepLine';
import { ARCHERS_POST, postOf } from './outfit';
import { brushReach, inspectBrush, padReach, toolReach, usingBrush } from './groom';
import { HALL_STEP, type HallDoor } from './hallDoor';
import { handwork, PalmTurn, strokeHorse } from './handwork';
import type { Horse } from './horse';
import { Kettle } from './kettle';
import { BeltCheck } from './keys';
import { mealAt } from './kitchenIssue';
import { Linen } from './linen';
import type { CastleMats } from './mats';
import { Orders } from './orders';
import { porterFooting } from './porterFooting';
import { Register } from './register';
import { Routine } from './routine';
import { DoorWatch, Sentry, watchTurn, type Passage } from './sentry';
import { HallService, NAPKIN, PITCHER } from './serving';
import { SwordWork } from './swordWork';
import { shelterRoute } from './stormCover';
import { StoresBook } from './storesBook';
import { castleBodies, castleHeads, castleTalk } from './talking';
import { ToolRest } from './toolRest';
import { APPROACH, FORK, RACK } from './toolStations';
import { wetSteps } from './wetSteps';
import { Treads } from './treads';
import { FOOT_Z } from './wardQueue';
import { wardTalk } from './wardTalk';
import { YOKE } from './yoke';
import { WaterRun } from './waterRun';
import { yokeTraffic } from './yokeTraffic';

/** What they stand in: their place's group, its materials and what a body is kept off. */
export interface Built {
  group: Node;
  mats: CastleMats;
  obstacles: Obstacle[];
  swing?: (open: number) => void;
  hallDoor?: HallDoor;
  storey?: Node;
  /** The upper rooms and cellars both use the whole room as their storey. */
  floorId?: 'castleHigh' | 'castleCellars';
  horses?: Horse[];
  dough?: Node;
  linen?: Node;
  /** the height of the ground they walk, where it isn't level at 0 (the ward's: data/castlePlan.ts `groundAt`) */
  floorAt?: (x: number, z: number) => number;
}
/** One who keeps the walls: his body, and whether his watch is on. */
export interface Raised { body: Body; second: boolean }
/** building that gives the frame back between its steps, and what it waits for */
export type Seating<T = void> = Generator<void | PromiseLike<unknown>, T, undefined>;

/** how fast they walk (m/s), how quickly they set off and stop, and how quickly they turn (per s) */
const PACE = { walk: 0.95, ease: 5, turn: 5 };
const tendingHorse = ({ action }: Routine) => action === 'pat' || action === 'bridle' || action === 'feed';
/** one of them stands for the hero this far ahead of them, looks up at him from this far, and one who's talked to waits
 *  for him within this (m) */
const HERO = { stops: 1.05, looked: 5, waits: 2.4 };
/** how high off the ground the hero's face is (m) */
const FACE = 1.6;
const LANDING: Stop = { at: KEEP_DOOR.stand, facing: 0, deed: 'stand', secs: Infinity };
// Finish the turn on level paving so each boot can land squarely on a tread.
const STAIR_FOOT: Stop = { at: [0, FOOT_Z], facing: 0, deed: 'stand', secs: 0 };
const SPARK = { from: new Color(0xffd890), to: new Color(0xff5a10) };

/** the hero's place in theirs, on the floor (told by `Company.update`) */
const heroAt = new Vec3();
const watchView = new Frustum(), watchMatrix = new Mat4(), watchBox = new Box3();

/** Include the bow, spear and the space a turn of the camera can uncover. */
function watchInView({ x, y, z }: Vec3): boolean {
  watchBox.min.set(x - 2, y - 1, z - 2);
  watchBox.max.set(x + 2, y + 4, z + 2);
  return watchView.intersectsBox(watchBox);
}

/** where he truly stands, for the beasts: `heroAt` is moved off by each floor's folk in turn */
const heroStands = new Vec3();
// Lift the free forearm before turning in to the desk. Otherwise the
// first writing frame sweeps the fingertips through the front moulding.
// Keep the thumb outside the two brass studs on Isolde's left hip.
const aboveDesk = new Vec3(0.332, 1.09, 0.11), aboveSeal = new Vec3(-0.29, 1.08, 0.11);

/** the way from `from` to `to`, wrapped (rad) */
const between = (from: number, to: number): number => Math.atan2(Math.sin(to - from), Math.cos(to - from));

/** Both jobs are on the west gallery. Use its sweep in both directions
 * even when the grid estimates a shorter path across the musicians' rail. */
function westWay(x: number, z: number, tx: number, tz: number, floor: number) {
  const upper = upperFloor();
  if (!upper || standsAloft() === !!floor) return wayTo(x, z, tx, tz, HERO_RADIUS, floor);
  const flight = floor ? upper.stair : [...upper.stair].reverse();
  const [ax, az] = flight[0], [bx, bz] = flight[flight.length - 1];
  // Their shoulders fit between the west rail and the chimney. The
  // armed hero's wider grid routed Nell around the far side of the hall.
  const shoulders = 0.32;
  const before = wayTo(x, z, ax, az, floor ? HERO_RADIUS : shoulders, floor ? 0 : upper.top);
  const after = onStorey(!!floor, () => wayTo(bx, bz, tx, tz, floor ? shoulders : HERO_RADIUS, floor));
  return { found: before.found && after.found, points: [...before.points, ...flight.slice(1), ...after.points] };
}

/** Whether everybody is posed at every step, however far off: `npm run castle -- motion` follows them all from one camera. */
export const POSED = { always: false };

/** One of the folk going about their round. */
class Walker {
  waterPartner?: Walker;
  private delivering = false;
  readonly sentry?: Sentry;
  private treads?: Treads;
  private readonly great?: GalleryTreads;
  private changingFloors = false;
  private level: number;
  above: boolean;
  private readonly watchOffset: number;
  private readonly poseOffset: number;
  private readonly spear = SPEAR.wrist.clone();
  private shift?: Duty;
  private passage?: Passage;
  private readonly linen?: Linen;
  private readonly bread?: Bread;
  private readonly kettle?: Kettle;
  private readonly keys?: BeltCheck;
  private readonly palms?: [PalmTurn, PalmTurn];
  private readonly register?: Register;
  private readonly sword?: SwordWork;
  private readonly book?: StoresBook;
  private readonly benchFeet?: ReturnType<typeof porterFooting>;
  private alongBench = 0;
  private readonly hammer?: Node;
  private readonly rest?: ToolRest | Register['stand'];
  private readonly prints?: ReturnType<typeof wetSteps>;
  private readonly yoke?: ReturnType<typeof yokeTraffic>;
  private readonly service?: HallService;
  private circuit?: WaterRun;
  private breakTime = 0;
  private returningYoke = false;
  private detour: (Stop & { backwards?: boolean })[] = [];
  private shelter?: ReturnType<typeof shelterRoute>;
  private shelterRetry = 0;
  private asleep = false;
  private post?: Obstacle;
  private stop = 0;
  private done = 0;
  private speed = 0;
  private walking = false;
  private facing: number;
  private readonly at: { x: number; z: number };
  private readonly doing: Doing = { speed: 0, goal: null, lean: 0, turn: 0, left: null, right: null, look: null };
  private readonly lookAt = new Vec3();
  private readonly goal = { x: 0, z: 0 };
  private lastWatchTick = -1;
  private watchRate = 0;
  private unposed = 0;

  constructor(readonly body: Body, readonly id: CastleSpeaker | Livery, private round: readonly Stop[],
    readonly up: number, private readonly carried: Carry | null, start: number, private readonly built: Built,
    private readonly second: boolean, private readonly tools: Node[], private readonly routine: Routine, private readonly bow: boolean,
    private readonly chat: ReturnType<typeof wardTalk>,
    private readonly orders?: Orders, private readonly gallery?: GalleryService, private readonly tether?: Jess) {
    const [first] = round;
    this.level = up;
    this.above = up > 0;
    if (up && built.storey && round.length > 1) this.great = new GalleryTreads(body.gait.legs.measureFeet());
    if (id === 'carrier') {
      this.circuit = new WaterRun(built.group, built.mats, body.root, round);
      this.prints = wetSteps(body, built.group);
      this.yoke = yokeTraffic(body.root, built.obstacles);
    }
    if (id === 'housekeeper' && built.linen) this.linen = new Linen(built.linen);
    if (id === 'gateSergeant' || id === 'castellan' || id === 'housekeeper') this.keys = new BeltCheck(body);
    if (id === 'gateSergeant' || id === 'housekeeper' || id === 'cook' || id === 'castellan' || id === 'chronicler')
      this.palms = [new PalmTurn(), new PalmTurn()];
    if (id === 'chronicler') {
      this.register = new Register(body, built.group, built.mats);
      this.rest = this.register.stand;
    }
    if (id === 'quartermaster') this.sword = new SwordWork(body);
    if (id === 'smith') this.hammer = body.root.getObjectByName('hammer head')!;
    if (id === 'page' && !up) this.service = new HallService(body, built.group, built.mats);
    if (id === 'cook' && built.dough) {
      this.bread = new Bread(built.dough, built.mats, body);
      this.kettle = new Kettle(built.group, built.mats);
    } else if (id === 'cook') {
      const { x, z } = PLACES.cauldron;
      this.kettle = new Kettle(built.group, built.mats, new Vec3(x, this.high(x, z) + 0.77, z));
    }
    this.at = { x: first.at[0], z: first.at[1] };
    this.facing = first.facing;
    this.watchOffset = start * 3.3;
    this.poseOffset = (start + first.at[0] * 0.37 + first.at[1] * 0.61) % 1;
    // Stagger the guards without skipping a short first stop (the page had already
    // finished serving before the first frame).
    this.done = id === 'guard' && round.length === 1 ? start % first.secs : 0;
    body.root.position.set(this.at.x, this.high(), this.at.z);
    body.root.rotation.y = this.facing;
    if (id === 'smith' || id === 'gardener' || id === 'quartermaster' || id === 'carrier') {
      this.rest = new ToolRest(body, built.group, built.mats, first, id);
      if (id === 'quartermaster') {
        this.book = new StoresBook(body, built.group, built.mats);
        this.benchFeet = porterFooting(body);
      }
      if (id === 'carrier') {
        for (const side of [-1, 1]) built.obstacles.push({
          x: RACK.at[0] + FORK.post, z: RACK.at[1] + side * FORK.side, r: 0.19, h: FORK.y, aloft: false,
        });
      }
    }
    if (!up && round.length === 1) {
      // Ward guards leave on shift change. Keep their live collision circles, but don't
      // bake a day's attendance into the walking grid and rebuild it on the next watch.
      this.post = { ...this.at, r: 0.3, h: 1.8, aloft: false, moves: id === 'guard' && !built.storey };
      if (id === 'guard' && !built.storey && (round === INNER_WATCH.round ||
        (Math.abs(this.at.x) < FRONT.half && this.at.z > FRONT.wall && this.at.z < FRONT.edge))) {
        this.sentry = new Sentry(first);
        this.treads = new Treads(body.gait.legs.measureFeet());
      }
      built.obstacles.push(this.post);
    }
  }

  /** how high what they stand on is, or the ground at another spot (m) */
  private high(x = this.at.x, z = this.at.z): number { return this.level || (this.built.floorAt?.(x, z) ?? 0); }

  /** Snapshot the floor before either group of walkers advances. An actor
   * changing floors during the first pass must not take a second step. */
  chooseFloor(): void {
    if (this.great) this.above = this.level >= HALF_LANDING + 0.5;
  }

  /** A hand off duty leaves neither a talk target nor an invisible solid at their post. */
  private present(here: boolean): void {
    this.asleep = !here;
    if (!here) this.body.root.userData.task = '';
    this.body.root.visible = here;
    this.yoke?.sync();
    if (this.id in FOLK_NOW) {
      const id = this.id as CastleSpeaker;
      if (here) FOLK_THERE.add(id);
      else FOLK_THERE.delete(id);
    }
    if (this.post) {
      const list = this.built.obstacles, index = list.indexOf(this.post);
      if (here && index < 0) list.push(this.post);
      if (!here && index >= 0) list.splice(index, 1);
    }
  }

  /** Walk off by the keep door or stairs. The Marshal's bed and the missing riders' beds stay empty. */
  private change(next: Duty): void {
    const first = this.shift === undefined, inside = !!this.built.storey;
    const home = inside ? HALL_STEP.at : KEEP_DOOR.stand;
    this.built.hallDoor?.cancel(this.at);
    const rack = this.id === 'carrier' && !first && this.rest!.packed;
    const collecting = rack && next === 'work';
    const [x, z] = collecting ? APPROACH.at : next === 'work' ? this.round[0].at
      : next === 'supper' ? supperSpot(this.id)! : home;
    const facing = inside ? Math.sign(x) * Math.PI / 2 : Math.atan2(PLACES.fire.x - x, PLACES.fire.z - z);
    this.shift = next;
    this.alongBench = 0;
    if (this.id === 'falconer') {
      FIST.held = false;
      FIST.whistle = 0;
      FIST.feed = 0;
    }
    // The hall page takes the pitcher out with him, just as Tobin wears his tools to supper.
    if (this.rest) {
      if (next !== 'work') this.rest.leave();
      this.rest.closing = false;
    } else if (this.id !== 'stablehand' && this.id !== 'guard' && !this.service) {
      for (const tool of this.tools) tool.visible = next === 'work';
    }
    this.stop = 0;
    this.detour = [];
    this.shelter = undefined;
    this.shelterRetry = 0;
    // The gatehouse patrol changes watch up on the roof. It has no
    // connection to the shift walking through the keep's front door.
    if (this.up && !inside && this.round.length > 1) {
      this.present(next === 'work');
      this.walking = false;
      this.done = this.speed = 0;
      [this.at.x, this.at.z] = this.round[0].at;
      this.facing = this.round[0].facing;
      this.body.gait.place();
      return;
    }
    // Fixed sentries are relieved at the post.
    if (this.round.length === 1 || first) {
      this.present(next !== 'sleep');
      if (this.round.length === 1 || next === 'work') return;
      if (this.great) this.level = 0;
      this.at.x = x;
      this.at.z = z;
      this.facing = facing;
    } else {
      this.present(true);
      this.changingFloors = !!this.great;
      const { x: ax, z: az } = this.at;
      const entering = !inside && !this.up && next === 'sleep';
      const leaving = !!this.passage && !inside;
      const [fx, fz] = STAIR_FOOT.at;
      const fromRack = rack && Math.hypot(ax - RACK.at[0], az - RACK.at[1]) < 0.01;
      const [sx, sz] = fromRack ? APPROACH.at : leaving ? [fx, fz] : [ax, az];
      const route = this.great ? westWay(sx, sz, x, z, next === 'work' ? this.up : 0)
        : wayTo(sx, sz, entering ? fx : x, entering ? fz : z, HERO_RADIUS, this.up);
      if (route.found) {
        if (entering || leaving) this.treads ??= new Treads(this.body.gait.legs.measureFeet());
        if (leaving) this.detour.push(STAIR_FOOT);
        if (fromRack) this.detour.push(APPROACH);
        for (const at of route.points.slice(0, -1)) {
          this.detour.push({ at, facing: 0, deed: 'stand', secs: 0 });
        }
        if (entering) this.detour.push(STAIR_FOOT);
      } else {
        // A changed room must never send somebody straight through its walls.
        this.present(next !== 'sleep');
        this.at.x = x;
        this.at.z = z;
      }
      if (collecting) this.detour.push(APPROACH, RACK);
      this.walking = true;
      this.done = 0;
    }
    if (next !== 'work') this.detour.push({ at: [x, z], facing, deed: inside ? 'survey' : 'warm', secs: Infinity });
  }

  /** whether the hero's in their way, near ahead of them */
  private blocked(way: number): boolean {
    const dx = heroAt.x - this.at.x, dz = heroAt.z - this.at.z;
    return Math.hypot(dx, dz) < HERO.stops && Math.abs(between(way, Math.atan2(dx, dz))) < 1.1;
  }

  update(dt: number, t: number, watched: Vec3 | null, hour: number, watch?: DoorWatch): void {
    const { doing, at, body, rest } = this;
    if (this.bread) {
      const meal = mealAt(hour);
      this.bread.flour.supply(meal, dt);
      this.kettle!.stew!.supply(meal);
    }
    this.circuit?.use(dt);
    const speaks = this.id in FOLK_NOW;
    const addressed = castleTalk.with === this.id;
    const { sentry } = this;
    const next = sentry ? (sentry.awake ? 'work' : 'sleep') : duty(this.id, hour, this.second);
    if (sentry && !sentry.awake) {
      [at.x, at.z] = sentry.target.at;
      this.facing = 0;
    }
    const hall = this.round.length > 1 ? this.built.hallDoor : undefined;
    const door = this.round.length > 1 && !this.up ? watch ?? hall : hall;
    const landing = hall ? HALL_STEP : LANDING;
    if (this.passage?.finished) {
      this.passage = undefined;
      if (this.shift === 'sleep') {
        watch?.stairs.clear(at);
        this.changingFloors = false;
        this.present(false);
        // Route the next shift from the walkable side, never from inside a solid wall.
        [at.x, at.z] = landing.at;
      } else {
        watch?.stairs.descend(at);
        hall?.onLanding(at);
        if (speaks && !this.great) FOLK_THERE.add(this.id as CastleSpeaker);
      }
    }
    const hawking = this.tether && (this.routine.action === 'feed' || this.tether.occupied);
    const grooming = this.id === 'stablehand' && (usingBrush(this.routine) || tendingHorse(this.routine));
    // Let both pails drain, then turn for the rest on the empty return leg.
    if (this.returningYoke && !this.detour.length) this.returningYoke = false;
    const delivering = this.id === 'carrier' && this.shift === 'work' && rest!.carrying &&
      !(this.stop === 3 && !this.walking && !this.circuit?.away || this.stop === 0 && this.walking);
    // The empty return still needs the full lane, but no directions.
    if (this.id === 'carrier') this.delivering = delivering && !this.circuit?.away && this.stop === 2
      && (this.walking || this.done < this.round[2].secs / 3);
    const handsFull = delivering || this.returningYoke || grooming || hawking || this.routine.loaded || this.sword?.occupied || this.linen?.occupied
      || this.book?.occupied || this.linen?.recovering || this.bread?.occupied || this.kettle?.occupied
      || this.keys?.occupied || this.register?.occupied || this.orders?.occupied || this.service?.occupied || this.gallery?.occupied;
    // The shared conversation cannot hold up a relief, a delivery or a
    // door. A passer-by can get a brief answer during work without freezing
    // a load, a ladle or a swinging hammer in mid-air.
    // A tool put away for supper is no longer a handoff in progress.
    const occupied = !!(handsFull || this.orders?.attending || this.routine.action
      || rest && !rest.carrying && this.shift === 'work');
    const ready = !this.asleep && this.shift === next && next !== 'sleep' && !this.passage && !this.changingFloors
      && (!rest?.closing || !!this.shelter && rest.packed) && (!sentry || sentry.arrived && !sentry.route && !watch?.changing)
      && (!this.walking || !this.detour.length && !this.shelter && !this.great && !this.yoke);
    const chatting = this.chat.step(dt, ready, occupied || this.walking);
    const talked = addressed || chatting && !occupied;
    if (next !== 'work' && this.breakTime && rest?.packed) this.breakTime = 0;
    const leaving = this.shift === 'work' && next !== 'work' && rest && !rest.packed;
    // Finish the current sheet before supper. From the shelves, follow the
    // normal way back round the stacks and stop before starting another page.
    const closingDesk = leaving && this.register && this.stop === 0 && !this.walking;
    const canPark = !this.register || closingDesk && (!this.done || this.done >= this.round[0].secs);
    if (leaving && canPark && !talked && !handsFull && !rest.closing) {
      // Return to the bench or anvil. The gardener carries his clip on his
      // apron, so he can stop where he is.
      const place = this.hammer || this.sword || this.register ? this.round[0] : { at: [at.x, at.z] as const, facing: this.facing };
      this.detour = this.id === 'carrier' ? [APPROACH, RACK]
        : [{ at: place.at, facing: place.facing, deed: 'stand', secs: Infinity }];
      if (this.id === 'carrier' && this.stop === 0) {
        // If recalled just as he approaches the pipes, reverse the last
        // few steps before turning so neither pail sweeps through the well.
        const well = this.round[0], turn = well.via![0];
        if (at.x < turn[0] && Math.abs(at.z - turn[1]) < 0.01)
          this.detour.unshift({ at: turn, facing: well.facing, deed: 'stand', secs: 0, backwards: true });
      }
      this.walking = true;
      rest.closing = true;
    }
    const shower = !!this.built.horses && weather.shelter && next === 'work' && this.shift === 'work';
    if (this.breakTime && rest?.packed && !talked && !shower) {
      this.breakTime = next === 'work' ? Math.max(0, this.breakTime - dt) : 0;
      if (!this.breakTime) rest.closing = false;
    }
    const filing = !!this.book && this.shift === 'work' && this.stop >= 4;
    if (!leaving && (this.shift !== next || rest?.closing && !this.shelter && !filing && !this.breakTime) && !talked && !this.passage && !handsFull
        && !this.changingFloors && !watch?.stairs.has(at)) {
      if (door && this.asleep) {
        if (Math.hypot(heroAt.x - landing.at[0], heroAt.z - landing.at[1]) < HERO.stops) return;
        this.passage = door.admit(landing, true);
        if (!this.passage) return;
      }
      this.change(next);
      if (this.passage) {
        [at.x, at.z] = this.passage.target.at;
        this.facing = this.passage.target.facing;
        if (speaks) FOLK_THERE.delete(this.id as CastleSpeaker);
      }
    }
    if (this.asleep) return;
    if (filing && this.stop === 4 && !this.walking) rest!.closing = true;
    const handling = this.shift === 'work' && rest && !rest.carrying && !(filing && rest.packed);
    const near = Math.hypot(heroAt.x - at.x, heroAt.z - at.z);
    // Wall sentries spend most of their time at a post. Sample their idle motions at
    // different phases from afar, keeping attendance and close views live.
    if (this.up && !this.built.storey && this.id === 'guard') {
      const eye = G.camera?.position;
      const rate = eye && (!body.root.visible || !watchInView(body.root.position)) ? 4 : 12;
      const tick = Math.floor(t * rate + this.watchOffset % 1);
      if (this.watchRate === rate && this.lastWatchTick === tick && near > 14 && eye && Math.hypot(eye.x - at.x, eye.z - at.z) > 14
        && !this.walking && !sentry?.route && !this.detour.length && !talked && !chatting && !body.root.userData.rehearse && dt > 0) {
        this.unposed += dt;
        return;
      }
      this.watchRate = rate;
      this.lastWatchTick = tick;
      dt += this.unposed;
      this.unposed = 0;
    }
    const clearDoor = hall && at.z > 10 && Math.abs(at.x) < 1.2;
    const travelling = this.changingFloors;
    const yielding = this.great && hall?.west(at, travelling || !!this.gallery);
    // Finish a stroke and let Needle land. If another shower catches a
    // return walk, keep the remaining corners back to the original job.
    const home = this.shelter?.home === this.detour;
    const garden = this.id === 'gardener';
    this.shelterRetry = shower ? Math.max(0, this.shelterRetry - dt) : 0;
    if (shower && (!this.shelter || home) && !this.shelterRetry && dt > 0 && this.round.length > 1
      && (!rest || garden && (rest.carrying || rest.packed)) && !this.passage && (!this.detour.length || home)
      && !talked && (!handsFull || garden && rest instanceof ToolRest && rest.shearsClosed)
      && !this.orders?.attending && !travelling
      && (!this.tether || FIST.held && !FIST.airborne)) {
      const shelter = shelterRoute(this.id, at.x, at.z, this.walking);
      if (shelter === null) this.shelterRetry = 1.5;
      else if (shelter) {
        if (home) shelter.home.push(...this.detour);
        this.shelter = shelter;
        if (garden && rest && !rest.packed) {
          // Clip the closed shears to the apron before taking the first step.
          rest.closing = true;
          this.detour = [{ at: [at.x, at.z], facing: this.facing, deed: 'stand', secs: Infinity }];
        } else this.detour = shelter.out;
        this.walking = true;
        this.done = 0;
      }
    }
    if (this.shelter && !talked && !this.walking && next === 'work' && (!garden || rest?.packed)) {
      if (!shower && this.detour === this.shelter.out) {
        this.detour = this.shelter.home;
        this.walking = true;
        this.done = 0;
      } else if (garden && rest && this.detour !== this.shelter.out && !home && shower) {
        this.detour = this.shelter.out;
        this.walking = true;
      } else if (!shower) {
        if (garden && rest) {
          rest.closing = false;
          // A brief shower can end during the transfer to the clip.
          if (!home) {
            this.detour = [];
            this.walking = true;
          }
        }
        this.shelter = undefined;
      }
    }
    const waits = talked || (speaks && !this.shelter && !travelling && !this.passage && this.shift !== 'sleep' && !clearDoor && near < HERO.waits);
    if (sentry?.route) {
      for (const at of sentry.route) this.detour.push({ at, facing: 0, deed: 'stand', secs: 0 });
      sentry.route = undefined;
    }
    const stop = this.passage?.target ?? this.detour[0] ?? sentry?.target ?? this.round[this.stop];
    const crossing = sentry ? watch?.usesStairs(sentry) : this.treads && !this.passage &&
      (this.shift === 'sleep' ? stop.secs === Infinity : stop === STAIR_FOOT);
    const leavingArch = sentry ? watch?.leavingArch(sentry) : this.passage && this.shift !== 'sleep';
    if (sentry && !sentry.arrived && (at.x !== stop.at[0] || at.z !== stop.at[1])) this.walking = true;
    const across = this.walking ? this.alongBench : 0;
    const firstStep = !this.speed;
    let wanted = 0, face = stop.facing;
    if (this.walking) {
      const dx = stop.at[0] - at.x, dz = stop.at[1] - at.z;
      const left = Math.hypot(dx, dz);
      const way = Math.atan2(dx, dz);
      const rounding = !!this.shelter || (filing && rest?.packed) || (travelling && at.z < FOOT + 1.35 && at.x >= -5.9)
        || (sentry && stop === this.detour[0] && stop.at[1] >= FRONT.wall && stop.at[1] < FRONT.edge)
        || (this.treads && Math.hypot(at.x, at.z - FOOT_Z) < 1.04);
      const corner = rounding && stop === this.detour[0] && !stop.secs;
      const queued = !this.passage && (hall && this.shift === 'sleep' && stop.secs === Infinity && hall.wait(at, left, dt)
        || watch && (stop === STAIR_FOOT || this.shift === 'sleep' && stop.secs === Infinity)
          && watch.stairs.wait(at, stop === STAIR_FOOT, watch.changing, dt));
      const blocked = yielding || queued || this.blocked(way) || this.yoke?.blocked(heroAt, way);
      if (left < 1e-4) {
        if (this.passage) {
          this.passage.arrived = true;
          this.speed = 0;
        } else if (this.detour.length && !stop.secs) {
          if (stop === STAIR_FOOT && this.shift !== 'sleep') watch?.stairs.clear(at);
          this.detour.shift();
          const [x, z] = (this.detour[0] ?? sentry?.target ?? this.round[this.stop]).at;
          face = Math.atan2(x - at.x, z - at.z);
        }
        else if (this.shift === 'sleep') {
          if (!talked && !door) { this.present(false); return; }
          face = hall ? 0 : Math.PI;
          if (door && !talked && !queued) {
            this.passage = door.admit({ ...landing, facing: face }, false);
            if (this.passage) hall?.cancel(at);
            if (this.passage && speaks) FOLK_THERE.delete(this.id as CastleSpeaker);
          }
        }
        else {
          this.walking = false;
          this.changingFloors = false;
          this.speed = 0;
          at.x = stop.at[0];
          at.z = stop.at[1];
        }
        this.done = 0;
      } else {
        // Step back from the pipes before swinging the yoke round. The gait and obstacle
        // checks still need the direction of travel, even when it is behind his shoulders.
        const backing = stop === this.detour[0] && this.detour[0].backwards;
        face = across ? stop.facing + 0.12 * across : backing ? stop.facing : way;
        if (corner) {
          const next = this.detour[1] ?? sentry?.target ?? this.round[this.stop];
          face = stairTurn(way, left, stop.at, next.at);
        }
        if (travelling && this.great) face = this.great.bearing(at.x, at.z, face);
        // In the narrow stacks start turning the shoulders and hips a step
        // before the corner. Leave the route past the desk unchanged.
        if ((this.register || (this.circuit?.away || this.returningYoke) && !backing) && !this.passage && !stop.secs && this.shift === 'work' && left < 0.46) {
          const [x, z] = (this.detour[1] ?? this.round[this.stop]).at;
          const after = Math.atan2(x - stop.at[0], z - stop.at[1]);
          const lead = 1 - left / 0.46;
          face += clamp(between(way, after) * 0.55, -0.62, 0.62) * lead * lead * (3 - 2 * lead);
        }
        // (turned towards it first, then off; slowing into the stop; held while the hero's in the way or by them)
        const turned = Math.abs(between(this.facing, face)) < 0.7;
        const steps = crossing && at.z > FRONT.edge - 0.64 && at.z < FRONT_FOOT + 0.58;
        // Maintain a walking pace through intermediate corners. Slow down
        // for a turn onto the stair, without coming to a stop on the paving.
        const approach = leavingArch ? 0.72 : corner || (this.treads || this.great) && !sentry && !stop.secs ? 0.46 : 0.12;
        const nearStair = travelling && at.z < FOOT + 1.1;
        // Trade the two pivots for a slower sideways walk. Preserve the
        // writing start and the longer return to the sword saddles.
        const pace = across ? (across < 0 ? 0.45 : 0.34) : backing ? 0.62 : nearStair ? 0.72 : steps && sentry ? 0.74
          : this.shelter && shower ? 1.4 + 0.1 * this.poseOffset : PACE.walk;
        if ((turned || rounding && this.speed > 0.28) && !waits && !blocked)
          wanted = Math.min(turned ? pace : 0.43, approach + left * 2.2);
        else if (waits) face = Math.atan2(heroAt.x - at.x, heroAt.z - at.z);
      }
      // A visitor can halt this step outright. Let FolkGait settle from the
      // actual stop rather than driving its cycle with a second, coasting speed.
      this.speed = addressed || blocked ? 0 : damp(this.speed, wanted, PACE.ease, dt);
      const step = Math.min(this.speed * dt, left);
      if (left > 1e-4) {
        at.x += (dx / left) * step;
        at.z += (dz / left) * step;
        // Spend the next frame on the next stride, including short chords
        // around the gallery. Standing still here planted both boots.
        if (corner && step === left) {
          if (stop === STAIR_FOOT && this.shift !== 'sleep') watch?.stairs.clear(at);
          this.detour.shift();
          this.done = 0;
        }
        // Tell the door as the last step lands. Waiting another tick here and
        // another to start closing left the last arrival outside at curfew.
        this.passage?.advance(left - step);
        if (sentry && stop === sentry.target) sentry.advance(left - step);
      }
      this.goal.x = left > 1e-4 ? (dx / left) * wanted : 0;
      this.goal.z = left > 1e-4 ? (dz / left) * wanted : 0;
    } else {
      this.speed = damp(this.speed, 0, PACE.ease * 2, dt);
      this.goal.x = this.goal.z = 0;
      if (!talked && !handling && !this.linen?.recovering && Math.abs(between(this.facing, face)) < 0.35) this.done += dt;
      const giveWay = this.id === 'carrier' && this.shift === 'work' && this.done >= stop.secs &&
        (stop.deed === 'draw' || stop.deed === 'stand' && !this.circuit?.away) && waterWait(hour, stop.deed === 'draw');
      // Maud can stay by her forge, Isolde at her sheltered desk.
      const underRoof = shower && (this.id === 'smith' && this.stop === 1 || this.id === 'castellan' && this.stop === 0);
      if (this.done >= stop.secs && !underRoof && !talked && this.round.length > 1 && !waits && !giveWay && !closingDesk) {
        if (stop.via) for (const at of stop.via) {
          const backwards = stop.deed === 'draw' && at === stop.via[0];
          this.detour.push({ at, deed: 'stand', facing: stop.facing, secs: 0, backwards });
        }
        if (this.circuit && this.stop === 3 && this.shift === 'work' && rest && !rest.closing) {
          this.returningYoke = this.circuit.away;
          this.round = this.circuit.dispatch(hour);
          const restFor = this.circuit.trips % 3 === 0 ? 13 + 3 * (this.circuit.trips % 4) : 0;
          const pause = Math.max(restFor, this.circuit.waitForSpace, shower ? 1 : 0);
          if (pause && next === 'work') {
            // Set down the empty beam in both forks and actually rest the shoulders.
            this.detour.push(APPROACH, RACK);
            rest.closing = true;
            this.returningYoke = false; // rest.closing now keeps the whole return route
            this.breakTime = pause;
          }
        }
        // Only step sideways on a direct trip along this bench. An
        // inspection round goes via the opposite wall and needs a turn.
        if (this.book) this.alongBench = this.stop === 6 ? 1 : 0;
        this.stop = (this.stop + 1) % this.round.length;
        if (this.book && this.shift === 'work') {
          if (this.stop === 4 && !this.book.due(hour)) this.stop = 0;
          if (this.stop === 5) {
            if (this.book.inspection(hour)) {
              this.detour.push({ at: this.round[5].via![0], facing: 0, deed: 'stand', secs: 0 });
            } else {
              this.stop = 6;
              this.alongBench = -1;
            }
          }
          if (this.stop === 0 && next === 'work') rest!.closing = false;
        }
        this.walking = true;
      }
    }
    if (this.id === 'carrier') waterLane(at.x, at.z, this.walking || stop.deed === 'survey',
      this.shift === 'work' && (!!this.circuit?.away && this.stop !== 0 || this.returningYoke || at.z > -7.5));
    // Stop the task clock. Keep the working hand in place while looking up at the visitor.
    // Linen has its own lay-down and pickup on interruption. Keep rigid tools in
    // the working pose while the speaker looks up, including a blade mid-stroke.
    const desk = this.shift === 'work' && (this.orders?.attending || (!!this.register && !!this.routine.action));
    const holding = talked && (handling || this.routine.loaded || this.sword?.occupied || this.book?.occupied || desk
      || this.keys?.occupied || hawking || grooming);
    if (addressed && !holding) {
      const seenBy = G.talkEye ?? heroAt;
      face = Math.atan2(seenBy.x - at.x, seenBy.z - at.z);
    } else if (chatting && !occupied && !holding && this.id === 'guard' && this.chat.listener) {
      // A visitor on the wall walk approaches from behind. Keep the post,
      // turn just enough to meet their eyes, and leave the last part to the
      // neck. Measure from the current stance so crossing behind the archer
      // doesn't reverse the pivot as the bearing passes through ±π.
      const visitor = this.chat.listener;
      const offset = between(this.facing, Math.atan2(visitor.x - at.x, visitor.z - at.z));
      // A patrol keeps the walking flag while paused. Settle the last
      // stride before pivoting, without waiting for the next stop.
      face = this.speed > 0.14 ? this.facing : this.facing + offset - clamp(offset, -0.58, 0.58);
    } else if (chatting && this.walking && !occupied) face = this.facing;
    // Give the trailing foot time to come round during a turn on the spot.
    const turn = damp(0, between(this.facing, face), PACE.turn, dt);
    if (!this.yoke?.blocked(heroAt, undefined, between(this.facing, face))) {
      this.facing += clamp(turn, -3 * dt, 3 * dt);
    }
    // Carry the hips along the pitch of the stair. The shared leg solver
    // plants each boot on a tread while the body travels between them.
    const great = travelling && at.z <= FOOT + 1.42 && at.x >= -5.9 ? this.great : undefined;
    if (this.great) {
      if (great) this.level = great.height(at.x, at.z);
      // The stair stays visible when the gallery is cut away. Only bodies
      // actually on the upper deck belong to its visibility group.
      const parent = onGallery(this.level, great && at.z) ? this.built.storey! : this.built.group;
      if (body.root.parent !== parent) parent.add(body.root);
      if (speaks) {
        if (this.level === this.up && !great && this.shift === 'work') FOLK_THERE.add(this.id as CastleSpeaker);
        else FOLK_THERE.delete(this.id as CastleSpeaker);
      }
    }
    const y = crossing && at.z > FRONT.edge - 0.6 && at.z < FRONT_FOOT + 0.6
      ? clamp(KEEP_FLOOR - STEP.rise * ((at.z - FRONT.edge) / FRONT.going + 0.5), COURT, KEEP_FLOOR)
      : this.high();
    body.root.position.set(at.x, y, at.z);
    body.root.rotation.y = this.facing;
    if (sentry && this.post) {
      this.post.x = at.x;
      this.post.z = at.z;
      // A planted sentry turning to answer is still on post. A relief
      // revokes the cue before the next walk or turn to take up duty.
      if (!leavingArch && !chatting) {
        sentry.arrived = !this.walking && Math.abs(between(this.facing, stop.facing)) < 0.09;
      }
    }
    doing.speed = this.speed;
    doing.goal = this.goal;
    const settled = !this.walking && Math.abs(between(this.facing, stop.facing)) < 0.35;
    const { routine } = this;
    const before = routine.elapsed, previous = routine.name;
    const completed = this.round.length > 1 && this.done >= stop.secs;
    const busy = !handling && !completed && settled && (!talked || !!holding) && this.shift === 'work' && stop === this.round[this.stop];
    // A post is a watch, not a succession of orders to an empty road. The studio can
    // still exercise the individual drills without putting them on a timer in play.
    const watching = (this.id === 'guard' || this.id === 'gateSergeant')
      && !(import.meta.env.DEV && body.root.userData.rehearse);
    const gateDuty = watching && this.id === 'gateSergeant';
    const deed = routine.pose(stop, this.stop, this.done, busy && (!watching || gateDuty),
      settled && !handling && !talked && !completed && !watching ? stop.deed : 'stand', doing, gateDuty);
    if (this.id === 'cook' && !this.bread && busy && this.stop === 1) {
      const carrier = this.waterPartner;
      routine.wash(doing, stop, carrier?.delivering && carrier.body.root.visible ? carrier.at : null);
    }
    if (sentry && watching) doing.nod = sentry.nod;
    body.root.userData.task = routine.name;
    body.root.userData.phase = routine.u;
    // Keep movement, duties, collisions and talk targets current.
    // Hammers and the falconer's tether drive other visible effects.
    if (!this.up && !this.built.storey && !this.hammer && !this.tether) {
      const eye = G.camera?.position;
      const distance = eye ? Math.min(near, Math.hypot(eye.x - at.x, eye.z - at.z)) : 0;
      // Sample only distant limbs. Keep the first pose after a camera turn,
      // task change or approach, even when the sampling ticks coincide.
      const rate = POSED.always || distance <= 10 || crossing || this.passage || !eye ? 0
        : !watchInView(body.root.position) ? 8 : distance > 20 ? 20 : 0;
      const tick = Math.floor(t * rate + this.poseOffset);
      if (rate && !talked && !chatting && !handling && dt > 0 && !body.root.userData.rehearse && previous === routine.name &&
          this.watchRate === rate && this.lastWatchTick === tick) {
        this.unposed += dt;
        this.yoke?.sync();
        if (speaks) this.tellWhere();
        return;
      }
      this.watchRate = rate;
      this.lastWatchTick = tick;
      dt += this.unposed;
      this.unposed = 0;
    }
    body.root.userData.action = routine.action;
    if (this.service && deed !== 'lay'
      && routine.action !== 'toast' && routine.action !== 'knot' && routine.action !== 'measure') doing.left = PITCHER;
    if (this.service && !doing.right) doing.right = NAPKIN;
    if (this.shift === 'work' && this.id === 'gardener' && deed !== 'prune') {
      doing.left = SHEARS.left;
      doing.right = SHEARS.right;
    }
    if (this.shift === 'work' && this.id === 'falconer') {
      FIST.feed = 0;
      // Coming back from supper she collects Needle only once she reaches the mews.
      if (!this.walking && !this.detour.length) FIST.held = true;
      if (FIST.held) falconHeld(doing, routine, dt);
    }
    // The ward patrol carries its spear all the way through the keep
    // doors, including the walk after the bell and the final stair.
    if (this.id === 'guard') {
      const steps = crossing && at.z > FRONT.edge - 0.55 && at.z < FRONT_FOOT + 0.65;
      const lift = SPEAR.wrist.y + (steps ? 0.265 : 0.105 * this.speed);
      this.spear.y = damp(this.spear.y, lift, 8, dt);
      doing.right = this.bow ? BOW.wrist : this.spear;
    }
    if (this.shift === 'work' && this.id === 'carrier') {
      routine.shoulder();
      doing.left = YOKE.left;
      doing.right = YOKE.right;
    }
    doing.look = this.looks(t, near, talked, settled ? stop : null, watched);
    if (routine.focus && !talked) doing.look = body.root.localToWorld(this.lookAt.copy(routine.gaze));
    doing.shade = routine.action === 'shade' ? Math.sign(routine.reach) * routine.brow : 0;
    if (this.shift === 'work' && this.id === 'smith') routine.forge(doing);
    // Pause at the last wrist position the solver reached. The head can still
    // be 10 cm behind its target on a fast downstroke as the conversation opens.
    doing.strike = routine.action === 'hammer' ? (holding ? 0 : 2.8) : undefined;
    if (doing.shade && this.id === 'falconer' && watched && !talked) doing.look = watched;
    const tending = tendingHorse(routine);
    const stall = this.id === 'stablehand' && (tending || routine.action === 'groom')
      ? this.nearestHorse() : undefined;
    const horse = tending ? stall : undefined;
    if (stall && routine.action === 'groom') brushReach(stall.head, body, routine.elapsed, doing);
    if (routine.action === 'brush') padReach(body, routine.u, doing);
    if (this.id === 'stablehand' && routine.action === 'inspect') inspectBrush(body, routine.u, doing);
    if (horse) strokeHorse(horse.head, body, routine, doing);
    const folding = this.linen?.reach(body, routine, doing, dt);
    doing.gripped = false;
    if (this.id === 'stablehand') toolReach(body, routine, doing, stall?.head, stop.secs - this.done);
    this.tether?.prepare(body, routine, doing);
    if (this.id === 'falconer' && routine.action === 'feed') offerReward(body, routine.u, doing);
    const baking = this.bread?.reach(body, routine, doing, dt);
    const writing = this.shift === 'work' && this.register?.reach(body, routine, doing);
    const orders = this.shift === 'work' && this.orders?.reach(body, routine, doing);
    if ((this.orders || this.register) && this.shift === 'work' && !handling && !busy && !completed
        && stop === this.round[0] && Math.hypot(stop.at[0] - at.x, stop.at[1] - at.z) < 0.49) {
      doing.left = aboveDesk;
      if (this.orders) doing.right = aboveSeal;
    }
    const serving = this.shift === 'work' && this.service?.reach(body, routine, doing);
    const lifting = this.shift === 'work' && this.gallery?.reach(body, routine, doing);
    this.keys?.take(body, routine, doing);
    if (handling) {
      if (settled && Math.abs(between(this.facing, stop.facing)) < 0.01) {
        rest.reach(doing, routine, talked ? 0 : dt);
        if (stop === RACK && rest.carrying) {
          // Walk clear of the forks before turning towards the pipes.
          this.detour = [APPROACH, { ...APPROACH, at: this.round[0].via![0] }];
          this.walking = true;
        }
      }
      else if (rest.packed) doing.left = doing.right = null;
    }
    if (this.sword && rest!.held) this.sword.reach(body, routine, doing);
    this.book?.reach(routine, doing, hour);
    if (this.book && busy && this.stop === 5) this.book.checkRack(doing, this.done);
    if (across && !talked && !waits) {
      // Let the feet follow the velocity, while he looks down at the
      // next tool rather than out along the aisle.
      doing.look = this.lookAt.set(stop.at[0] - 0.14, y + 0.95, stop.at[1] + 0.46);
      doing.turn = 0.15 * across * Math.min(1, this.speed * 3);
    }
    if (holding) doing.look = G.talkEye ?? this.lookAt.set(heroAt.x, this.high() + FACE, heroAt.z);
    this.kettle?.reach(body, routine, doing, dt);
    if (this.bread && routine.action === 'season') this.kettle?.season(body, routine.u, doing);
    // The last turn onto the landing can outlast the crossing phase.
    doing.stair = crossing || (sentry && (at.z < FRONT.edge - 0.56 || at.z > FRONT_FOOT + 0.62))
      ? this.treads : great;
    if (watching && !talked && !holding && !this.keys?.occupied && !sentry?.partner && this.built.horses && !this.walking) {
      const trip = caravanRound(hourNow());
      if (trip.open) {
        const watchingCart = passingLoad(trip.time, body, this.lookAt);
        if (watchingCart) {
          doing.look = watchingCart;
          doing.glance = 0;
        }
      }
    }
    if (this.built.horses && weather.rain > 0 && !talked && !handsFull && !holding && !handling && !doing.gripped &&
        !routine.action && !crossing && !this.passage && (this.walking || !this.shelter && !this.orders && !this.hammer)) {
      // A sentry lowers his chin into the gust but retains his grip.
      const wind = weather.gust * Math.cos(this.facing);
      doing.nod = (doing.nod ?? 0) + weather.rain * (0.094 + 0.085 * Math.abs(wind));
      if (!this.carried && !doing.left && !doing.right) {
        doing.roll = (doing.roll ?? 0) + 0.05 * wind * weather.rain;
        doing.lean += 0.07 * weather.rain * Math.min(1, this.speed);
      }
    }
    this.chat.pose(dt, t + this.up, doing);
    if (across) this.benchFeet!(dt, dt <= 0 || firstStep);
    this.prints?.(dt, routine.action === 'lift');
    // These jobs already pose both hands in their grip solver every work frame.
    if (folding) this.linen!.hands(body, routine);
    else if (baking) this.bread!.hands(body, routine);
    else if (this.shift !== 'work' || (this.id !== 'carrier' && this.id !== 'gardener')) {
      handwork(body, routine, doing, horse?.head);
      this.kettle?.hand(body, routine);
    }
    if (handling && (!rest.held || this.register)) rest.hands();
    else if (this.shift === 'work' || this.id === 'stablehand' || this.id === 'guard' || this.service) {
      this.carried?.(t, this.speed, deed, dt, routine);
    }
    if (this.hammer && routine.action === 'hammer' && previous === routine.name && struck(before, routine.elapsed))
      this.sparks(this.hammer.localToWorld(this.lookAt.set(0, 0, 0.075)));
    this.tether?.fasten(body);
    if (writing) this.register!.write(body, routine);
    if (orders) this.orders!.hands(body);
    if (serving) this.service!.hands(body, routine.u);
    this.service?.linen(!!serving);
    if (lifting) this.gallery!.hands(body);
    if (this.sword) {
      if (rest!.held) this.sword.hands(body);
      else this.sword.belt(body);
      this.book?.hands();
    }
    this.keys?.fasten(body);
    if (this.palms && (this.register || this.orders)) {
      // Record the exact page pose while touching paper. As the hands
      // lift off, roll them back into their swing over several frames.
      // Perrin still carries his quill in the other hand along the aisle.
      const released = !routine.action && !handling && !doing.gripped;
      this.palms[0].follow(body.hands.L, released ? dt : 0, released);
      if (!this.register) this.palms[1].follow(body.hands.R, released ? dt : 0, released);
    } else if (this.palms) {
      const free = !doing.gripped && (this.id === 'gateSergeant' || routine.action === 'call');
      this.palms[0].follow(body.hands.L, dt, free);
      this.palms[1].follow(body.hands.R, dt, free);
    }
    this.yoke?.sync();
    if (speaks) this.tellWhere();
  }

  /** Hide the part of the crossing outside the hall with the wall around it. */
  showVestibule(shown: boolean): void {
    if (this.passage) this.body.root.visible = shown || this.at.z < 12;
  }

  /** the horse whose stall he's at */
  private nearestHorse(): Horse | undefined {
    const off = ({ root: { position: { x, z } } }: Horse): number => Math.hypot(x - this.at.x, z - this.at.z);
    return this.built.horses?.reduce((near, horse) => (off(horse) < off(near) ? horse : near));
  }

  /** where they look: at him as he comes by, at what they're doing, or about them */
  private looks(t: number, near: number, talked: boolean, stop: Stop | null, watched: Vec3 | null): Vec3 | null {
    const { lookAt, at, facing } = this;
    const high = this.high();
    const busy = stop && ['hammer', 'ledger', 'groom', 'stir', 'draw', 'fold', 'knead', 'lay', 'polish', 'prune'].includes(stop.deed);
    // (into the talk's camera, as it stands in the hero's place)
    if (talked && G.talkEye) return lookAt.copy(G.talkEye);
    const cook = this.waterPartner;
    if (this.id === 'carrier' && this.delivering && this.walking && cook?.body.root.visible
      && cook.stop === 1 && !cook.walking && cook.shift === 'work') {
      // Meet his eye on the approach. Look ahead again before turning
      // between the cook and the trough, without twisting the beam.
      const dx = cook.at.x - at.x, dz = cook.at.z - at.z;
      if (dx * dx + dz * dz < 25 && dx * Math.sin(facing) + dz * Math.cos(facing) > 0)
        return lookAt.set(cook.at.x, high + FACE, cook.at.z);
    }
    if (this.sentry?.partner) {
      const [x, z] = this.sentry.partner.at;
      return lookAt.set(x, high + FACE, z);
    }
    if ((this.id === 'guard' || this.id === 'gateSergeant') && !talked) {
      if (!stop) return null;
      const seen = visitor(this.body.root, lookAt, !!this.up, heroAt);
      if (seen) return seen;
      const angle = facing + watchTurn(t, this.watchOffset);
      return lookAt.set(at.x + Math.sin(angle) * 6, high + 1.56, at.z + Math.cos(angle) * 6);
    }
    if (talked || (near < HERO.looked && !busy)) return lookAt.set(heroAt.x, this.high(heroAt.x, heroAt.z) + FACE, heroAt.z);
    if (stop?.deed === 'falcon' && watched) return lookAt.copy(watched);
    if (stop?.deed === 'groom') return lookAt.set(at.x + Math.sin(facing) * 0.58, high + 1.58, at.z + Math.cos(facing) * 0.58);
    if (stop?.deed === 'guard' || stop?.deed === 'survey') {
      const check = t * 0.84 + this.round[0].at[0];
      const angle = facing + 0.78 * Math.tanh(Math.sin(check) * 2.2);
      return lookAt.set(at.x + Math.sin(angle) * 6, high + 1.28 + 0.32 * Math.cos(check), at.z + Math.cos(angle) * 6);
    }
    const about = busy || !stop ? 0 : 0.55 * Math.sin(t * 0.31 + this.up + at.x);
    const down = busy ? 0.75 : 1.55;
    const far = busy ? 0.75 : 6;
    return lookAt.set(at.x + Math.sin(facing + about) * far, high + down, at.z + Math.cos(facing + about) * far);
  }

  /** the sparks off the anvil as the hammer lands */
  private sparks({ x, y, z }: Vec3): void {
    for (let k = 0; k < 9; k++) {
      particles.glow.spawn({
        x, y, z, vx: rand(-1.6, 1.6), vy: rand(0.8, 2.6), vz: rand(-1.6, 1.6), life: rand(0.25, 0.6), size: 0.045,
        sizeEnd: 0.01, color: SPARK.from, colorEnd: SPARK.to, alpha: 0.9, gravity: 7, drag: 1.2,
      });
    }
  }

  /** what's used is where they are, and he's stood before them */
  private tellWhere(): void {
    const now = FOLK_NOW[this.id as CastleSpeaker]!;
    now.at[0] = this.at.x;
    now.at[1] = this.at.z;
    // (on his own side of them, so he never walks round someone at their work)
    const dx = heroAt.x - this.at.x, dz = heroAt.z - this.at.z;
    const far = Math.hypot(dx, dz);
    if (far < 0.001) {
      now.stand[0] = this.at.x + Math.sin(this.facing) * TALK_FROM;
      now.stand[1] = this.at.z + Math.cos(this.facing) * TALK_FROM;
      return;
    }
    now.stand[0] = this.at.x + (dx / far) * TALK_FROM;
    now.stand[1] = this.at.z + (dz / far) * TALK_FROM;
  }
}

/** The gardener, page and carrier still have their hands full on the way to the next stop. */
const SHEARS = { left: new Vec3(0.083, 1.04, 0.29), right: new Vec3(-0.083, 1.04, 0.29) };

/** Those of the castle's folk who are in one place. */
export class Company {
  private readonly walkers: Walker[] = [];
  private patrol?: Node;
  private watch?: DoorWatch;
  get entrance(): DoorWatch | undefined { return this.watch; }
  private lastStep = -Infinity;
  private lastHour = -Infinity;

  /** Solve cold stances separately, after the ward floor and camera are in
   *  place. Never carry a temporary floor or a borrowed vector across a yield. */
  *firstStances(watched: Vec3 | null): Generator<void> {
    if (this.built.storey || this.lastStep !== -Infinity) return;
    const hour = hourNow(), above = standsAloft();
    this.wardView();
    this.updateWatch(0, hour, above);
    for (const up of [false, true]) for (const walker of this.walkers) {
      if (up !== walker.above) continue;
      if (G.arena.room !== 'castle' || this.lastStep !== -Infinity) return;
      if (above === up) heroAt.set(G.player.pos.x, 0, G.player.pos.z);
      else heroAt.set(0, 0, 1e3);
      onStorey(up, () => walker.update(0, G.time, watched, hour, this.watch));
      yield;
    }
  }

  private wardView(): void {
    if (G.camera) {
      watchView.setFromProjectionMatrix(watchMatrix.copy(G.camera.matrixWorld).invert().premultiply(G.camera.projectionMatrix));
    }
  }

  private updateWatch(dt: number, hour: number, above: boolean): void {
    if (!this.watch || (import.meta.env.DEV && this.walkers.some(w => w.sentry && w.body.root.userData.rehearse))) return;
    const clear = above || Math.hypot(G.player.pos.x, G.player.pos.z - FRONT.wall - 0.94) > HERO.stops;
    const patrolling = duty('guard', hour, true) === 'work';
    this.watch.update(dt, duty('guard', hour) === 'work', patrolling, clear, patrolling || !this.patrol?.visible);
    this.built.swing?.(this.watch.open);
  }
  /** those up on the walls (data/castle.ts `Hand.up`) */
  readonly raised: Raised[] = [];

  constructor(private readonly built: Built) {}

  /** Everyone in the place left out while `draw` runs, whoever seated them (the lift's crew and the door's watch aren't of this
   *  company, and stood in the map's rooms): the minimap's picture is of the rooms alone. */
  leftOut(draw: () => void): void {
    const seen: Node[] = [];
    this.built.group.traverse((node) => { if (node.userData.folk && node.visible) seen.push(node); });
    for (const root of seen) root.visible = false;
    try { draw(); } finally { for (const root of seen) root.visible = true; }
  }

  /** The south wall and the people behind it share a camera cut. */
  showVestibule(shown: boolean): void {
    for (const w of this.walkers) w.showVestibule(shown);
  }

  /** one body built and stood in the place, what it carries in its hands */
  private *one(id: CastleSpeaker | Livery, round: readonly Stop[], up: number, start: number, nth = 0, bow = false, name?: string): Seating {
    const post = postOf(id, round[0].at[0], up, round.length > 1, !!this.built.storey);
    const body = yield* folkSteps(id, undefined, bow ? ARCHERS_POST : post);
    body.root.name = `castle ${id}`;
    body.root.userData.post = post;
    if (!this.built.storey && !up && id === 'guard' && round.length > 1) this.patrol = body.root;
    // (on the walls every other one, so neither watch leaves a side bare; in the keep the bridge's is of the small hours'
    // watch with the west side's, the treasury's of the evening's with the east side's)
    const second = up ? !this.built.storey && nth % 2 === 0 : round.length > 1 || round[0].at[0] > 0;
    // Tools added by equip stay at work when their owners leave for supper or bed.
    // Keys, tokens and their leather keepers stay on the belt throughout the walk.
    const mounts = [body.j.handL, body.j.handR, body.hands.L.vis, body.hands.R.vis, body.j.chest, body.root];
    const worn = new Set(mounts.flatMap((node) => node.children));
    const carried = equip(id, body, this.built.mats, !!this.built.storey, !!up, bow);
    const orders = id === 'castellan' ? new Orders(body, this.built.group, this.built.mats) : undefined;
    const gallery = id === 'page' && up ? new GalleryService(body, this.built.storey!) : undefined;
    const tools = mounts.flatMap((node) => node.children).filter((node) => !worn.has(node));
    // Wren keeps the strap on her cuff when she leaves Needle on the block.
    const tether = id === 'falconer' ? new Jess(body, this.built.mats) : undefined;
    const room = this.built.floorId ?? (this.built.storey ? 'castleKeep' : 'castle');
    const chat = wardTalk(body, id, { room, role: bow ? 'archer' : id, post: nth, name });
    const walker = new Walker(body, id, round, up, carried, start, this.built, second, tools,
      new Routine(id, post, !!this.built.storey), bow, chat, orders, gallery, tether);
    this.joins(body, up ? this.built.storey : undefined);
    this.walkers.push(walker);
    this.lastStep = -Infinity;
    castleBodies.set(id, body.root);
    castleHeads.set(id, body.j.head);
    if (up) this.raised.push({ body, second });
  }

  /** `body` stood in the place, drawn apart from what's still there */
  joins(body: Body, parent = this.built.group): void {
    keepApart(body.root);
    parent.add(body.root);
  }

  /** one of the castle's own, there to be talked to from then on */
  private *speaker({ id, name, round, up = 0 }: CastleFolk): Seating {
    yield* this.one(id, round, up, 0, 0, false, name);
    FOLK_THERE.add(id);
  }

  /** Build the guards while the heads are being made in parallel. Each folkSteps yields its own
   *  readiness promise to the room loader. Never detach a build from the room's opening sequence. */
  *seating(hands: readonly Hand[], folk: readonly CastleFolk[]): Seating {
    for (const [k, { livery, round, up = 0, bow }] of hands.entries()) {
      yield* this.one(livery, round, up, k * 1.7, k, bow);
      yield;
    }
    const cook = this.walkers.find(w => w.id === 'cook');
    const carrier = this.walkers.find(w => w.id === 'carrier');
    if (cook && carrier) {
      cook.waterPartner = carrier;
      carrier.waterPartner = cook;
    }
    const sentries = this.walkers.flatMap(w => w.sentry ?? []);
    const gate = sentries.find(s => s.target === INNER_WATCH.round[0]);
    const pair = sentries.filter(s => s !== gate).sort((a, b) => a.target.at[0] - b.target.at[0]);
    if (gate && pair.length === 2) {
      // West of the watch-fire, then across the foot of the keep stairs.
      this.watch = new DoorWatch(pair[0], pair[1], FRONT.wall, gate,
        [[-4.8, -5.2], [-2.65, FRONT_FOOT + 1.2], [0, FRONT_FOOT + 0.65]]);
    }
    for (const one of folk) {
      yield* this.speaker(one);
      yield;
    }
  }

  /** Where he stands, feet and all, for the animals: they're updated before the reaching arms and after them, and
   *  `update` leaves `heroAt` a kilometre off while he's on the ground (the ravens let him walk through them). */
  heroPosition(): Vec3 {
    const { x, z } = G.player.pos;
    return heroStands.set(x, groundHeight(x, z), z);
  }

  /** A frame of their day; the falconer's eyes on `watched`. Gives where the hero is, on their floor. */
  update(dt: number, t: number, watched: Vec3 | null = null): Vec3 {
    // (on the floor over theirs he's nowhere near them)
    const above = standsAloft();
    const hour = hourNow();
    // A second view still needs the hero on this floor. Keep the solved stance:
    // rewriting the base pose at zero dt loses the planted leg and hip offsets.
    // A change of hour can start a shift even with simulation time held.
    if (dt === 0 && t === this.lastStep && hour === this.lastHour) {
      return this.built.storey || above ? heroAt.set(G.player.pos.x, 0, G.player.pos.z) : heroAt.set(0, 0, 1e3);
    }
    this.lastStep = t;
    this.lastHour = hour;
    const floor = (up: boolean) => {
      if (above === up && !(this.built.hallDoor && G.player.pos.z > 12)) heroAt.set(G.player.pos.x, 0, G.player.pos.z);
      else heroAt.set(0, 0, 1e3);
      if (!up && this.built.hallDoor) {
        this.built.hallDoor.update(dt);
        this.built.swing?.(this.built.hallDoor.open);
      }
      if (!up) this.updateWatch(dt, hour, above);
      for (const walker of this.walkers) {
        if (walker.above === up) walker.update(dt, t, watched, hour, this.watch);
      }
    };
    // Solve the opposite floor first. The leg solver tracks its temporary floor
    // independently, so the player's own worker keeps its copy of the ground.
    if (this.built.storey) {
      for (const walker of this.walkers) walker.chooseFloor();
      onStorey(!above, () => floor(!above));
      floor(above);
    } else {
      // The gatehouse watch walks on a level roof. The ward still uses
      // its own relief for the lower procession.
      this.wardView();
      onStorey(false, () => floor(false));
      onStorey(true, () => floor(true));
    }
    return heroAt;
  }
}
