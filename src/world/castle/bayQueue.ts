// Right of way at the portcullis. Accumulate only the time a visitor
// actually blocks a passage. Recover it while the crew waits for its next
// job, never by accelerating the carried load or jumping to the new mark.
import { COOK, manifest, roundAt } from './dayBook.ts';
import { closingAt, startOf, loadAt } from './unload.ts';

export class BayQueue {
  private last = -1;
  private shown = -1;

  /** Other rooms can read a delayed round without stepping the crew. */
  projected(now: number): number {
    if (this.shown < 0 || now < this.last) return now;
    const result = this.shown + (now - this.last);
    return result > COOK + 60 ? now : result;
  }

  sample(now: number, blocked: boolean, rejected = false): number {
    const dt = now - this.last;
    const projected = this.projected(now);
    this.last = now;
    // A new visit or an explicit time jump (including studio replay).
    if (this.shown < 0 || dt < 0 || dt > 0.75) return this.shown = projected;
    const load = loadAt(this.shown);
    const start = startOf(load);
    const phase = this.shown - start;
    // Hold at a planted stance on either side. A visitor can enter behind
    // the load as well, including just before the watch lowers the bar.
    if (blocked) {
      const back = load === 'basket' && rejected;
      const lower = closingAt(back);
      // A visitor can still walk under the far end after the first few
      // degrees of travel. Brake at this exact angle, with the crank held.
      if (phase >= lower.start && phase < lower.end) return this.shown;
      for (const mark of [18.4, back ? 30 : 25.5, lower.start]) {
        const wait = start + mark;
        if (this.shown <= wait && this.shown + dt >= wait) return this.shown = wait;
      }
    }
    let next = this.shown + dt;
    if (phase >= 41 && phase < 53 && load !== 'basket') {
      next = Math.max(next, Math.min(start + 53, now, next + 0.35 * dt));
    }
    if (load === 'basket' && phase >= 74 && phase < 92) next = Math.max(next, Math.min(start + 92, now));
    if (this.shown > COOK + 60) next = now;
    return this.shown = Math.min(next, now);
  }
}

/** Keep the delay for this visit when stepping into the cellar or kitchen.
 * Only the yard decides whether the visitor is actually under the bar. */
let queue = new BayQueue(), round = -1;
export function supplyRound(hour: number, blocked?: boolean) {
  const at = roundAt(hour);
  if (round !== at.index) {
    round = at.index;
    queue = new BayQueue();
  }
  if (at.open) at.time = blocked === undefined ? queue.projected(at.time)
    : queue.sample(at.time, blocked, manifest(at.index, 'basket').rejected);
  return at;
}
