// The page can display a result every draw even when it only budgets a solve every few draws.
import { predictMotion, QUICK, WEIGHTY } from './movement.ts';
import type { DisplayMotion } from '../net/heroMotion';
import type { ApartState } from './models/poseApartKit';

/** One per mirror. Advancing a transition spends the next regular slot, never a second job in flight. */
export class PoseDelivery {
  private action: string | undefined;
  private moving = false;
  private borrowed = false;
  private sent = NaN;
  private delay = 0;

  /** A held direction or repeated action pose has no priority. Keep a missed edge until the worker is free. */
  due(regular: boolean, busy: boolean, moving: boolean, action?: string): boolean {
    const changed = this.moving !== moving || this.action !== action;
    // At most one solve ahead of the normal schedule, even on alternating start/stop frames.
    const early = !regular || this.borrowed;
    if (regular) this.borrowed = false;
    if (busy || this.borrowed || (early && !changed)) return false;
    this.moving = moving;
    this.action = action;
    this.borrowed = early;
    return true;
  }

  /** Use game time so the lead follows slow motion, pauses and the lab's chosen frame rate. */
  asked(t: number): void { this.sent = t; }

  /** Observe the age at the first draw that can use the result. Ignore interrupted runs. */
  applied(t: number): void {
    const age = t - this.sent;
    this.sent = NaN;
    if (!(age > 0 && age < 0.1)) {
      this.delay = 0;
      return;
    }
    const sample = Math.min(age, 1 / 30);
    this.delay = this.delay ? this.delay + (sample - this.delay) * 0.25 : sample;
  }

  /** A page pose, replacement rig or gap starts a new sequence. */
  reset(): void {
    this.delay = 0;
    this.sent = NaN;
    this.moving = this.borrowed = false;
    this.action = undefined;
  }

  /** Prepare a walking pose for its expected display time. Keep the simulation, model root, action
   *  clock and solver dt unchanged. The mirror alone sees the expected location for planting its feet. */
  anticipate(state: ApartState, motion: DisplayMotion, rate: number, speed: number): void {
    const { anim } = state;
    if (!this.delay || !state.setOff || anim.action || anim.dead >= 0 || anim.sit || !(speed > 0)) return;
    const { vx, vz, goal, facing } = motion;
    if (!vx && !vz && !goal.x && !goal.z) return;
    const ahead = Math.min(this.delay, 0.12 / Math.max(1, speed, Math.hypot(vx, vz), motion.goalSpeed));
    const { v, at } = predicted;
    v.x = vx;
    v.z = vz;
    predictMotion(v, goal, ahead, predicted, goal.heavy ? WEIGHTY : QUICK);
    anim.move = Math.min(1, Math.hypot(v.x, v.z) / speed);
    anim.lean = (Math.cos(facing) * v.x - Math.sin(facing) * v.z) / speed;
    anim.phase += rate * ahead;
    state.at[0] += at.x;
    state.at[2] += at.z;
    if (state.look) {
      state.look.from[0] += at.x;
      state.look.from[2] += at.z;
    }
  }
}

const predicted = { v: { x: 0, z: 0 }, at: { x: 0, z: 0 } };
