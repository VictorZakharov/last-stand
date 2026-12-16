// The owner advances this clock even when the rig isn't drawn. A tap
// never queues a cast. Held input is polled again once the hand is free.
import { SWORD_CARRY as timing } from '../data/sword.ts';

export class SwordReady {
  drawn = 0;
  private idle: number = timing.idle;

  get walking() { return this.idle < timing.idle; }

  // The tail of a tap settles to low carry. A held press can branch
  // at the actual clearance frame and never plays that settling pose.
  fromDraw = false;

  reset() {
    this.fromDraw = false;
    this.drawn = 0;
    this.idle = timing.idle;
  }

  request() {
    if (!this.walking) this.idle = 0;
    return this.drawn >= timing.clear;
  }

  attack() {
    this.fromDraw = false;
    this.drawn = 1;
    this.idle = 0;
  }

  step(dt: number, attacking: boolean) {
    if (attacking) return this.attack();
    const previous = this.drawn;
    const remaining = Math.max(0, timing.idle - this.idle);
    this.idle = dt + 1e-9 >= remaining ? timing.idle : this.idle + dt;
    this.drawn = Math.min(1, this.drawn + Math.min(dt, remaining) / timing.draw);
    this.drawn = Math.max(0, this.drawn - Math.max(0, dt - remaining) / timing.stow);
    if (this.drawn > 1 - 1e-9) this.drawn = 1;
    else if (this.drawn < 1e-9) this.drawn = 0;
    // A later tap during the return to low carry must not jump
    // back to the pose at the belt.
    this.fromDraw = previous < timing.clear && this.drawn >= timing.clear;
  }
}
