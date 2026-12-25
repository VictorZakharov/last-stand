// The castle's folk going about their day, in the ward and in the keep alike (data/castle.ts, data/castleKeep.ts: who's
// where and their rounds): each walks from stop to stop of their round and does there what they do, looks up as the hero
// comes by, stops for him, and turns to him as they're talked to. Their heads are made in workers, begun as he nears the
// place (ahead.ts); one whose head hasn't come soon after he goes in walks in as it does (`seating`).
import { Color, Node, Vec3 } from '../../engine/api/index.ts';
import {
  FOLK_NOW, FOLK_THERE, PLACES, TALK_FROM, type CastleFolk, type CastleSpeaker, type Hand, type Livery, type Stop,
} from '../../data/castle';
import { perfClock } from '../../core/perfClock';
import { builtInSlices } from '../../entities/models/steps';
import { particles } from '../../fx/particles';
import { G } from '../../state';
import { standsAloft } from '../ground';
import type { Obstacle } from '../../types';
import type { Sitter } from '../../ui/guide/folkPortraits';
import { damp, rand } from '../../util';
import { keepApart } from '../rooms';
import { act, equip, SPEAR, struck } from './acts';
import { folkMade, folkSteps, readyFolk, type Body, type Doing } from './folk';
import type { CastleMats } from './mats';
import { castleSitters, castleTalk } from './talking';

/** What they stand in: their place's group, its materials and what a body is kept off. */
export interface Built { group: Node; mats: CastleMats; obstacles: Obstacle[] }
/** building that gives the frame back between its steps, and what it waits for */
export type Seating<T = void> = Generator<void | PromiseLike<unknown>, T, undefined>;

/** how long the way in waits for their heads, all told (ms) */
const HEADS_MOST = 1200;
/** what's built of one who comes in later, a frame (ms) */
const LATE_SLICE_MS = 4;

/** how fast they walk (m/s), how quickly they set off and stop, and how quickly they turn (per s) */
const PACE = { walk: 0.95, ease: 5, turn: 5 };
/** one of them stands for the hero this far ahead of them, looks up at him from this far, and one who's talked to waits
 *  for him within this (m) */
const HERO = { stops: 1.05, looked: 5, waits: 2.4 };
/** how high off the ground the hero's face is (m) */
const FACE = 1.6;
const SPARK = { from: new Color(0xffd890), to: new Color(0xff5a10) };

/** the hero's place in theirs, on the floor (told by `Company.update`) */
const heroAt = new Vec3();

/** the way from `from` to `to`, wrapped (rad) */
const between = (from: number, to: number): number => Math.atan2(Math.sin(to - from), Math.cos(to - from));

/** One of the folk going about their round. */
class Walker {
  private stop = 0;
  private done = 0;
  private speed = 0;
  private walking = false;
  private facing: number;
  private readonly at: { x: number; z: number };
  private readonly doing: Doing = { speed: 0, goal: null, lean: 0, turn: 0, left: null, right: null, look: null };
  private readonly lookAt = new Vec3();
  private readonly goal = { x: 0, z: 0 };

  constructor(readonly body: Body, private readonly id: CastleSpeaker | Livery, private readonly round: readonly Stop[],
    private readonly up: number, private readonly carried: ((t: number, speed: number) => void) | null, start: number) {
    const [first] = round;
    this.at = { x: first.at[0], z: first.at[1] };
    this.facing = first.facing;
    this.done = start;
    body.root.position.set(this.at.x, up, this.at.z);
    body.root.rotation.y = this.facing;
  }

  /** whether the hero's in their way, near ahead of them */
  private blocked(way: number): boolean {
    const dx = heroAt.x - this.at.x, dz = heroAt.z - this.at.z;
    return Math.hypot(dx, dz) < HERO.stops && Math.abs(between(way, Math.atan2(dx, dz))) < 1.1;
  }

  update(dt: number, t: number, watched: Vec3 | null): void {
    const { doing, at, body } = this;
    const speaks = this.id in FOLK_NOW;
    const talked = castleTalk.with === this.id;
    const near = Math.hypot(heroAt.x - at.x, heroAt.z - at.z);
    const waits = speaks && (talked || near < HERO.waits);
    const stop = this.round[this.stop];
    let wanted = 0, face = stop.facing;
    if (this.walking) {
      const dx = stop.at[0] - at.x, dz = stop.at[1] - at.z;
      const left = Math.hypot(dx, dz);
      const way = Math.atan2(dx, dz);
      if (left < 0.04) {
        this.walking = false;
        this.done = 0;
      } else {
        face = way;
        // (turned towards it first, then off; slowing into the stop; held while the hero's in the way or by them)
        const turned = Math.abs(between(this.facing, way)) < 0.7;
        if (turned && !waits && !this.blocked(way)) wanted = Math.min(PACE.walk, 0.12 + left * 2.2);
        else if (waits) face = Math.atan2(heroAt.x - at.x, heroAt.z - at.z);
      }
      this.speed = damp(this.speed, wanted, PACE.ease, dt);
      const step = Math.min(this.speed * dt, left);
      if (left > 1e-4) {
        at.x += (dx / left) * step;
        at.z += (dz / left) * step;
      }
      this.goal.x = left > 1e-4 ? (dx / left) * this.speed : 0;
      this.goal.z = left > 1e-4 ? (dz / left) * this.speed : 0;
    } else {
      this.speed = damp(this.speed, 0, PACE.ease * 2, dt);
      this.goal.x = this.goal.z = 0;
      const before = this.done;
      this.done += dt;
      if (stop.deed === 'hammer' && !talked && struck(before, this.done)) this.sparks();
      if (this.done > stop.secs && this.round.length > 1 && !waits) {
        this.stop = (this.stop + 1) % this.round.length;
        this.walking = true;
      }
    }
    if (talked) face = Math.atan2(heroAt.x - at.x, heroAt.z - at.z);
    this.facing += between(this.facing, face) * Math.min(1, dt * PACE.turn);
    body.root.position.set(at.x, this.up, at.z);
    body.root.rotation.y = this.facing;
    doing.speed = this.speed;
    doing.goal = this.goal;
    const settled = !this.walking && Math.abs(between(this.facing, stop.facing)) < 0.35;
    act(settled && !talked ? stop.deed : 'stand', this.done, doing);
    if (this.id === 'guard') doing.right = SPEAR.wrist;
    if (this.id === 'carrier' && !doing.left) {
      doing.left = YOKE.left;
      doing.right = YOKE.right;
    }
    doing.look = this.looks(t, near, talked, settled ? stop : null, watched);
    body.pose(dt, t + this.up, doing, this.up === 0);
    this.carried?.(t, this.speed);
    if (speaks) this.tellWhere();
  }

  /** where they look: at him as he comes by, at what they're doing, or about them */
  private looks(t: number, near: number, talked: boolean, stop: Stop | null, watched: Vec3 | null): Vec3 | null {
    const { lookAt, at, facing } = this;
    const busy = stop && ['hammer', 'ledger', 'groom', 'stir', 'draw', 'fold', 'knead', 'lay', 'polish', 'prune'].includes(stop.deed);
    if (talked || (near < HERO.looked && !busy && this.id !== 'guard')) return lookAt.set(heroAt.x, FACE, heroAt.z);
    if (stop?.deed === 'falcon' && watched) return lookAt.copy(watched);
    const about = busy || !stop ? 0 : 0.55 * Math.sin(t * 0.31 + this.up + at.x);
    const down = busy ? 0.75 : 1.55;
    const far = busy ? 0.75 : 6;
    return lookAt.set(at.x + Math.sin(facing + about) * far, this.up + down, at.z + Math.cos(facing + about) * far);
  }

  /** the sparks off the anvil as the hammer lands */
  private sparks(): void {
    const [x, z] = PLACES.anvil;
    for (let k = 0; k < 9; k++) {
      particles.glow.spawn({
        x, y: 0.88, z, vx: rand(-1.6, 1.6), vy: rand(0.8, 2.6), vz: rand(-1.6, 1.6), life: rand(0.25, 0.6), size: 0.045,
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
    const far = Math.hypot(dx, dz) || 1;
    now.stand[0] = this.at.x + (dx / far) * TALK_FROM;
    now.stand[1] = this.at.z + (dz / far) * TALK_FROM;
  }
}

/** the carrier's hands on his yoke */
const YOKE = { left: new Vec3(0.42, 1.44, 0.06), right: new Vec3(-0.42, 1.44, 0.06) };

/** those whose heads are made, so another of each can be built at once for their portrait */
const headed = new Set<CastleSpeaker>();
/** Another of `id` built for their portrait (ui/guide/folkPortraits.ts), stood looking at the camera. */
function sitterOf(id: CastleSpeaker): Generator<void, Sitter, undefined> | null {
  if (!headed.has(id)) return null;
  return (function* () {
    const steps = folkSteps(id);
    let step = steps.next();
    // (what it would wait for has come already)
    for (; !step.done; step = steps.next()) yield;
    const body = step.value;
    const eyes: Node[] = [];
    body.root.traverse((node) => { if (node.name === 'eye') eyes.push(node); });
    const doing: Doing = { speed: 0, goal: null, lean: 0, turn: 0, left: null, right: null, look: null };
    const look = (dt: number, at: Vec3): void => {
      doing.look = at;
      body.pose(Math.max(dt, 1e-3), 0, doing, false);
    };
    return { root: body.root, head: body.j.head, eyes, look };
  })();
}

const nextFrame = (): Promise<void> => new Promise((resolve) => { requestAnimationFrame(() => resolve()); });

/** Those of the castle's folk who are in one place. */
export class Company {
  private readonly walkers: Walker[] = [];
  /** those up on the walls (data/castle.ts `Hand.up`) */
  readonly raised: Body[] = [];

  constructor(private readonly built: Built) {}

  /** one body built and stood in the place, what it carries in its hands */
  private *one(id: CastleSpeaker | Livery, round: readonly Stop[], up: number, start: number): Seating {
    const body = yield* folkSteps(id);
    body.root.name = `castle ${id}`;
    const walker = new Walker(body, id, round, up, equip(id, body, this.built.mats), start);
    this.joins(body);
    this.walkers.push(walker);
    if (up) this.raised.push(body);
    // (one who never leaves their place is stood round)
    else if (round.length === 1) this.built.obstacles.push({ x: round[0].at[0], z: round[0].at[1], r: 0.3, h: 1.8 });
  }

  /** `body` stood in the place, drawn apart from what's still there */
  joins(body: Body): void {
    keepApart(body.root);
    this.built.group.add(body.root);
  }

  /** one of the castle's own, there to be talked to from then on */
  private *speaker({ id, round }: CastleFolk): Seating {
    yield* this.one(id, round, 0, 0);
    headed.add(id);
    FOLK_THERE.add(id);
    castleSitters.of = sitterOf;
  }

  /** `hands` and then `folk` built, a piece a step (the garrison first: most of it waits on no head). Those whose
   *  heads don't come within `HEADS_MOST` are left to come in after him, unless a harness has every room `whole`. */
  *seating(hands: readonly Hand[], folk: readonly CastleFolk[], whole: boolean): Seating {
    const all: { id: CastleSpeaker | Livery; seat: () => Seating }[] = [
      ...hands.map(({ livery, round, up = 0 }, k) => ({ id: livery, seat: () => this.one(livery, round, up, k * 1.7) })),
      ...folk.map((one) => ({ id: one.id, seat: () => this.speaker(one) })),
    ];
    const late: typeof all = [];
    const until = perfClock.now() + HEADS_MOST;
    for (const one of all) {
      const left = until - perfClock.now();
      if (!folkMade(one.id) && (whole || left > 0)) {
        const coming = readyFolk(one.id);
        yield whole ? coming : Promise.race([coming, new Promise<void>((resolve) => { setTimeout(resolve, left); })]);
      }
      if (folkMade(one.id)) yield* one.seat();
      else late.push(one);
      yield;
    }
    if (late.length) {
      this.comeIn(late).catch((error: unknown) => console.error("the castle's folk who come in later:", error));
    }
  }

  /** each of `late` built as their head comes, a little a frame, the place shown meanwhile */
  private async comeIn(late: readonly { id: CastleSpeaker | Livery; seat: () => Seating }[]): Promise<void> {
    for (const { id, seat } of late) {
      await readyFolk(id);
      await builtInSlices(seat(), nextFrame, LATE_SLICE_MS);
    }
  }

  /** A frame of their day; the falconer's eyes on `watched`. Gives where the hero is, on their floor. */
  update(dt: number, t: number, watched: Vec3 | null = null): Vec3 {
    // (on the floor over theirs he's nowhere near them)
    if (standsAloft()) heroAt.set(0, 0, 1e3);
    else heroAt.set(G.player.pos.x, 0, G.player.pos.z);
    for (const walker of this.walkers) walker.update(dt, t, watched);
    return heroAt;
  }
}
