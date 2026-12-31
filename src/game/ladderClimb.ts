// The hall's ladder climbed, up into the attic and back down, with no fade and no jump: the hero walks to its foot,
// takes hold, goes up rung by rung (entities/climbPose.ts), and as his eyes pass the boards the attic's scene takes the
// hall's place, the same ladder under the same hands. In the two views from behind him the camera is staged beside him,
// as the front wall stands at his back; through his eyes the look is held up the ladder and the mouse still turns it a
// little (core/renderer.ts `holdEyesBy`). Odo climbs by the same `LadderRun`, on his own rig (game/odoWalk.ts).
import { Vec3 } from '../engine/api/index.ts';
import { turnBy, viewMode } from '../core/renderer';
import { SceneCamera } from './sceneCamera';
import { roomAt } from '../data/houses';
import { ATTIC_FLOOR, ATTIC_MIDDLE, HALL_LADDER } from '../data/ladders';
import { climbSpot, type Climber, type Ladder } from '../entities/climbPose';
import { atticSounds } from '../core/sounds/shutters';
import { eyesOf } from '../entities/models/readPose';
import type { Player } from '../entities/player';
import { G } from '../state';
import { clamp, damp, lerp, smooth } from '../util';

/** The hall's ladder as the attic's scene has it: its foot down in the hall, its boards at 0. */
export const atticLadder = (): Ladder => ({
  ...HALL_LADDER, y: -ATTIC_FLOOR, z: HALL_LADDER.z - ATTIC_MIDDLE + roomAt('attic'),
});

/** The climb's paces: along the ladder (m/s) and how quickly it's come to, taking hold of it and stepping off (s), and
 *  how far past the hatch's edge he steps (m). */
export const PACE = { up: 0.95, down: 1.05, gather: 2.6, hold: 0.7, off: 0.85, step: 0.62 };

export type ClimbStage = 'hold' | 'climb' | 'off' | 'done';

/** One climber on the ladder, up or down: only where his body goes and how much of him is on it. Whoever moves a body
 *  by it reads `spot` (world) and `climber`. */
export class LadderRun {
  stage: ClimbStage = 'hold';
  /** how long this stage has gone on (s) */
  t = 0;
  speed = 0;
  readonly spot = new Vec3();
  private readonly from = new Vec3();

  constructor(readonly climber: Climber, readonly way: 1 | -1, from: Vec3) {
    climber.up = way > 0 ? 0 : climber.ladder.top;
    climber.weight = 0;
    this.from.copy(from);
    this.spot.copy(from);
  }

  /** Where a climber stands before or after it: on the hall's boards, or past the hatch's edge on the attic's. */
  static stand(l: Ladder, size: number, top: boolean, out: Vec3): Vec3 {
    climbSpot(l, top ? l.top : 0, size, out);
    const ahead = top ? PACE.step : -0.1;
    out.x += Math.sin(l.facing) * ahead;
    out.z += Math.cos(l.facing) * ahead;
    return out;
  }

  /** The scene under him changed: the same ladder, as that scene has it. */
  onto(ladder: Ladder): void {
    const was = this.climber.ladder;
    this.climber.ladder = ladder;
    this.from.y += ladder.y - was.y;
    this.from.z += ladder.z - was.z;
  }

  /** A step of `dt` (s); `ceiling`: how far along the ladder he may go now (someone over him, a room not ready). */
  step(dt: number, ceiling = Infinity): void {
    const c = this.climber, l = c.ladder, size = c.hero.model.root.scale.x;
    this.t += dt;
    if (this.stage === 'hold') {
      const k = clamp(this.t / PACE.hold, 0, 1);
      c.weight = smooth(k);
      climbSpot(l, c.up, size, this.spot);
      this.spot.lerpVectors(this.from, this.spot, smooth(k));
      if (k >= 1) this.next('climb');
    } else if (this.stage === 'climb') {
      const end = this.way > 0 ? Math.min(l.top, ceiling) : 0;
      const left = Math.max(0, (end - c.up) * this.way);
      // (slowing into the end of it rather than stopping dead)
      const most = Math.min(this.way > 0 ? PACE.up : PACE.down, 0.16 + left * 2.4);
      this.speed = Math.min(damp(this.speed, most, PACE.gather, dt), most);
      if (left < 1e-3) this.speed = 0;
      c.up += this.way * Math.min(left, this.speed * dt);
      climbSpot(l, c.up, size, this.spot);
      const finish = this.way > 0 ? l.top : 0;
      if (Math.abs(finish - c.up) < 0.004) {
        c.up = finish;
        this.next('off');
      }
    } else if (this.stage === 'off') {
      const k = clamp(this.t / PACE.off, 0, 1);
      c.weight = 1 - smooth(clamp(k * 1.25, 0, 1));
      climbSpot(l, c.up, size, this.from);
      LadderRun.stand(l, size, this.way > 0, this.spot);
      this.spot.lerpVectors(this.from, this.spot, smooth(k));
      if (k >= 1) this.next('done');
    }
  }

  private next(stage: ClimbStage): void {
    this.stage = stage;
    this.t = 0;
  }
}

/** What the climb asks of the rooms: whether the attic is ready to show, and the two scenes swapped (game/atticQuest.ts
 *  hands them in, so this needs neither). */
export interface ClimbRooms { ready(): boolean; intoAttic(at: Vec3): void; intoHall(at: Vec3): void }

interface HeroClimb {
  hero: Player; way: 1 | -1; run: LadderRun | null; rooms: ClimbRooms; swapped: boolean;
  cam: SceneCamera | null; waited: number; done: () => void; ceiling: () => number;
}
let climb: HeroClimb | null = null;

/** Whether the local hero is on the ladder, or on his way to its foot. */
export const climbing = (): boolean => !!climb;
/** How far up the ladder he is (m), none off it (a harness, and Odo over him). */
export const climbedTo = (): number | null => climb?.run?.climber.up ?? null;

/** His eyes' height along the ladder over his soles, as a share of his own height. */
const EYES = 0.93;

/** The hero sent up (1) or down (-1) the ladder. `ceiling`: how far up he may go now, asked each frame. */
export function climbLadder(hero: Player, way: 1 | -1, rooms: ClimbRooms, done: () => void = () => undefined,
  ceiling: () => number = () => Infinity): boolean {
  if (climb || !hero.model.joints || !hero.model.hands || hero.seized) return false;
  const ladder = way > 0 ? HALL_LADDER : atticLadder();
  const stand = LadderRun.stand(ladder, hero.model.root.scale.x, way < 0, new Vec3());
  hero.walkTo = new Vec3(stand.x, 0, stand.z);
  climb = { hero, way, run: null, rooms, swapped: false, waited: 0, done, ceiling, cam: null };
  return true;
}

/** Everything let go, wherever he had got to: a class switch, a run's start, a partner's spawn. */
export function endClimb(): void {
  const c = climb;
  climb = null;
  if (!c) return;
  c.hero.climb = null;
  c.hero.walkTo = null;
  if (!c.run) return;
  c.hero.lift = 0;
  c.hero.drift.x = c.hero.drift.z = 0;
  c.hero.inScene = false;
  c.hero.seizedUntil = -1;
  c.cam?.end(0.9);
}

const _pos = new Vec3(), _look = new Vec3(), _stand = new Vec3(), _eye = new Vec3();

function takeHold(c: HeroClimb): void {
  const { hero, way } = c, ladder = way > 0 ? HALL_LADDER : atticLadder();
  hero.walkTo = null;
  hero.vel.set(0, 0, 0);
  hero.seize(1e6);
  hero.inScene = true;
  const climber: Climber = { hero, arms: { L: {}, R: {} }, hidden: new Set(), dt: 0, elbow: 4, up: 0, weight: 0, ladder };
  hero.climb = climber;
  c.run = new LadderRun(climber, way, new Vec3(hero.pos.x, hero.obj.position.y, hero.pos.z));
}

/** how near the ladder's foot he is to take hold (m: the hold carries him the rest of the way) */
const NEAR_FOOT = 0.1;

/** Each frame, before the hero's own update. */
export function updateLadder(dt: number): void {
  const c = climb;
  if (!c) return;
  const { hero } = c;
  if (G.mode !== 'menu' || hero !== G.player || !hero.obj.visible) return endClimb();
  if (!c.run) {
    const ladder = c.way > 0 ? HALL_LADDER : atticLadder();
    LadderRun.stand(ladder, hero.model.root.scale.x, c.way < 0, _stand);
    c.waited += dt;
    const off = Math.hypot(hero.pos.x - _stand.x, hero.pos.z - _stand.z);
    // (a key pressed on the way: he has changed his mind)
    if (off > NEAR_FOOT && (!hero.walkTo || c.waited > 8)) return endClimb();
    if (off > NEAR_FOOT) return;
    const turn = Math.atan2(Math.sin(ladder.facing - hero.facing), Math.cos(ladder.facing - hero.facing));
    // (through his eyes his body is turned by the look: the look is turned, or he never came round to the ladder)
    if (viewMode() === 'first') turnBy(clamp(turn, -4 * dt, 4 * dt));
    else hero.facing += clamp(turn, -7 * dt, 7 * dt);
    if (Math.abs(turn) > 0.05) return;
    takeHold(c);
  }
  const run = c.run!, up = run.climber.up;
  const eyes = up + hero.model.height * EYES;
  // (going down not till his eyes are under the hall's own ceiling: sooner they were between it and the roof, in the dark)
  const swapAt = HALL_LADDER.top - hero.model.height * EYES;
  if (!c.swapped && (c.way > 0 ? eyes >= HALL_LADDER.top - 0.02 : eyes <= HALL_LADDER.top - 0.3)) swap(c);
  const rungWas = Math.floor(up / run.climber.ladder.rung);
  run.step(dt, Math.min(c.ceiling(), c.way > 0 && !c.swapped && !c.rooms.ready() ? swapAt - 0.05 : Infinity));
  if (Math.floor(run.climber.up / run.climber.ladder.rung) !== rungWas) atticSounds.rung();
  hero.facing = run.climber.ladder.facing;
  if (run.stage === 'done') {
    const at = run.spot.clone();
    hero.pos.x = at.x;
    hero.pos.z = at.z;
    const { done } = c;
    endClimb();
    done();
    return;
  }
  // (his place on the floor stays by the ladder, his body carried off it: nothing on the floor pushes a man on a ladder)
  hero.drift.x = run.spot.x - hero.pos.x;
  hero.drift.z = run.spot.z - hero.pos.z;
  hero.lift = run.spot.y - hero.obj.position.y;
  film(c, dt);
}

function swap(c: HeroClimb): void {
  const { hero, way } = c, run = c.run!;
  c.swapped = true;
  const ladder = way > 0 ? atticLadder() : HALL_LADDER;
  const held = run.climber;
  LadderRun.stand(ladder, hero.model.root.scale.x, way > 0, _stand);
  if (way > 0) c.rooms.intoAttic(_stand); else c.rooms.intoHall(_stand);
  // (going into a room puts him down on its floor: he's still on the ladder)
  run.onto(ladder);
  hero.climb = held;
  hero.inScene = true;
  hero.seizedUntil = G.time + 1e6;
}

/** The camera beside him, from inside whichever scene shows. */
function film(c: HeroClimb, dt: number): void {
  if (viewMode() === 'first') {
    c.cam?.end(0.3);
    c.cam = null;
    return;
  }
  // (glided to from where the view was, but from out past the hall's front wall, which it would pass through)
  const outside = c.way > 0 && viewMode() === 'third' && G.camera.position.z > HALL_LADDER.z + 0.9;
  if (!c.cam) (c.cam = new SceneCamera()).begin(!outside);
  const { spot } = c.run!, l = c.run!.climber.ladder;
  const inAttic = l.y < 0, top = viewMode() === 'top';
  // (coming in from above, the roof is open over him till the camera is under it)
  c.cam.staged.overRoof = top && !inAttic && G.camera.position.y > l.y + ATTIC_FLOOR + 0.6 ? l.y : undefined;
  if (inAttic) {
    // (from up the attic, low by the boards, as he comes up out of the light below)
    _look.set(l.x, clamp(spot.y + 1.2, 0.35, 1.15), spot.z);
    _pos.set(l.x - (top ? 1.7 : 1.35), top ? 1.75 : 1.2, spot.z - 2.7);
    c.cam.follow(1, _pos, _look, 52, dt);
    return;
  }
  // (from the hall's floor by the aisle, rising with him a little behind)
  const k = clamp(c.run!.climber.up / l.top, 0, 1);
  _look.set(l.x, spot.y + 1.15, spot.z - 0.1);
  _pos.set(l.x - lerp(2.6, 2.1, k), lerp(l.y + 1.9, spot.y + 0.9, 0.85), spot.z - lerp(top ? 2.4 : 1.7, 1.6, k));
  _pos.y = Math.min(_pos.y, l.y + ATTIC_FLOOR - 0.45);
  c.cam.follow(0, _pos, _look, top ? 50 : 54, dt);
}

/** Through his eyes: where they are and their look, at his hands on the rungs and then ahead over the boards. */
export function climbEyes(pos: Vec3, look: Vec3): boolean {
  const run = climb?.run;
  if (!run || run.climber.weight < 0.02) return false;
  const { hero } = climb!, head = hero.model.joints!.head, eyes = eyesOf(head);
  pos.set(0, 0, 0);
  if (eyes.length) {
    for (const e of eyes) pos.add(e.getWorldPosition(_eye));
    pos.divideScalar(eyes.length);
  } else head.getWorldPosition(pos);
  const l = run.climber.ladder, near = clamp((l.top - run.climber.up - 1.1) / 1.2, 0, 1);
  // (his head's own small nods kept off the view)
  const steady = run.spot.y + hero.model.height * EYES;
  pos.y = lerp(steady, pos.y, 0.35);
  // (level with his hands at work on the rungs, a little under his eyes: looking up, there were none in the view)
  const pitch = -0.14 * smooth(near) * run.climber.weight;
  look.set(Math.sin(l.facing) * Math.cos(pitch), Math.sin(pitch), Math.cos(l.facing) * Math.cos(pitch));
  return true;
}

/** The local hero's climb as his partners are told it: how far up he is, how much of him is on the ladder, and his body's
 *  way off his place on the floor (m: across, up, along); none off it. */
export type ClimbSaid = [up: number, weight: number, x: number, y: number, z: number];
export function climbSaid(p: Player): ClimbSaid | undefined {
  if (!climb?.run || climb.hero !== p || !p.climb) return undefined;
  return [p.climb.up, p.climb.weight, p.drift.x, p.lift, p.drift.z].map((v) => Math.round(v * 1000) / 1000) as ClimbSaid;
}

/** how quickly a partner's copy goes to what his game last said (1/s: it's said some 20 times a second) */
const FOLLOW = 14;
/** A partner's climb shown as his game says it, on the ladder of the scene he's in, or his feet given back to the floor. */
export function showClimb(p: Player, said: ClimbSaid | undefined, inAttic: boolean, dt: number): void {
  const ok = Array.isArray(said) && said.length === 5 && said.every((v) => Number.isFinite(v) && Math.abs(v) < 12);
  if (!ok || !p.model.joints || !p.model.hands) {
    if (p.climb) p.drift.x = p.drift.z = 0;
    p.climb = null;
    return;
  }
  const [up, weight, x, y, z] = said, ladder = inAttic ? atticLadder() : HALL_LADDER;
  // (new on it, or come through the hatch: shown there at once, not slid there)
  const fresh = !p.climb || p.climb.ladder.y !== ladder.y;
  p.climb ??= { hero: p, arms: { L: {}, R: {} }, hidden: new Set(), dt, elbow: 4, up, weight, ladder };
  const c = p.climb, to = (from: number, v: number) => (fresh ? v : damp(from, v, FOLLOW, dt));
  c.ladder = ladder;
  c.up = to(c.up, up);
  c.weight = clamp(to(c.weight, weight), 0, 1);
  p.drift.x = to(p.drift.x, x);
  p.drift.z = to(p.drift.z, z);
  p.lift = fresh ? y : damp(p.liftWas ?? y, y, FOLLOW, dt);
  p.liftWas = p.lift;
}

/** How far his arms are in the world and not in the view, through his eyes (core/renderer's `viewArms`). */
export const climbArmWeight = (): number | undefined =>
  (climb?.run && viewMode() === 'first' ? climb.run.climber.weight : undefined);
