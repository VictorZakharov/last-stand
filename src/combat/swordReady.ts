// The owner advances this clock even when the rig isn't drawn. A tap
// never queues a cast. Held input is polled again once the hand is free.
import { SWORD_CARRY as timing } from '../data/sword.ts';

export class SwordReady {
  drawn = 0;
  private idle: number = timing.idle;

  get walking() { return this.idle < timing.idle; }

  reset() {
    this.drawn = 0;
    this.idle = timing.idle;
  }

  request() {
    // Consecutive held frames belong to the same press. A draw-only
    // tap starts the timeout on its first frame, independent of release.
    if (!this.walking) this.idle = 0;
    return this.drawn === 1;
  }

  attack() {
    this.drawn = 1;
    this.idle = 0;
  }

  step(dt: number, attacking: boolean) {
    if (attacking) return this.attack();
    const remaining = Math.max(0, timing.idle - this.idle);
    this.idle = dt + 1e-9 >= remaining ? timing.idle : this.idle + dt;
    this.drawn = Math.min(1, this.drawn + Math.min(dt, remaining) / timing.draw);
    this.drawn = Math.max(0, this.drawn - Math.max(0, dt - remaining) / timing.stow);
    if (this.drawn > 1 - 1e-9) this.drawn = 1;
    else if (this.drawn < 1e-9) this.drawn = 0;
  }
}
