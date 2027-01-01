// Catch a run on alternating feet. One state per Warrior. Time is in 60 Hz pose ticks, positions
// in world metres. The controller keeps authority over where the player goes, including on a restart.
import { Quat, Vec3, type Node } from '../../engine/api/index.ts';
import { tunable } from '../../core/tuning';
import { clamp, lerp, smooth } from '../../util';
import { predictMotion, QUICK, WEIGHTY } from '../movement';
import { clampAnkle } from './anatomy';
import { jointLoad, payloadOf } from './armLoad';
import type { FootShape, LegIK } from './ik';
import { reachArm, type Joints } from './rig';
import { CarryThrough, StrideRecovery } from './strideRecovery';

const STOP = tunable('warriorStop', { on: 1, shieldKg: 2.6, follow: 0.34, lift: 0.125, interval: 12 });
const UP = new Vec3(0, 1, 0), X = new Vec3(1, 0, 0);
const sides = ['L', 'R'] as const;
type Side = typeof sides[number];
const ease = (t: number, a: number, b: number) => smooth(clamp((t - a) / (b - a), 0, 1));
const ticks = 60;
const zero = { x: 0, z: 0 };

/** Sample his last running pose, before resetting the bones. A load held high behind the shoulder
 * has a different lever from a shield in front. Count a two-hander only once. */
function balance(j: Joints, weapon: string, off: string, grip: Node, gripL: Node, shield: Node, cased: boolean, two: boolean,
  pivot = false) {
  const local = (node: Node, y = 0) => j.root.worldToLocal(node.localToWorld(new Vec3(0, y, 0)));
  const hips = local(j.hips), shoulders = local(j.shoulderL).lerp(local(j.shoulderR), 0.5);
  const moment = new Vec3();
  const add = (p: Vec3, kg: number) => moment.addScaledVector(p.clone().sub(shoulders), kg);
  function arm(shoulder: Vec3, elbow: Vec3, wrist: Vec3) {
    add(shoulder.clone().lerp(elbow, 0.5), 2.1);
    add(elbow.clone().lerp(wrist, 0.5), 1.25);
    add(wrist, 0.45);
    return jointLoad(shoulder, wrist, 0, wrist, elbow).inertia;
  }
  const right = local(j.handR), left = local(j.handL);
  const swing = Math.min(1.5, arm(local(j.shoulderR), local(j.elbowR), right) + arm(local(j.shoulderL), local(j.elbowL), left));
  let inertia = 0;
  function load(at: Vec3, mass: number) {
    add(at, mass);
    inertia += mass * ((at.y - hips.y) ** 2 + (at.z - hips.z) ** 2);
  }
  if (weapon && !cased) load(local(grip, payloadOf(weapon).balance), payloadOf(weapon).mass);
  if (off) load(local(gripL, payloadOf(off).balance), payloadOf(off).mass);
  if (shield.visible) load(local(shield), STOP.shieldKg);
  const carried = Math.min(1, inertia / 3.2);
  const toLeft = clamp(-moment.x / 1.3, -1, 1);
  const free = !weapon && !off && !shield.visible;
  const reach = free ? 0.32 * clamp((right.z - left.z) / 0.4, -1, 1) : 0;
  // Carry the hips into the first step. Even a forward trunk jerked back on screen when the
  // old brace pulled the pelvis 22 cm back. Keep both arms closer with a second load.
  const lead = shield.visible ? 0.165 : off ? 0.15 : cased ? 0.126 : 0.145 + clamp(moment.z * 0.014, -0.03, 0.02);
  return {
    // The old change of direction loaded the outside leg and let the arms
    // swing wide. A release carries the hips forward. In a reversal, keep
    // them over the support and bring the shoulders round first.
    carried, lead: pivot ? 0.014 - 0.01 * carried : lead - 0.044 * carried,
    sink: (pivot ? 0.123 : 0.085) + 0.048 * carried, dip: (pivot ? 0.179 : 0.135) + 0.055 * carried,
    fold: 0.23 + 0.06 * swing - 0.07 * carried, leftSwing: shield.visible ? 0.18 : off ? 0.3 : cased ? 0 : 1,
    free, cased, two, pivot,
    arms: pivot ? { case: 0.36 + 0.14 * toLeft, out: 0.18 - 0.09 * toLeft, bent: 0.7 + 0.12 * swing,
      back: 0.22 - 0.44 * carried + reach, on: -0.62 + 0.32 * carried + reach } : {
      case: 0.14 + 0.27 * toLeft, out: 0.14 - 0.12 * toLeft, bent: 0.44 + 0.11 * swing,
      back: 0.14 - 0.44 * carried + reach, on: -0.22 + reach },
  };
}
export type StopLoad = ReturnType<typeof balance>;

interface Mark { side: Side; frame: number; at: Vec3; turn: Quat }

class Catch {
  private readonly marks: Mark[] = [];
  private readonly poles = { L: new Vec3(), R: new Vec3() };
  private readonly previous = { L: new Vec3(), R: new Vec3() };
  private readonly rotation = { L: new Quat(), R: new Quat() };
  private readonly roll = new Quat();
  private readonly launch = new Vec3();
  private readonly across: Vec3;
  private readonly yaw: number;
  private readonly scale: number;
  private readonly end: Vec3;
  private readonly soles: Record<Side, FootShape>;
  private readonly waistA: Vec3;
  private readonly waistB: Vec3;
  private readonly follow: { node: Node; a: Quat; b: Quat }[];
  private readonly saved: { node: Node; turn: Quat }[];
  private readonly body = new Vec3();
  private readonly before = new Vec3();
  private readonly road = { at: { ...zero }, v: { ...zero } };
  private readonly entry: Vec3;
  private readonly entryPitch: number;
  private frame = 0;
  private dt = 1;
  private fade = 0;
  private last = 44;
  private planned: boolean;
  private seen = false;

  constructor(private readonly j: Joints, readonly style: StopLoad, private readonly origin: Vec3,
    private readonly forward: Vec3, private readonly speed: number, private readonly legs: LegIK,
    private readonly ground: (x: number, z: number) => number) {
    const feet = legs.measureFeet();
    this.soles = { L: feet[0], R: feet[1] };
    this.scale = j.root.getWorldScale(new Vec3()).y;
    this.yaw = Math.atan2(forward.x, forward.z);
    this.across = new Vec3(forward.z, 0, -forward.x);
    this.entry = forward.clone().multiplyScalar(speed);
    const trunk = j.neck.getWorldPosition(new Vec3()).sub(j.hips.getWorldPosition(new Vec3()));
    this.entryPitch = clamp(Math.atan2(trunk.dot(forward), trunk.y) * 180 / Math.PI, 2, 24);
    this.end = this.where(120);
    // Slow releases, steps on stairs and exceptionally fast runs retain terrain IK.
    this.planned = speed >= 3.5 && speed <= 7.6 && Math.abs(ground(origin.x, origin.z) - origin.y) < 0.045;
    const arms = style.cased ? [j.shoulderR, j.elbowR] :
      [j.shoulderL, j.elbowL, j.handL, ...(style.two ? [] : [j.shoulderR, j.elbowR, j.handR])];
    this.follow = [j.hips, j.spine, j.chest, j.neck, j.head, ...arms].map(node => ({
      node, a: node.quaternion.clone(), b: node.quaternion.clone(),
    }));
    this.waistA = j.body.position.clone();
    this.waistB = j.body.position.clone();
    this.saved = [...this.follow.map(b => b.node), j.thighL, j.thighR, j.kneeL, j.kneeR, j.ankleL, j.ankleR]
      .map(node => ({ node, turn: node.quaternion.clone() }));
  }

  private where(t: number) {
    predictMotion(this.entry, zero, t / ticks, this.road, this.style.free ? QUICK : WEIGHTY);
    return this.origin.clone().add(new Vec3(this.road.at.x, 0, this.road.at.z));
  }

  advance(dt: number, root: Vec3, facing: Vec3, released: boolean) {
    this.frame += this.dt;
    this.dt = dt * ticks;
    if (!released || this.forward.dot(facing) < 0.94 || Math.abs(root.y - this.origin.y) > 0.04 ||
      (this.planned && root.distanceTo(this.where(this.frame)) > 0.115)) this.fade += this.dt;
    else if (this.fade) this.fade += this.dt;
    return this.fade < 7 && this.frame < this.last + 30;
  }

  private plan() {
    const { j, frame, forward, scale } = this;
    const hip = j.hips.getWorldPosition(new Vec3());
    const pair = sides.map(side => {
      const ankle = j[`ankle${side}`];
      return { side, frame, at: ankle.getWorldPosition(new Vec3()), turn: ankle.getWorldQuaternion(new Quat()) };
    });
    const [first, air] = pair.sort((a, b) => forward.dot(b.at) - forward.dot(a.at));
    if (first.at.y - this.floor(first) > 0.014 || forward.dot(first.at) < forward.dot(hip) + 0.12) {
      for (const { side, at, turn } of pair) {
        this.previous[side].copy(at);
        this.rotation[side].copy(turn);
      }
      if (frame > 17) this.planned = false;
      return;
    }
    if (frame) {
      this.launch.copy(air.at).sub(this.previous[air.side]).multiplyScalar(1 / this.dt);
      this.roll.copy(this.rotation[air.side]).invert().multiply(air.turn);
    }
    for (const { side } of pair) {
      const origin = j[`thigh${side}`].getWorldPosition(new Vec3());
      j[`knee${side}`].getWorldPosition(this.poles[side]).sub(origin).normalize();
    }
    this.marks.push(air, first);
    const brake = this.style.free ? QUICK.brake : WEIGHTY.brake;
    const count = clamp(Math.round((this.speed * ticks / brake - frame) / 11) + 1, 2, 5);
    let hit = frame;
    for (let i = 1; i <= count; i++) {
      const side = i % 2 ? air.side : first.side, sign = side === 'L' ? 1 : -1;
      hit += Math.max(10, STOP.interval + 1 - (i - 1) * 2);
      const at = this.where(hit);
      if (i >= count - 1) at.copy(this.end).addScaledVector(forward, i === count ? -0.075 : 0.115);
      else at.addScaledVector(forward, Math.min(this.road.v.x * forward.x * 0.025 + this.road.v.z * forward.z * 0.025,
        forward.dot(this.end) - forward.dot(at) - 0.205));
      at.addScaledVector(this.across, sign * (0.165 + 0.022 * this.style.carried));
      const ground = this.ground(at.x, at.z);
      if (Math.abs(ground - this.origin.y) > 0.035) {
        this.marks.length = 0;
        this.planned = false;
        return;
      }
      at.y = ground + this.soles[side].sole * scale;
      this.marks.push({ side, frame: hit, at, turn: new Quat().setFromAxisAngle(UP, this.yaw + sign * 0.12) });
    }
    this.last = hit;
  }

  /** Ankle height that keeps the low end of a pitched sole on the floor. */
  private floor({ side, turn }: Mark) {
    const { heel, toe, sole } = this.soles[side];
    const up = new Vec3(0, 1, 0).applyQuaternion(turn.clone().invert());
    return this.origin.y + (up.y * sole + Math.max(up.z * heel, -up.z * toe)) * this.scale;
  }
  private foot(side: Side) {
    const { marks, frame, scale } = this;
    let index = marks.findIndex(m => m.side === side);
    while (marks[index + 2]?.frame <= frame) index += 2;
    const last = marks[index], next = marks[index + 2];
    const at = last.at.clone(), turn = last.turn.clone();
    const point = { side, frame, at, turn, from: last.at, to: next?.at ?? last.at, phase: 0 };
    const { sole, toe } = this.soles[side];
    if (index === 1) {
      const plant = ease(frame, last.frame, last.frame + 3);
      const front = new Vec3(0, 0, 1).applyQuaternion(turn);
      turn.slerp(new Quat().setFromAxisAngle(UP, Math.atan2(front.x, front.z)), plant);
      at.y = lerp(at.y, this.origin.y + scale * sole, plant);
    }
    if (!next) return point;
    const start = index === 0 ? last.frame : marks[index + 1].frame;
    const duration = next.frame - start;
    const t = clamp((frame - start) / duration, 0, 1);
    point.phase = t;
    if (index === 0) {
      // Match the trailing ankle's velocity. One arc down from a raised heel.
      const phase = smooth(t) + 0.5 * t * t * (1 - t) ** 2;
      at.lerp(next.at, phase).addScaledVector(this.launch, duration * t * (1 - t) ** 2);
      turn.slerp(next.turn, smooth(t)).multiply(new Quat().slerp(this.roll, duration * t * (1 - t) ** 4 / this.dt));
      const arc = Math.sin(Math.PI * t) ** 1.65;
      at.y = Math.max(this.floor(point) + STOP.lift * 0.56 * arc, at.y + STOP.lift * 0.55 * arc);
      return point;
    }
    // Turn about the *toe* up to takeoff, so the planted part stays put as the heel rises.
    const travel = this.forward.dot(next.at) - this.forward.dot(at);
    const heel = clamp(travel, 0.05, 0.48) * ease(frame, start - 5, start) * (1 - smooth(t));
    if (heel) {
      const pivot = new Vec3(0, -sole, toe).multiplyScalar(scale);
      at.add(pivot.clone().applyQuaternion(turn));
      turn.multiply(new Quat().setFromAxisAngle(X, heel));
      at.sub(pivot.applyQuaternion(turn));
    }
    at.lerp(next.at, smooth(t));
    turn.slerp(next.turn, smooth(t));
    const lift = STOP.lift * (0.72 + 0.28 * clamp(travel, 0, 1));
    at.y = Math.max(at.y, this.floor(point) + lift * Math.sin(Math.PI * t) ** 1.8);
    return point;
  }

  private settle(take: number) {
    const { j, frame, dt } = this;
    const rate = 1 - (1 - lerp(0.86, STOP.follow, ease(frame, 0, 9))) ** dt;
    for (const { node, a, b } of this.follow) {
      a.slerp(node.quaternion, rate);
      b.slerp(a, rate);
      node.quaternion.slerp(b, node === j.hips ? take : 1);
    }
    const easeIn = 1 - (0.52 * take) ** dt;
    this.waistA.lerp(j.body.position, easeIn);
    this.waistB.lerp(this.waistA, easeIn);
    j.body.position.copy(this.waistB);
  }

  private pose(root: Vec3, out: number) {
    const { j, frame, style, scale, forward, marks } = this;
    if (this.planned && !marks.length) this.plan();
    const first = marks[1]?.frame ?? frame, last = this.last;
    const take = ease(frame, first, first + 8);
    // Read lean after the leg solver, so its speed-dependent whole-body tilt counts once.
    const waist = j.hips.getWorldPosition(new Vec3());
    const trunk = j.neck.getWorldPosition(new Vec3()).sub(waist);
    const angle = lerp(this.entryPitch, 17 + 2 * style.carried, ease(frame, 0, 14)) * (1 - 0.32 * ease(frame, first + 6, last));
    const delta = (angle * Math.PI / 180 - Math.atan2(trunk.dot(forward), trunk.y)) * (1 - ease(frame, last, last + 26));
    j.spine.rotation.x += delta * 0.79;
    j.chest.rotation.x += delta * 0.49;
    j.neck.rotation.x -= delta * 0.82;
    j.head.rotation.x -= delta * 0.22;
    if (!marks.length) return this.settle(0);

    let press = 0, toSide = 0;
    for (let i = 1; i < marks.length; i++) {
      const since = frame - marks[i].frame;
      press += ease(since, -4, 3) * (1 - ease(since, 3, 10));
      toSide += (marks[i].side === 'L' ? 1 : -1) * ease(since, -7, 0) * (1 - ease(since, 0, 10));
    }
    const low = (0.1 + 0.025 * style.carried) * (1 - 0.52 * ease(frame, first + 4, last));
    const y = root.y + (j.P.hipY - 0.02) * scale - (1 - ease(frame, last + 4, last + 24)) * (low + press * 0.023);
    j.body.position.y += take * (y - waist.y) / scale;
    const lead = style.lead * 0.32 * (1 - ease(frame, first + 1, last - 6));
    j.body.position.z += ease(frame, first, first + 9) * (lead + forward.dot(root) - forward.dot(waist)) / scale;
    j.body.position.x += take * 0.026 * toSide / scale;
    j.shoulderL.rotation.x += toSide * 0.24 * take * style.leftSwing;
    if (style.free) j.shoulderR.rotation.x -= toSide * 0.24 * take;
    this.settle(take);

    const left = this.foot('L'), right = this.foot('R');
    // The underlying gait chooses its own idle stance. Recover each foot separately onto
    // that support. Crossfading whole legs here dragged the soles up to 9 cm across the floor.
    if (out) {
      j.body.position.lerp(this.before, out);
      for (const { node, turn } of this.saved) node.quaternion.slerp(turn, out);
      for (const foot of [left, right]) {
        const ankle = this.idle[foot.side];
        const start = last + (foot.side === marks[marks.length - 1].side ? 14 : 4);
        const t = clamp((frame - start) / 12, 0, 1);
        const distance = ankle.at.distanceTo(foot.at);
        foot.phase = t;
        foot.to = ankle.at;
        if (t >= 1) foot.from = ankle.at;
        foot.at.lerp(ankle.at, smooth(smooth(t)));
        foot.turn.slerp(ankle.turn, smooth(smooth(t)));
        foot.at.y += Math.min(0.048, distance * 0.5) * Math.sin(Math.PI * t) ** 1.35;
      }
    }
    const reach = (j.P.thighL + j.P.shinL) * scale * lerp(0.994, 1, out);
    for (const { side, at } of [left, right]) {
      const d = j[`thigh${side}`].getWorldPosition(new Vec3()).sub(at);
      const high = Math.sqrt(Math.max(0, reach ** 2 - d.x ** 2 - d.z ** 2));
      j.body.position.y -= Math.max(0, d.y - high) / scale;
    }
    const inverse = j.hips.getWorldQuaternion(new Quat()).invert();
    const contacts = this.legs.poseFeet();
    for (const foot of [left, right]) {
      const { side, at, turn } = foot;
      const thigh = j[`thigh${side}`], knee = j[`knee${side}`], ankle = j[`ankle${side}`];
      // Start in the knee's own plane. A raised boot points nearly down at takeover.
      const pole = forward.clone().addScaledVector(this.across, side === 'L' ? 0.08 : -0.08);
      pole.lerp(this.poles[side], 1 - ease(frame, first, first + 11)).applyQuaternion(inverse);
      if (out) pole.lerp(new Vec3(0, -1, 0).applyQuaternion(thigh.quaternion), out);
      reachArm(thigh, knee, j.P.thighL, j.P.shinL, j.hips.worldToLocal(at), pole, -1);
      ankle.quaternion.copy(knee.getWorldQuaternion(new Quat()).invert().multiply(turn));
      if (clampAnkle(ankle.quaternion, side === 'L', true)) {
        // At maximum shin travel roll onto the toe early. Keep the toe at its original point
        // by moving the ankle around it and solving the knee for that corrected point.
        const { toe, sole } = this.soles[side];
        const pivot = new Vec3(0, -sole, toe).multiplyScalar(scale);
        const fixed = pivot.clone().applyQuaternion(turn);
        ankle.getWorldQuaternion(turn);
        const correction = fixed.sub(pivot.applyQuaternion(turn));
        at.add(correction.applyQuaternion(inverse).multiplyScalar(1 / scale));
        reachArm(thigh, knee, j.P.thighL, j.P.shinL, at, pole, -1);
        ankle.quaternion.copy(knee.getWorldQuaternion(new Quat()).invert().multiply(turn));
        clampAnkle(ankle.quaternion, side === 'L', true);
      }
      // Report this step's support, including the toe roll. The gait underneath can
      // already be standing with both feet down while this boot is still swinging.
      const contact = contacts[side === 'L' ? 0 : 1];
      const air = (foot.phase > 0 && foot.phase < 1) || (frame === first && side === marks[0].side);
      contact.state = air ? 'timed' : 'plant';
      contact.stance = air ? 0 : (frame === first ? 0 : contact.stance) + this.dt / ticks;
      contact.t = air ? foot.phase : 0;
      contact.P.set(foot.from.x, this.origin.y, foot.from.z);
      contact.A.copy(contact.P);
      contact.B.set(foot.to.x, this.origin.y, foot.to.z);
      ankle.getWorldPosition(contact.pos);
      const ahead = new Vec3(0, 0, 1).applyQuaternion(ankle.getWorldQuaternion(new Quat()));
      contact.yaw = Math.atan2(ahead.x, ahead.z);
      contact.pitch = Math.asin(clamp(-ahead.y, -1, 1));
    }
  }

  private readonly idle = { L: { at: new Vec3(), turn: new Quat() }, R: { at: new Vec3(), turn: new Quat() } };

  apply(root: Vec3, dt: number) {
    const { j, fade, frame } = this;
    if (fade || (dt === 0 && this.seen)) {
      if (!fade && this.marks.length) this.legs.poseFeet();
      const keep = 1 - ease(fade, 0, 7);
      for (const { node, turn } of this.saved) node.quaternion.slerp(turn, keep);
      j.body.position.lerp(this.body, keep);
      return;
    }
    this.dt = Math.max(0.01, dt * ticks);
    const out = ease(frame, this.last + 4, this.last + 29);
    if (out) {
      for (const side of sides) {
        j[`ankle${side}`].getWorldPosition(this.idle[side].at);
        j[`ankle${side}`].getWorldQuaternion(this.idle[side].turn);
      }
      this.before.copy(j.body.position);
      for (const { node, turn } of this.saved) turn.copy(node.quaternion);
    }
    this.pose(root, out);
    this.body.copy(j.body.position);
    for (const { node, turn } of this.saved) {
      turn.copy(node.quaternion);
    }
    this.seen = true;
  }
}

export class WarriorStop {
  private readonly here = new Vec3();
  private readonly facing = new Vec3();
  private readonly was = new Vec3();
  private readonly step = new Vec3();
  private running = false;
  private active?: Catch;
  private recovery?: StrideRecovery;
  private carry?: CarryThrough;
  private settled = 0;
  private lastLoad?: StopLoad;
  private approach?: StopLoad;
  private pivot?: StopLoad;
  private readonly goal = new Vec3();
  private yaw = 0;
  private ready = false;

  reset() {
    this.active = this.recovery = this.lastLoad = this.approach = this.pivot = undefined;
    this.carry = undefined;
    this.ready = this.running = false;
    this.goal.set(0, 0, 0);
  }

  /** Catch a key release. A direction reversal keeps the live turning steps. */
  begin(j: Joints, dt: number, legs: LegIK, free: boolean, weapon: string, off: string, grip: Node, gripL: Node,
    shield: Node, cased: boolean, two: boolean, ground: (x: number, z: number) => number) {
    const goal = j.root.userData.headed as Vec3 | undefined;
    // On steps the terrain solver owns both boots through the entire stride.
    // The flat-ground catch can put the next foot through a riser.
    if (!STOP.on || !goal || !free || j.root.userData.onStairs || dt > 0.12) {
      this.reset();
      return undefined;
    }
    if (dt <= 0) return this.active?.style ?? this.lastLoad ?? this.approach ?? this.pivot;
    // The last fraction of a stride takes longer than the regular swing.
    // Gather from the boots on screen before the shrinking goal leaves a
    // raised heel to be put down in a single frame. Turning away interrupts
    // this just like pressing the key again during a release.
    const obstacle = !!j.root.userData.brakingForObstacle;
    if (!obstacle) this.approach = undefined;
    else this.approach ??= balance(j, weapon, off, grip, gripL, shield, cased, two);
    const gathering = obstacle && goal.lengthSq() < 1.1 ** 2;
    const released = gathering || goal.lengthSq() < 0.001;
    j.root.getWorldPosition(this.here);
    this.facing.set(0, 0, 1).transformDirection(j.root.matrixWorld);
    const yaw = Math.atan2(this.facing.x, this.facing.z);
    const opposite = this.running && !released && this.goal.dot(goal) < 0;
    const changed = this.running === released || opposite;
    this.step.copy(this.here).sub(this.was).multiplyScalar(1 / dt);
    const speed = this.step.dot(this.facing);
    // Brace for a reversal with the same load as a release. Keep it through
    // the first steps out so the hips don't swing back mid-turn.
    const along = this.step.x * goal.x + this.step.z * goal.z;
    const sent = goal.length();
    if (released || obstacle || along >= sent * Math.min(4.6, sent * 0.85)) this.pivot = undefined;
    else if (along < -2.8 * sent) this.pivot ??= balance(j, weapon, off, grip, gripL, shield, cased, two, true);
    // Just before toe-off, waiting for the next plant can pull the back knee straight
    // and then fold it in a frame. Finish this stride from the boot that is still back.
    const trailing = released && this.running && speed > 3.5 && sides.some(side => {
      const ankle = j[`ankle${side}`].getWorldPosition(new Vec3()).sub(this.here);
      return ankle.dot(this.facing) < -0.26 && ankle.y > 0.11;
    });
    if (!this.ready || this.step.length() > 16) this.reset();
    else if (!this.recovery && (trailing || (gathering && this.running) ||
      (!released && (!this.running || opposite) && (this.active || this.step.length() < 2.8)))) {
      this.recovery = new StrideRecovery(j, legs, ground, this.was, this.here, yaw, this.yaw);
      this.lastLoad = this.active?.style ?? this.approach ?? balance(j, weapon, off, grip, gripL, shield, cased, two);
      this.active = undefined;
    }
    if (this.recovery) {
      if (!this.recovery.advance(dt, this.step, changed, !released)) this.recovery = this.lastLoad = undefined;
    } else if (released && this.running) {
      if (speed > 1.25 && speed < 16) {
        const style = balance(j, weapon, off, grip, gripL, shield, cased, two);
        this.active = new Catch(j, style, this.here.clone(), this.facing.clone(), speed, legs, ground);
      }
    } else if (this.active && !this.active.advance(dt, this.here, this.facing, released)) this.active = undefined;
    this.was.copy(this.here);
    // Track the standing pose as drawn, after the weapon has been placed.
    // Start filtering only on movement, never from the bind pose at spawn.
    this.settled = released && !this.active && !this.recovery ? this.settled + dt : 0;
    if (!this.ready && released) this.settled = 1;
    this.carry ??= new CarryThrough(j, legs, ground);
    this.goal.copy(goal);
    this.yaw = yaw;
    this.ready = true;
    this.running = !released;
    return this.active?.style ?? this.lastLoad ?? this.approach ?? this.pivot;
  }

  apply(dt: number) {
    this.active?.apply(this.here, dt);
    this.recovery?.apply(this.here, this.yaw, dt, this.running);
    this.carry?.follow(dt, this.settled < 0.45);
  }
}
