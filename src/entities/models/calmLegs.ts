// An unhurried figure's legs, eased over the leg IK's (Brother Hollis's): the gait that plants his feet is the heroes',
// made to turn on a foe in a frame or two (a foot stepped round in 0.12 s, a stride squeezed into what's left of its
// window, the hips dropped for a foot out of reach), and on an old man at his table each was a snap: a knee turned 54
// degrees in a frame and his hips' speed changed 61 m/s in a second (`lab scholar`). So each foot goes to where the IK
// has it as a thing with weight does, its speed gathered and lost, and so do the way its knee points, his hips to their
// height and the walk's rise and sway of them, and each leg is solved again onto its foot. A planted foot stays where
// it's planted: only its going there is eased.
import { Mat4, Quat, Vec3 } from '../../engine/api/index.ts';
import { tunable } from '../../core/tuning';
import { smooth } from '../../util';
import { reachArm, type Joints } from './rig';

/** a leg's joints, thigh to ankle */
type Leg = readonly [Joints['thighL'], Joints['kneeL'], Joints['ankleL']];

const target = new Vec3(), pole = new Vec3(), off = new Vec3(), gathered = new Vec3();
const foot = new Quat(), over = new Quat(), hips = new Quat(), at = new Vec3(), scale = new Vec3();

/** `value` and its `speed` moved on `dt` towards `to` as a weight on a damped spring goes, `quick` (1/s), never past it
 *  from rest. */
function easeOn(value: Vec3, speed: Vec3, to: Vec3, quick: number, dt: number): void {
  const left = Math.exp(-quick * dt);
  off.subVectors(value, to);
  gathered.copy(speed).addScaledVector(off, quick).multiplyScalar(dt);
  value.copy(off).add(gathered).multiplyScalar(left).add(to);
  speed.addScaledVector(gathered, -quick).multiplyScalar(left);
}

/** `turn` as an axis times its angle (rad), the short way round. */
function turnOf(turn: Quat, out: Vec3): Vec3 {
  const side = turn.w < 0 ? -1 : 1;
  const sin = Math.sqrt(Math.max(0, 1 - turn.w * turn.w));
  const angle = 2 * Math.acos(Math.min(1, turn.w * side));
  return out.set(turn.x, turn.y, turn.z).multiplyScalar(sin > 1e-6 ? (side * angle) / sin : 2 * side);
}

/** A foot as it's shown: where its ankle is and how it's turned (the world's), and how fast both go. */
class EasedFoot {
  readonly at = new Vec3();
  readonly turn = new Quat();
  /** the way its knee points (the hips' frame) */
  readonly knee = new Vec3();
  private readonly swing = new Vec3();
  private readonly speed = new Vec3();
  private readonly spin = new Vec3();
  private readonly left = new Vec3();

  put(to: Vec3, turned: Quat, knee: Vec3): void {
    this.knee.copy(knee);
    this.swing.set(0, 0, 0);
    this.at.copy(to);
    this.turn.copy(turned);
    this.speed.set(0, 0, 0);
    this.spin.set(0, 0, 0);
  }

  go(to: Vec3, turned: Quat, knee: Vec3, quick: number, dt: number): void {
    easeOn(this.knee, this.swing, knee, quick, dt);
    easeOn(this.at, this.speed, to, quick, dt);
    turnOf(over.copy(turned).invert().premultiply(this.turn), this.left);
    easeOn(this.left, this.spin, NONE, quick, dt);
    const angle = this.left.length();
    this.turn.copy(turned);
    if (angle > 1e-7) this.turn.premultiply(over.setFromAxisAngle(this.left.multiplyScalar(1 / angle), angle));
  }
}
const NONE = new Vec3();

/** The small steps of a figure whose pose carries its feet over the floor, sat on a chair it draws in or getting up
 *  off it: how far from where it stands its foot's place has gone before it steps after it (m), and once that place
 *  is `still` (m/s); a step's `time` (s) and how `high` its foot goes (m); how `far` it goes in that time at the most
 *  (m), just past his longest on even frames, a longer one taking as much longer (on frames of uneven lengths a foot
 *  that waited for the other had 42 cm and more to go, and went them in the same 0.2 s, his coat's hem flung out with
 *  it at 3.4 m/s); and how far ahead of its place it lands as he sits in his chair, in that place's way of so long
 *  (`lead`, s), as it's soon behind it again: landed on it, Hollis's boots stood 18 cm behind his shins as he drew
 *  his chair in, out of the back of his coat. */
const SMALL_STEPS = tunable('calmSteps', {
  at: 0.05, settles: 0.03, still: 0.03, time: 0.2, far: 0.34, high: 0.04, lead: 0.12,
});
/** Where a figure sits or gets up from: its root's place there (its parent's x and z), the way it faces (rad), and how
 *  far its feet are to be `there` rather than where its pose has them (0 to 1). */
export interface Seat { x: number; z: number; yaw: number; there: number }
const UP = new Vec3(0, 1, 0), toes = new Vec3(), going = new Vec3(), satFoot = new Vec3();

/** how long its place's pace is eased over (s) */
const PACE_OVER = 0.08;

/** A foot that stands where it came down while the pose goes on, and steps after it. */
class SteppedFoot {
  private readonly stood = new Vec3();
  private stoodYaw = 0;
  private readonly was = new Vec3();
  /** how fast its place goes over the floor (m/s), eased */
  private readonly pace = new Vec3();
  /** how far through its step it is (1: it stands) */
  private through = 1;

  get stands(): boolean { return this.through >= 1; }
  /** whether it's on its way down again, or stands */
  get lands(): boolean { return this.through >= 0.5; }

  /** whether it has come to `to`, to within what it settles at */
  isAt(to: Vec3): boolean {
    return this.stands && Math.hypot(to.x - this.stood.x, to.z - this.stood.z) <= SMALL_STEPS.settles;
  }

  put(to: Vec3, turned: Quat): void {
    this.stood.copy(to);
    this.stoodYaw = yawOf(turned);
    this.was.copy(to);
    this.pace.set(0, 0, 0);
    this.through = 1;
  }

  /** `to` and `turned`, where the pose has it, made where it is: stood, or on its way there if it `mayLift`, to land
   *  `lead` (s) of its place's pace ahead of it. */
  go(to: Vec3, turned: Quat, mayLift: boolean, lead: number, dt: number): void {
    const { stood, was, pace } = this;
    const still = to.distanceTo(was) < SMALL_STEPS.still * dt;
    going.subVectors(to, was).setY(0).divideScalar(dt);
    pace.lerp(going, 1 - Math.exp(-dt / PACE_OVER));
    was.copy(to);
    if (this.stands && mayLift) {
      const off = Math.hypot(to.x - stood.x, to.z - stood.z);
      if (off > (still ? SMALL_STEPS.settles : SMALL_STEPS.at)) this.through = 0;
    }
    const yaw = yawOf(turned);
    let share = 0, high = 0;
    if (!this.stands) {
      to.addScaledVector(pace, lead);
      const longer = Math.max(1, Math.hypot(to.x - stood.x, to.z - stood.z) / SMALL_STEPS.far);
      this.through = Math.min(1, this.through + dt / (SMALL_STEPS.time * longer));
      share = smooth(this.through);
      high = SMALL_STEPS.high * Math.sin(Math.PI * this.through);
    }
    const round = Math.atan2(Math.sin(this.stoodYaw - yaw), Math.cos(this.stoodYaw - yaw));
    to.set(stood.x + (to.x - stood.x) * share, to.y + high, stood.z + (to.z - stood.z) * share);
    turned.premultiply(over.setFromAxisAngle(UP, round * (1 - share)));
    if (share >= 1) {
      stood.copy(to);
      this.stoodYaw = yaw;
    }
  }
}

/** the way a foot points over the floor (rad) */
function yawOf(turned: Quat): number {
  toes.set(0, 0, 1).applyQuaternion(turned);
  return Math.atan2(toes.x, toes.z);
}

/** How quickly a calm figure follows where its gait has it (1/s): its `feet`, its `body`; and the last share of a
 *  leg's reach it straightens over (`soft`, `reachArm`'s), without which a straight leg's knee broke 13 degrees in a
 *  frame. `shoe`: how high its ankle stands over its shoe's sole (m). */
export interface Calm { feet: number; body: number; soft: number; shoe: number }

export class CalmLegs {
  private readonly feet = [new EasedFoot(), new EasedFoot()];
  private readonly stepped = [new SteppedFoot(), new SteppedFoot()];
  /** which of them steps after its place, not there with it */
  private readonly steps = [false, false];
  private readonly legs: readonly Leg[];
  private readonly thigh: number;
  private readonly shin: number;
  /** how far his body is shown moved for his feet's reach (m, his root's frame), and how fast that goes; and where his
   *  pose had it before the IK moved it */
  private readonly moved = new Vec3();
  private readonly moving = new Vec3();
  private readonly posed = new Vec3();
  /** how far the walk's shown swinging his body (m, his root's frame), and how fast that goes */
  private readonly swung = new Vec3();
  private readonly swinging = new Vec3();
  private fresh = true;

  constructor(private readonly j: Joints, readonly calm: Calm) {
    this.legs = [[j.thighL, j.kneeL, j.ankleL], [j.thighR, j.kneeR, j.ankleR]];
    this.thigh = j.kneeL.position.length();
    this.shin = j.ankleL.position.length();
  }

  /** put somewhere at once: shown the next frame as the IK leaves them */
  reset(): void {
    this.fresh = true;
  }

  /** The walk's rise and sway of his body eased, `from` where it was before the cycle was added. The cycle reads his
   *  feet as the frame before left them: with frames of uneven lengths, a short one after a long one moved his hips by
   *  the long one's share of the step, their speed changed 32 m/s in a second. */
  swing(dt: number, from: Vec3): void {
    const { j, swung, swinging } = this;
    target.subVectors(j.body.position, from);
    if (this.fresh) {
      swung.copy(target);
      swinging.set(0, 0, 0);
    } else if (dt > 0) easeOn(swung, swinging, target, this.calm.feet, dt);
    j.body.position.addVectors(from, swung);
  }

  /** call before the IK, his body posed */
  before(): void {
    this.posed.copy(this.j.body.position);
  }

  /** where his feet are sat (his root's frame), as his pose had them when he last sat; and his root at his seat */
  private readonly satAt = [new Vec3(), new Vec3()];
  private satKnown = false;
  private readonly atSeat = new Mat4();

  /** Sat, his legs the pose's: his feet stand and step after it, his weight on his seat, so one may lift before the
   *  other's down. */
  sat(dt: number): void {
    const { j, legs, satAt } = this;
    j.root.updateMatrixWorld(true);
    legs.forEach(([, , ankle], i) => j.root.worldToLocal(satAt[i].setFromMatrixPosition(ankle.matrixWorld)));
    this.satKnown = true;
    this.before();
    this.ease(dt, true, null, true);
  }

  /** The legs eased, once the IK has placed them and moved his body for them. `carried`: his feet are where a pose has
   *  them, not the IK, and are stepped after it, or with a `seat` to where they stand sat on it, before he's down (after
   *  his pose all the way, they stood 20 cm behind it as he sat). */
  ease(dt: number, carried: boolean, seat: Seat | null = null, sat = false): void {
    const { j, legs, feet, stepped, posed, calm, atSeat } = this;
    j.root.updateMatrixWorld(true);
    // (its room put somewhere else with it: its feet were left metres away)
    this.fresh ||= legs.some(([, , ankle], i) => this.leftBehind(ankle, feet[i]));
    if (dt <= 0 && !this.fresh) {
      j.body.position.addVectors(posed, this.moved);
      this.stand();
      return;
    }
    const onto = carried && !!seat && this.satKnown;
    if (onto) {
      atSeat.compose(at.set(seat!.x, j.root.position.y, seat!.z), foot.setFromAxisAngle(UP, seat!.yaw), scale.copy(j.root.scale));
      if (j.root.parent) atSeat.premultiply(j.root.parent.matrixWorld);
    }
    legs.forEach(([thigh, , ankle], i) => {
      ankle.matrixWorld.decompose(at, foot, scale);
      if (onto) at.lerp(satFoot.copy(this.satAt[i]).applyMatrix4(atSeat), seat!.there);
      pole.set(0, 0, 1).applyQuaternion(thigh.quaternion);
      // (stepped to where the IK has it as it takes the foot back: handed over at once, it slid 8 cm along the floor)
      this.steps[i] = !this.fresh && (carried || (this.steps[i] && !stepped[i].isAt(at)));
      const other = stepped[1 - i];
      if (this.steps[i]) stepped[i].go(at, foot, sat ? other.lands : other.stands, sat ? SMALL_STEPS.lead : 0, dt);
      else stepped[i].put(at, foot);
      if (this.fresh) feet[i].put(at, foot, pole);
      else feet[i].go(at, foot, pole, calm.feet, dt);
    });
    target.subVectors(j.body.position, posed);
    if (this.fresh) {
      this.moved.copy(target);
      this.moving.set(0, 0, 0);
    } else easeOn(this.moved, this.moving, target, calm.body, dt);
    this.fresh = false;
    j.body.position.addVectors(posed, this.moved);
    this.stand();
  }

  /** whether `shown` is further from `ankle` than a leg is long */
  private leftBehind(ankle: Leg[2], shown: EasedFoot): boolean {
    return at.setFromMatrixPosition(ankle.matrixWorld).distanceTo(shown.at) > this.thigh + this.shin;
  }

  /** His legs on his feet where they were last shown, from his hips where they are now: again once anything has moved
   *  his body since. */
  stand(): void {
    const { j, legs, feet, calm } = this;
    j.root.updateMatrixWorld(true);
    j.hips.matrixWorld.decompose(at, hips, scale);
    hips.invert();
    legs.forEach(([thigh, knee, ankle], i) => {
      j.hips.worldToLocal(target.copy(feet[i].at));
      reachArm(thigh, knee, this.thigh, this.shin, target, feet[i].knee, -1, calm.soft);
      ankle.quaternion.copy(thigh.quaternion).multiply(knee.quaternion).invert().multiply(hips).multiply(feet[i].turn);
    });
    j.root.updateMatrixWorld(true);
  }
}
