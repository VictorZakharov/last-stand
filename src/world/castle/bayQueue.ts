// Right of way at the portcullis. Accumulate only the time a visitor
// actually blocks a passage. Recover it while the crew waits for its next
// job, never by accelerating the carried load or jumping to the new mark.
import { startOf, loadAt } from './unload.ts';

export class BayQueue {
  private last = -1;
  private shown = -1;

  sample(now: number, blocked: boolean): number {
    const dt = now - this.last;
    this.last = now;
    // A new visit or an explicit time jump (including studio replay).
    if (this.shown < 0 || dt < 0 || dt > 0.75) return this.shown = now;
    const load = loadAt(this.shown);
    const start = startOf(load);
    const phase = this.shown - start;
    const wait = start + 18.4;
    if (blocked && this.shown <= wait && this.shown + dt >= wait) return this.shown = wait;
    let next = this.shown + dt;
    if (phase >= 41 && phase < 53 && load !== 'basket') {
      next = Math.max(next, Math.min(start + 53, now, next + 0.35 * dt));
    }
    if (load === 'basket' && phase >= 74 && phase < 92) next = Math.max(next, Math.min(start + 92, now));
    if (this.shown > 402) next = now;
    return this.shown = Math.min(next, now);
  }
}
