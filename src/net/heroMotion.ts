// Only the visible copy runs ahead. Combat, action replay and the fight clock read the original track.
import { predictMotion, stepVelocity, QUICK, WEIGHTY, type Flat, type StepGoal } from '../entities/movement.ts';
import { PAST_NEWEST, type Pose, type Track } from './timeline.ts';

/** Steering velocity in cm/s, with the heavy Warrior's footing when needed. */
export type Intent = [number, number, 1?];
interface Report extends Flat {
  t: number; vx: number; vz: number; f?: number; mv?: Intent;
}

/** Estimated age of the displayed partner. A missing route is unknown, even on a quiet link. */
export function shownDelay(own: number | null, peer: number | null, wait: number | null, lead = 0): number | null {
  return own === null || peer === null || wait === null ? null : Math.max(0, (own + peer) / 2 + wait - lead);
}

/** Borrow part of the measured playout reserve. On a quiet link, stop predicting a whole
 *  turn ahead of the newest report. Under jitter draw on the extra buffered states first. */
export function visualLead(behind: number): number {
  return Math.min(46, 24 + behind / 3);
}
const HORIZON = 50; // predict at most three more 60 Hz steps of acceleration
const LATE = 85;
const LIMIT = 0.45; // m, even at a sprint
const EASE = 0.24; // seconds to absorb a revised prediction
const RECONCILE = 0.012; // seconds to absorb velocity corrections while steering locally
const MAX_SPEED = 20;

/** Sample at render cadence, even if the next ordinary position report isn't due yet. */
export class Steering {
  private last?: Intent;

  changed(goal: Flat | null): boolean {
    const last = this.last;
    if (!goal || !last) return !!goal !== !!last;
    return (!Math.round(100 * goal.x) && !Math.round(100 * goal.z)) !== (!last[0] && !last[1])
      || Math.abs(100 * goal.x - last[0]) > 25 || Math.abs(100 * goal.z - last[1]) > 25;
  }

  sent(goal: Flat | null, heavy: boolean): Intent | undefined {
    if (!goal) {
      this.last = undefined;
      return undefined;
    }
    const x = Math.round(100 * goal.x), z = Math.round(100 * goal.z);
    this.last = heavy ? [x, z, 1] : [x, z];
    return this.last;
  }
}

/** One sample drives the model's world position, facing and stride. */
export interface DisplayMotion extends Flat {
  vx: number; vz: number; facing: number; goalSpeed: number; lead: number;
  /** World contact edits only this frame's landing and steering, never the incoming report. */
  point: Flat;
  goal: StepGoal;
}

/** A per-peer presentation filter. Integrate the predicted velocity between frames, easing only
 *  the residual position error. Easing the entire position adds the filter's delay to every start. */
export class HeroMotion {
  private readonly goal = { x: 0, z: 0 };
  private readonly adjacent: { previous?: Report; next?: Report } = {};
  private readonly projected = { at: { x: 0, z: 0 }, v: { x: 0, z: 0 } };
  private readonly shown: DisplayMotion = {
    x: 0, z: 0, vx: 0, vz: 0, facing: 0, goalSpeed: 0, lead: 0,
    point: { x: 0, z: 0 }, goal: { x: 0, z: 0, heavy: false },
  };
  private readonly velocity = { x: 0, z: 0 };
  private time = NaN;
  private pushingOff = false;

  reset(): undefined {
    this.time = NaN;
    this.pushingOff = false;
    this.goal.x = this.goal.z = 0;
    return undefined;
  }

  sample(track: Track<Report>, at: number, combat: Flat & Partial<Pose>, behind: number,
    blocked = false): DisplayMotion | undefined {
    const lead = visualLead(behind);
    const time = at + lead;
    const r = track.dataAt(time, this.adjacent);
    if (!r || time < r.t || at - r.t >= PAST_NEWEST) return this.reset();
    // The next action is already in the lookahead window. Let combat reach the last walking
    // position instead of rewinding the model or starting that action early.
    if (r.mv === undefined && r.t > at && this.time >= at && this.time <= time && track.dataAt(at)?.mv) {
      const dx = this.shown.x - combat.x, dz = this.shown.z - combat.z;
      if (dx * dx + dz * dz <= LIMIT * LIMIT) {
        this.shown.lead = this.time - at;
        return this.shown;
      }
    }
    if (!Array.isArray(r.mv)) return this.reset();
    // Apply a received steering change immediately. Only its intent may bypass the buffer.
    // Never use a future position, skip a non-walking report or extrapolate across a gap.
    const { previous, next } = this.adjacent;
    const live = next && next.t - r.t <= HORIZON && Array.isArray(next.mv) ? next : undefined;
    const [gx, gz, heavy] = live?.mv ?? r.mv;
    if (!Number.isInteger(gx) || !Number.isInteger(gz) || Math.abs(gx) > MAX_SPEED * 100 ||
        Math.abs(gz) > MAX_SPEED * 100 || !Number.isFinite(r.vx) || !Number.isFinite(r.vz) ||
        Math.abs(r.vx) > MAX_SPEED || Math.abs(r.vz) > MAX_SPEED) return this.reset();

    const { v, at: delta } = this.projected;
    // While both copies are at rest there is nothing to integrate or collide again.
    const facing = r.f ?? combat.f ?? 0;
    if (facing === (combat.f ?? facing) && (live?.f ?? facing) === facing &&
        !gx && !gz && !r.vx && !r.vz && r.x === combat.x && r.z === combat.z &&
        (Number.isNaN(this.time) || (Math.abs(this.shown.x - combat.x) < 0.001 &&
          Math.abs(this.shown.z - combat.z) < 0.001))) {
      this.shown.point.x = this.shown.x = combat.x;
      this.shown.point.z = this.shown.z = combat.z;
      this.shown.goal.x = this.shown.goal.z = 0;
      // An imminent action can hold this point for one more frame. Don't reuse the last stride.
      this.shown.vx = this.shown.vz = this.shown.goalSpeed = 0;
      this.shown.facing = facing;
      this.velocity.x = this.velocity.z = 0;
      this.goal.x = this.goal.z = 0;
      this.time = time;
      return undefined;
    }
    v.x = r.vx;
    v.z = r.vz;
    // A reversal crosses zero velocity too. Only a released stick arms the push from rest.
    if (!this.goal.x && !this.goal.z) this.pushingOff = true;
    this.goal.x = gx / 100;
    this.goal.z = gz / 100;
    // A start below 1 m/s can use up to 20 ms extra for a few millimetres of travel. As
    // speed builds, shorten forward acceleration to avoid overshooting a release. Only do
    // this within about six degrees of the current heading. Turns and braking need full grip.
    const speed2 = v.x * v.x + v.z * v.z;
    const along = gx * v.x + gz * v.z;
    const straight = Math.abs(gx * v.z - gz * v.x) < 0.1 * along;
    const horizon = straight ? HORIZON / (1 + speed2) : HORIZON;
    if (speed2 >= 1 || along < 0) this.pushingOff = false;
    const age = time - r.t + (this.pushingOff && straight ? 20 * (1 - speed2) : 0);
    const span = previous ? r.t - previous.t : 0;
    const prior = span > 0 && span <= HORIZON && Array.isArray(previous?.mv) ? previous.mv : undefined;
    // Midpoint heading of a short, continuous stick arc. A key corner or reversal has
    // no evidence of continuous turning and keeps its exact new direction.
    if (!live && prior && !straight && (gx || gz)) {
      const [px, pz] = prior;
      const cross = px * gz - pz * gx, dot = px * gx + pz * gz;
      if (dot > 0 && cross && Math.abs(cross) < dot * span * 0.006) {
        const angle = Math.atan2(cross, dot) * Math.min(age, horizon) / (2 * span);
        const c = Math.cos(angle), s = Math.sin(angle);
        this.goal.x = (gx * c - gz * s) / 100;
        this.goal.z = (gx * s + gz * c) / 100;
      }
    }
    predictMotion(v, this.goal, Math.min(age, horizon) / 1000, this.projected, heavy === 1 ? WEIGHTY : QUICK);
    // Stop accelerating after the prediction horizon. A late packet must not snap the model
    // back a whole lead in one frame. Coast and give the offset back before the track holds.
    const coast = Math.max(0, age - horizon);
    let x = r.x + delta.x + v.x * coast / 1000, z = r.z + delta.z + v.z * coast / 1000;
    const dt = (time - this.time) / 1000;
    const speed = this.velocity;
    if (dt >= 0 && dt < 0.1) {
      // Contact may have removed the entire normal step. Resume at the actual landing,
      // with the velocity the legs used, so a turn away from the obstacle works immediately.
      if (blocked) {
        speed.x = this.shown.vx;
        speed.z = this.shown.vz;
      }
      const starting = speed.x * speed.x + speed.z * speed.z < 0.04 && (gx !== 0 || gz !== 0);
      const braking = gx === 0 && gz === 0;
      // Replay the steering step before correcting its velocity toward that of the last report.
      // A wall stopped the last prediction. Trust the reported slide along it instead of
      // accelerating back into the wall, and shed the residual position error as when braking.
      const running = !blocked && speed2 > 1 && along > 0;
      if (live || running) stepVelocity(speed, this.goal, dt, heavy === 1 ? WEIGHTY : QUICK);
      const turn = starting || braking ? (live ? 0.5 : 1) : 1 - Math.exp(-dt / (running ? RECONCILE : 0.009));
      speed.x += (v.x - speed.x) * turn;
      speed.z += (v.z - speed.z) * turn;
      const last = this.shown.point;
      const dx = last.x + speed.x * dt - x, dz = last.z + speed.z * dt - z;
      if (dx * dx + dz * dz < LIMIT * LIMIT) {
        const keep = Math.exp(-dt / (braking || blocked ? 0.12 : this.pushingOff && straight ? 0.08 : EASE));
        x += dx * keep;
        z += dz * keep;
      }
    } else {
      speed.x = v.x;
      speed.z = v.z;
    }
    // A teleport or a stalled connection must never drag the model away from its hit box.
    const dx = x - combat.x, dz = z - combat.z;
    const distance2 = dx * dx + dz * dz;
    if (!(distance2 < 1)) return this.reset();
    const fade = Math.max(0, time - r.t - LATE) / (lead + PAST_NEWEST - LATE);
    const scale = (1 - fade * fade) * (distance2 > LIMIT * LIMIT ? LIMIT / Math.sqrt(distance2) : 1);
    this.shown.point.x = this.shown.x = combat.x + dx * scale;
    this.shown.point.z = this.shown.z = combat.z + dz * scale;
    this.shown.goal.x = this.goal.x * scale;
    this.shown.goal.z = this.goal.z * scale;
    this.shown.goal.heavy = heavy === 1;
    this.shown.vx = speed.x * scale + (combat.vx ?? 0) * (1 - scale);
    this.shown.vz = speed.z * scale + (combat.vz ?? 0) * (1 - scale);
    this.shown.goalSpeed = Math.hypot(gx, gz) * scale / 100;
    this.shown.lead = lead * scale;
    // Interpolate confirmed headings along the short arc, or carry a small turn for at most one report.
    const da = live ? (live.f ?? facing) - facing : prior ? facing - (previous?.f ?? facing) : 0;
    const arc = Math.atan2(Math.sin(da), Math.cos(da));
    const window = live ? live.t - r.t : Math.abs(arc) <= 0.25 ? span : 0;
    const predicted = facing + (window > 0 ? arc * Math.min(1, (time - r.t) / window) : 0);
    const base = combat.f ?? facing;
    this.shown.facing = !Number.isFinite(predicted) ? base : scale === 1 ? predicted
      : base + scale * Math.atan2(Math.sin(predicted - base), Math.cos(predicted - base));
    this.time = time;
    return this.shown;
  }
}
