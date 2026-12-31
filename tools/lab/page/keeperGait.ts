// What `lab tavern` reads of the keeper's walk each frame (page/tavern.ts's `Watch`), and of his ways about the room:
// his feet never across each other nor striking, his knees bent through his walk (in his stance and more in his swing),
// no stop on a way to turn and set off again, no whole-body turn left and
// right as he walks, and the floor he walks clear
// of every stool and table (the ways he plans: keeperWays.ts). From
// Kenneth's round 3 of #704: "his leg is basically straight in the walking animation", "when he turns, his feet end up
// crossing each other... They just hit each other", "he does a bunch of these turns where he stops walking and looks
// left and right", "he walks through a bar chair".
import { Maths, Node, Quat, Vec3 } from './sceneApi.ts';
import type { Keeper } from '../../../src/entities/models/keeper';
import type { TavernKeeper } from '../../../src/world/tavernKeeper';
import type { Seat } from '../../../src/world/seats';
import { STEER } from '../../../src/data/tavern';
import { furniture, type Circle } from './keeperWays';

/** the least his ankles stand apart across his facing (m: a foot across the other is below 0) and the least they
 *  stand apart at all (m: closer, his boots strike) */
// (both feet planted, his footprints: a swinging foot passes the planted one close in every step, a hero's too, whose
// footprints `lab gait` holds 10 to 15 cm apart across the way, nearly in a line)
export const FEET_ACROSS_LEAST = 0.02, FEET_LEAST = 0.1;
/** the furthest a planted foot may turn on its ball in a frame as he turns
 * about where he stands (degrees: his hips turn
 *  9 at their quickest, and the foot goes round after them) */
export const FOOT_SWINGS_MOST = 15;
/** the least his knees bend walking at his pace: the standing leg's on average, and the swinging leg's at its most
 *  (degrees: a walker's knee takes his weight a little bent and folds to clear the toes) */
export const STANCE_KNEE_LEAST = 7, SWING_KNEE_LEAST = 38;
/** the least his hips stand over the floor as he walks (m), by how fast he
 * goes (m/s): 0.97 standing, 0.89 at a stride's
 *  ends at 1.45 m/s, and 0.871 at his fastest, a cider carried 10 m to the round table, on `main` too: a longer stride
 *  is a lower one (judged by the fastest he went in the stride he's in: slowing for a bend from 1.6 m/s, he ends it
 *  at 1.27 with the stride he began). Set off on the wrong foot, a boot was
 * left 70 cm behind him and they sank to 0.77, #1689 */
export const HIPS_LEAST = { slow: 0.88, fast: 0.86, from: 1.5, to: 1.6 };
const hipsLeast = (pace: number) => {
  const share = Math.min(1, Math.max(0, (pace - HIPS_LEAST.from) / (HIPS_LEAST.to - HIPS_LEAST.from)));
  return HIPS_LEAST.slow + (HIPS_LEAST.fast - HIPS_LEAST.slow) * share;
};
/** the frames of a stride */
const A_STRIDE = 30;
/** how fast he walks to count as walking at pace, and as stopped (m/s), and how many frames stopped make a stop */
const AT_PACE = 0.7, STOPPED = 0.15, STOP_FRAMES = 6;
/** a stop begun with his way this far behind him is his turn back, not a stop on his way (rad: `STEER.back`) */
const TURNING_BACK = STEER.back;
/** a turn this fast counts as turning (rad/s), and a turn one way then the other within this many frames, walking,
 *  is a whole-body turn left and right */
const TURNING = 1.0, ZIGZAG_WITHIN = 30;
/** how near any stool's or table's edge the middle of his body may come walking (m: his hips' half-width less a
 *  brush); a planned way's: keeperWays.ts) */
export const WALKED_CLEAR = 0.13;

/** The worst of something seen, and where. */
class Worst {
  value = -Infinity;
  at = '';
  see(value: number, at: () => string): void {
    if (value <= this.value) return;
    this.value = value;
    this.at = at();
  }
}

const _q = new Quat(), _roomQ = new Quat(), _fwd = new Vec3();
/** the way his pelvis faces on the floor (rad, the room's: 0 to +z) */
function pelvisHeading(keeper: Keeper, room: Node): number {
  room.getWorldQuaternion(_roomQ).invert();
  _fwd.set(0, 0, 1).applyQuaternion(keeper.joints.hips.getWorldQuaternion(_q)).applyQuaternion(_roomQ);
  return Math.atan2(_fwd.x, _fwd.z);
}

/** the mean of his feet's headings on the floor (rad, the room's: 0 to +z) */
export function feetHeading(keeper: Keeper, room: Node): number {
  room.getWorldQuaternion(_roomQ).invert();
  let sx = 0, sz = 0;
  for (const ankle of keeper.ankles) {
    _fwd.set(0, 0, 1).applyQuaternion(ankle.getWorldQuaternion(_q)).applyQuaternion(_roomQ);
    sx += _fwd.x;
    sz += _fwd.z;
  }
  return Math.atan2(sx, sz);
}

/** a hinge joint's bend (degrees), from its turn */
const bendOf = (joint: Node) => Maths.radToDeg(2 * Math.acos(Math.min(1, Math.abs(joint.quaternion.w))));

/** His walk frame by frame. */
export class GaitWatch {
  /** feet: the least apart across him (negative: crossed), and the least apart at all */
  readonly across = new Worst();
  /** his quickest turn about where he stands (rad/s) */
  spotTurn = 0;
  readonly near = new Worst();
  /** the furthest a planted foot turned in a frame, standing or turning on the spot (degrees) */
  readonly swung = new Worst();
  /** each foot's turn in the world a frame ago while it's planted (rad), or null */
  private readonly footYaws: (number | null)[] = [null, null];
  /** this frame set a new worst crossing (the measure pictures it) */
  newWorst = false;
  /** knees walking at pace: the standing leg's bends, and the swinging leg's most */
  private stanceSum = 0;
  private stanceFrames = 0;
  readonly swing = new Worst();
  /** his hips' lowest walking at pace (negated), and the furthest they were under what that pace leaves them */
  readonly hips = new Worst();
  readonly sunk = new Worst();
  /** how fast he went each frame of the last stride (m/s) */
  private readonly paces: number[] = [];
  /** stops on a way: frames stopped since he was last at pace in this walk, and the stops counted */
  stops = 0;
  stopAt = '';
  private stoppedFor = 0;
  private wasAtPace = false;
  /** how far off his way he faced at his last frame at pace (rad) */
  private offAtPace = 0;
  private walkWas = '';
  /** turns one way then the other walking: the last turn's sign and its frame */
  zigzags = 0;
  zigzagAt = '';
  private lastTurn = 0;
  private lastTurnFrame = -999;
  private frame = 0;
  private yawWas: number | null = null;
  private readonly rates: number[] = [];
  /** his body's middle against the stools and tables, walking */
  readonly walked = new Worst();
  private circles: Circle[] | null = null;
  private readonly a = new Vec3();
  private readonly b = new Vec3();
  private readonly c = new Vec3();
  private readonly d = new Vec3();
  private readonly rootWas = new Vec3();

  forget(): void {
    this.yawWas = null;
    this.footYaws.fill(null);
    this.stoppedFor = 0;
    this.wasAtPace = false;
    this.lastTurn = 0;
    this.rates.length = 0;
  }

  read(tv: TavernKeeper, keeper: Keeper, seats: readonly Seat[], doing: string): void {
    this.frame++;
    const room = keeper.root.parent!, yaw = keeper.root.rotation.y, speed = tv.body().speed;
    // --- his feet against each other, in the room's frame across his facing ---
    const feet: [Vec3, Vec3] = [this.a, this.b];
    keeper.feet(feet);
    room.worldToLocal(this.a);
    room.worldToLocal(this.b);
    // (across the way his pelvis faces: the heroes' gait turns a planted foot on its ball, so the feet's own headings
    // say nothing of which side of him each stands)
    // (and his footprints as the feet themselves point: turning on the spot his pelvis leads them, the feet pivoting
    // after it)
    // (moving, across the way he travels, as `lab gait` measures a hero's footprints: the heroes' gait turns his pelvis
    // towards his travel, and across a pelvis turned 20 degrees a 50 cm stride read as 17 cm sideways)
    const at = room.worldToLocal(keeper.root.getWorldPosition(this.c));
    const onWalk = /walk|way/.test(tv.doing().step);
    const going = Math.hypot(at.x - this.rootWas.x, at.z - this.rootWas.z) * 60;
    this.paces.push(going);
    if (this.paces.length > A_STRIDE) this.paces.shift();
    const travel = onWalk && going > 0.3 ? Math.atan2(at.x - this.rootWas.x, at.z - this.rootWas.z) : null;
    // (each ankle across and along him, his facing's frame: how his feet stood)
    const inHim = (v: Vec3) => {
      const dx = v.x - at.x, dz = v.z - at.z;
      return `${((dx * Math.cos(yaw) - dz * Math.sin(yaw)) * 100).toFixed(0)},` +
        `${((dx * Math.sin(yaw) + dz * Math.cos(yaw)) * 100).toFixed(0)}`;
    };
    const where =
      `at ${at.x.toFixed(2)}, ${at.z.toFixed(2)}, his body going ${going.toFixed(2)} m/s, his ankles across,along ` +
      `him (cm) ${inHim(this.a)} and ${inHim(this.b)}`;
    this.rootWas.copy(at);
    const heading = travel ?? pelvisHeading(keeper, room);
    const across = (this.a.x - this.b.x) * Math.cos(heading) - (this.a.z - this.b.z) * Math.sin(heading);
    const bothDown = keeper.legs.feet.every((foot) => foot.state === 'plant');
    const apart = Math.hypot(this.a.x - this.b.x, this.a.z - this.b.z);
    // (standing and turning on the spot, where his feet crossed: a walking
    // stride is nearly in a line, a hero's too, and
    // on a curve the line from one footprint to the next runs a few cm across his way, pictured as an ordinary stride)
    if (bothDown && travel === null) {
      const was = this.across.value;
      this.across.see(
        -across,
        () =>
          `${doing}, his footprints ${(across * 100).toFixed(1)} cm apart across him, ${where}` +
          (across < FEET_ACROSS_LEAST ? `, ${tv.doing().where}` : '')
      );
      this.newWorst = this.across.value > was && across < FEET_ACROSS_LEAST;
      this.near.see(-apart, () => `${doing}, his planted ankles ${(apart * 100).toFixed(1)} cm apart, ${where}`);
    }
    // --- a planted foot, turned on its ball in one frame ---
    keeper.legs.feet.forEach((foot, side) => {
      const was = this.footYaws[side], planted = foot.state === 'plant';
      this.footYaws[side] = planted ? foot.yaw : null;
      if (was === null || !planted || travel !== null) return;
      const turned = Maths.radToDeg(Math.abs(Math.atan2(Math.sin(foot.yaw - was), Math.cos(foot.yaw - was))));
      this.swung.see(turned, () => `his ${side ? 'right' : 'left'} by ${turned.toFixed(0)}°, ${doing}, ${where}`);
    });
    // --- his knees at pace ---
    const knees = [bendOf(keeper.joints.kneeL), bendOf(keeper.joints.kneeR)];
    if (speed > AT_PACE) {
      this.stanceSum += Math.min(...knees);
      this.stanceFrames++;
      this.swing.see(Math.max(...knees), () => doing);
      const hips = keeper.root.worldToLocal(keeper.joints.hips.getWorldPosition(this.d)).y;
      const least = hipsLeast(Math.max(...this.paces)),
        said = () => `${hips.toFixed(3)} m over the floor, ${doing}, ${where}, at least ${least.toFixed(2)}`;
      this.hips.see(-hips, said);
      this.sunk.see(least - hips, said);
    }
    // --- stops on a way: at pace, stopped a while, still on the same walk ---
    const walking = /walk|way/.test(tv.doing().step);
    const walk = walking ? `${tv.doing().job}: ${tv.doing().step}` : '';
    if (walk !== this.walkWas) {
      this.wasAtPace = false;
      this.stoppedFor = 0;
    }
    this.walkWas = walk;
    if (walking) {
      if (speed > AT_PACE) {
        // (not a stop to turn back: his way turned behind him, he brakes and turns on the spot, round 9)
        const back = this.offAtPace > TURNING_BACK;
        if (this.stoppedFor >= STOP_FRAMES && this.wasAtPace && !back) {
          this.stops++;
          this.stopAt ||= doing;
        }
        this.wasAtPace = true;
        this.stoppedFor = 0;
        const off = tv.doing().asked - tv.doing().facing;
        this.offAtPace = Math.abs(Math.atan2(Math.sin(off), Math.cos(off)));
      } else if (speed < STOPPED && this.wasAtPace) this.stoppedFor++;
    }
    // --- whole-body turns one way then the other, walking ---
    if (this.yawWas !== null) {
      const rate = Math.atan2(Math.sin(yaw - this.yawWas), Math.cos(yaw - this.yawWas)) * 60;
      this.rates.push(rate);
      // (turned about where he stands: his quickest)
      if (speed < 0.1) this.spotTurn = Math.max(this.spotTurn, Math.abs(rate));
      if (this.rates.length > 30) this.rates.shift();
      // (while walking on: turned on the spot as he comes to his place, after curving in the other way, is his arrival)
      if (walking && speed > 0.3 && Math.abs(rate) > TURNING) {
        const sign = Math.sign(rate);
        if (this.lastTurn && sign !== this.lastTurn && this.frame - this.lastTurnFrame < ZIGZAG_WITHIN) {
          this.zigzags++;
          this.zigzagAt ||= `${doing} at ${keeper.root.position.x.toFixed(2)}, ${
            keeper.root.position.z.toFixed(2)
          }, speed ${
            speed.toFixed(2)
          }, its turns (rad/s) ${
            this.rates.map(r => r.toFixed(1)).join(' ')
          }`;
        }
        if (sign !== this.lastTurn || this.frame - this.lastTurnFrame < ZIGZAG_WITHIN)
          this.lastTurnFrame = this.frame;
        this.lastTurn = sign;
      }
    }
    this.yawWas = yaw;
    // --- his middle against the stools and tables while he walks ---
    if (walking && speed > 0.1) {
      this.circles ??= furniture(seats);
      const at = room.worldToLocal(keeper.root.getWorldPosition(this.a));
      for (const c of this.circles)
        this.walked.see(
          -(Math.hypot(at.x - c.x, at.z - c.z) - c.r),
          () =>
            `${doing}, his middle ${(Math.hypot(at.x - c.x, at.z - c.z) - c.r).toFixed(2)} m from ${c.name}'s edge at ${
              at.x.toFixed(2)
            }, ${
              at.z.toFixed(2)
            }`
        );
    }
  }

  stanceKnee(): number {
    return this.stanceFrames ? this.stanceSum / this.stanceFrames : 0;
  }

  problems(): string[] {
    const out: string[] = [];
    if (-this.across.value < FEET_ACROSS_LEAST) out.push(`his feet crossed: ${this.across.at}`);
    if (-this.near.value < FEET_LEAST) out.push(`his feet struck each other: ${this.near.at}`);
    if (this.swung.value > FOOT_SWINGS_MOST) {
      out.push(`a planted foot of his swung round in a frame: ${this.swung.at} (at most ${FOOT_SWINGS_MOST}°)`);
    }
    if (this.stanceFrames && this.stanceKnee() < STANCE_KNEE_LEAST)
      out.push(
        `his standing knee was straight walking (${this.stanceKnee().toFixed(1)}° on average, at least ` +
        `${STANCE_KNEE_LEAST})`
      );
    if (this.stanceFrames && this.swing.value < SWING_KNEE_LEAST)
      out.push(
        `his swinging knee hardly bent walking (${this.swing.value.toFixed(0)}° at most, at least ${SWING_KNEE_LEAST})`
      );
    if (this.sunk.value > 0) out.push(`his hips sank as he walked: ${this.sunk.at}`);
    if (!this.stanceFrames) out.push('he never walked at his pace');
    if (this.stops) out.push(`he stopped on his way ${this.stops} times (first: ${this.stopAt})`);
    if (this.zigzags) out.push(`he turned left and right walking ${this.zigzags} times (first: ${this.zigzagAt})`);
    if (-this.walked.value < WALKED_CLEAR) out.push(`he walked into the furniture: ${this.walked.at}`);
    return out;
  }

  said(): string {
    return (
      `his walk: his feet at least ${(-this.across.value * 100).toFixed(1)} cm apart across him (${
        this.across.at
      }) and ` +
      `${(-this.near.value * 100).toFixed(1)} cm apart at all; a planted foot turned at most ` +
      `${Math.max(0, this.swung.value).toFixed(0)}° in a frame (${this.swung.at}); his knees walking ` +
      `${this.stanceKnee().toFixed(1)}° standing on average, ` +
      `${this.swing.value.toFixed(0)}° swinging at most; his hips at least ${(-this.hips.value).toFixed(2)} m up; ` +
      `${this.stops} stops and ${this.zigzags} left-right turns on his ways; ` +
      `turned on the spot at up to ${this.spotTurn.toFixed(1)} rad/s (a half turn in ` +
      `${(Math.PI / Math.max(this.spotTurn, 1e-3)).toFixed(1)} s); ` +
      `his middle at least ${(-this.walked.value).toFixed(2)} m from a stool's or table's edge (${this.walked.at})`
    );
  }
}
