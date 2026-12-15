// A reduced model of the Warrior above the stance. Positions are offsets
// from locomotion, in the frame of the travelling root. Hips, ribs and the
// two implements have independent yaw inertias in that same frame. The
// shoulder and waist motors exchange angular momentum with their parents.
// The rig still owns joint anatomy, the feet, and the final reach solve.
import type { PairResponse } from '../../combat/cleaveMotion';
import { retained } from '../../combat/swordMomentum.ts';

const limit = (x: number, m: number) => Math.max(-m, Math.min(m, x));

/** A force-limited motor. For rotations, mass is an effective moment
 *  of inertia and force is torque. These are animation parameters. */
class Motor {
  q = 0;
  v = 0;
  a = 0;
  goal = 0;
  private prev = 0;
  readonly mass: number;
  readonly force: number;
  private readonly rate: number;
  private readonly range: number;

  constructor(mass: number, force: number, rate: number, range: number) {
    this.mass = mass;
    this.force = force;
    this.rate = rate;
    this.range = range;
  }

  start() {
    this.q = this.prev = this.goal;
    this.v = this.a = 0;
  }

  drive(u: number, speed = Infinity) {
    const goal = this.prev + (this.goal - this.prev) * u;
    // The available speed falls during recovery. Enforce it at the
    // motor, so excess speed still takes time and torque to brake.
    const want = limit(this.rate * (goal - this.q) / 1.67, speed);
    const servo = this.rate * 1.67 * (want - this.v);
    return limit(servo * this.mass, this.force);
  }

  step(force: number, h: number) {
    const v = this.v;
    this.v += h * force / this.mass;
    this.q += h * this.v;
    if (Math.abs(this.q) > this.range) {
      this.q = limit(this.q, this.range);
      if (this.v * this.q > 0) this.v = 0;
    }
    this.a = (this.v - v) / h;
  }

  finish() { this.prev = this.goal; }
  get energy() { return 0.5 * this.mass * this.v * this.v; }
  get momentum() { return this.mass * this.v; }
}

type Point = { x: number; y: number; z: number };
interface Grip { at: Point; dir: Point }

class Limb {
  readonly x = new Motor(2.4, 410, 48, 0.69);
  readonly y = new Motor(2.4, 415, 48, 0.55);
  readonly z = new Motor(2.4, 390, 48, 0.66);
  readonly yaw = new Motor(0.18, 83, 43, 3.9);
  readonly pitch = new Motor(0.18, 72, 43, 1.55);
  readonly axes = [this.x, this.y, this.z, this.yaw, this.pitch];

  aim(grip: Grip, ribs: number) {
    const { at, dir } = grip;
    this.x.goal = at.x;
    this.y.goal = at.y;
    this.z.goal = at.z;
    this.yaw.goal = ribs + Math.atan2(dir.x, dir.z);
    this.pitch.goal = Math.asin(limit(dir.y, 1));
  }

  apply(grip: Grip, ribs: number, reach = 1, angle = reach) {
    const { at, dir } = grip;
    at.x += (this.x.q - at.x) * reach;
    at.y += (this.y.q - at.y) * reach;
    // A curved goal traced through three independent drives can take
    // a shortcut inside the elbow's fold. Keep the palm off the chest.
    at.z += (Math.max(0.17, this.z.q) - at.z) * reach;
    let yaw = limit(this.yaw.q - ribs, 2.35), pitch = this.pitch.q;
    if (angle < 1) {
      yaw += (Math.atan2(dir.x, dir.z) - yaw) * (1 - angle);
      pitch += (Math.asin(limit(dir.y, 1)) - pitch) * (1 - angle);
    }
    dir.x = Math.cos(pitch) * Math.sin(yaw);
    dir.z = Math.cos(pitch) * Math.cos(yaw);
    dir.y = Math.sin(pitch);
  }

  step(u: number, h: number, effort: number) {
    const speed = 3.3 + 2.7 * effort;
    this.x.step(this.x.drive(u, speed), h);
    this.y.step(this.y.drive(u, speed), h);
    this.z.step(this.z.drive(u, speed), h);
    this.pitch.step(this.pitch.drive(u, 6.8 + 6.2 * effort), h);
    const torque = this.yaw.drive(u, 7.5 + 11 * effort);
    this.yaw.step(torque, h);
    return torque;
  }

  get energy() { return this.axes.reduce((e, m) => e + m.energy, 0); }
}

/** Persists across the whole held phrase, including redirects. */
export class PairedDynamics implements PairResponse {
  readonly hip = new Motor(1.7, 500, 53, 0.63);
  readonly ribs = new Motor(1.25, 395, 48, 1.25);
  readonly x = new Motor(44, 1250, 38, 0.24);
  readonly y = new Motor(44, 1780, 42, 0.36);
  readonly z = new Motor(44, 1510, 42, 0.25);
  readonly bend = new Motor(1.9, 260, 39, 0.58);
  readonly bank = new Motor(1.9, 249, 39, 0.5);
  readonly hands = [new Limb(), new Limb()];
  private readonly trunk = [this.x, this.y, this.z, this.bend, this.bank];
  private readonly axes = [...this.trunk, this.hip, this.ribs, ...this.hands[0].axes, ...this.hands[1].axes];
  private ready = false;
  private hurt = Infinity;
  private rest = 0;
  private lowering = false;
  steps = 0;
  plants = 0;
  effort = [1, 1];
  loss = 0;
  groundImpulse = 0;
  externalImpulse = 0;
  absorbed = 0;
  lastScale = 1;
  lastSide = 0;

  get energy() { return this.axes.reduce((e, m) => e + m.energy, 0); }
  get momentum() {
    return this.hip.momentum + this.ribs.momentum + this.hands[0].yaw.momentum + this.hands[1].yaw.momentum;
  }

  reset() {
    this.ready = false;
    this.steps = this.absorbed = 0;
    this.rest = 0;
    this.hurt = Infinity;
  }

  /** The actual contacted side yields. Never brake the other arm or
   *  restart its windup. More than one body can enter on the same tick. */
  contact(side: number, resistance: number, scale = 1) {
    this.lastScale = scale;
    this.lastSide = side;
    const hand = this.hands[side];
    const before = this.energy, momentum = this.momentum;
    const loss = 1 - retained(resistance);
    for (const m of hand.axes) m.v *= 1 - loss;
    this.ribs.v *= 1 - 0.45 * loss;
    this.hip.v *= 1 - 0.14 * loss;
    this.z.v *= 1 - 0.32 * loss;
    const absorbed = before - this.energy;
    this.loss += absorbed;
    this.externalImpulse += this.momentum - momentum;
    this.absorbed++;
    return absorbed;
  }

  /** Keep the outgoing state while the hit animation has the rig. A
   *  prompt restart inherits residual motion, a fresh attack starts clean. */
  coast(dt: number, interrupted: boolean, release = false) {
    if (!this.ready || dt <= 0) return;
    // Only the uninterrupted release owns the hands. Never resurrect
    // an old swing on standing up, swapping gear or leaving a flinch.
    this.lowering = release && !interrupted && (!this.rest || this.lowering);
    this.rest += dt;
    if (this.rest > 0.45) {
      this.ready = false;
      this.hurt = Infinity;
      return;
    }
    const rate = interrupted ? 19 : 12;
    const k = Math.exp(-dt * rate);
    for (const m of this.axes) m.v *= k;
    if (this.lowering) {
      // Gravity under the same damping as the residual swing. Treat
      // each point as a pendulum with a 44 cm effective radius.
      const fall = 9.81 * (1 - k) / rate;
      for (const hand of this.hands) {
        hand.y.v -= fall;
        hand.pitch.v -= fall * Math.cos(hand.pitch.q) / 0.44;
      }
    }
    for (const m of this.axes) {
      m.step(0, dt);
      m.goal = m.q;
      m.finish();
    }
  }

  /** Keep the departing velocities while the torso comes upright.
   *  Catch the hands near the belt before taking the weight at the
   *  wrists. The rig solves these positions before its pose fade. */
  settle(right: Grip, left: Grip) {
    if (!this.ready || !this.lowering || !this.rest) return;
    const carry = (duration: number) => {
      const u = Math.min(1, this.rest / duration);
      return 1 - u * u * (3 - 2 * u);
    };
    const reach = carry(0.36), angle = carry(0.45);
    this.hands[0].apply(right, this.ribs.q, reach, angle);
    this.hands[1].apply(left, this.ribs.q, reach, angle);
  }

  advance(dt: number, plants: number, hurtAge = Infinity) {
    this.loss = this.groundImpulse = this.externalImpulse = 0;
    this.plants = plants;
    this.rest = 0;
    if (!this.ready) {
      for (const m of this.axes) m.start();
      this.ready = true;
    }
    if (dt <= 0) return;
    this.steps++;
    const before = this.momentum;
    if (hurtAge < this.hurt) {
      // The visible directional flinch is applied by the rig afterwards.
      for (const m of this.axes) m.v *= 0.64;
      this.z.v -= 0.58;
      this.bend.v -= 1.1;
    }
    this.hurt = hurtAge;
    this.externalImpulse = this.momentum - before;
    const n = Math.max(1, Math.ceil(Math.min(0.1, dt) * 300));
    const h = Math.min(0.1, dt) / n;
    for (let i = 1; i <= n; i++) {
      const u = i / n;
      // The drive torques include the load from downstream motors.
      // In flight the waist can turn the upper body against the pelvis,
      // but there is no external yaw impulse from the ground.
      const arms = this.hands[0].step(u, h, this.effort[0]) + this.hands[1].step(u, h, this.effort[1]);
      // Reserve enough traction for the stance before loading the
      // shoulders. Off balance the arms can still counter-rotate.
      const base = this.hip.drive(u, 5.6);
      const desired = limit(this.ribs.drive(u, 11) + arms, this.ribs.force);
      const traction = this.hip.force * (plants === 2 ? 1 : plants * 0.78);
      const feet = limit(base + desired, traction);
      const waist = limit(desired + (feet - base - desired) * (plants ? 0.55 : 0.74), this.ribs.force);
      this.groundImpulse += feet * h;
      this.ribs.step(waist - arms, h);
      this.hip.step(feet - waist, h);
      for (const m of this.trunk) m.step(m.drive(u), h);
    }
    for (const m of this.axes) m.finish();
  }
}
