// A page and its worker have different time origins. Send absolute deadlines across the boundary.
import type { FrameBudget } from '../bulwark';

export const work = {
  deadline: 0, pending: false, deliveryMs: 0, began: undefined as number | undefined,
  start(at: number, target: number) {
    this.began = at;
    this.deadline = performance.timeOrigin + at + target;
  },
  // Only the next submission belongs to this host turn. Standalone draws use their own start.
  takeStart() {
    const began = this.began;
    this.began = undefined;
    return began;
  },
  reset() { this.began = undefined; this.deadline = this.deliveryMs = 0; this.pending = false; },
};

export type Limits = {
  target: number;
  reserve: number;
  preferred: number;
  wait: number;
};

// The same deadline is charged for every client. A late delivery or a queued frame
// leaves only the bounded progress turn. A context without a worker incurs no penalty.
export class FrameSchedule {
  private budget?: FrameBudget;
  private busy = 0;
  private opening = 0;
  private deadline = 0;
  private start = 0;
  private progress = false;

  begin(start: number, now: number, limits: Limits, Budget?: typeof FrameBudget): number {
    this.start = start;
    const { target, preferred, wait } = limits;
    const reserve = work.pending || work.deliveryMs >= target ? target : limits.reserve;
    if (Budget) {
      this.budget ??= new Budget();
      const left = this.budget.begin(start, now, target, reserve, preferred, wait);
      this.progress = this.budget.forced();
      return left;
    }
    // During module download only. Keep in sync with FrameBudget::begin.
    this.deadline = start + target - reserve;
    const busy = this.deadline - now < 0.25;
    this.busy = busy ? this.busy + 1 : 0;
    this.progress = wait > 0 && this.busy >= wait && (now - start <= preferred || this.busy >= 2 * wait);
    if (this.progress) {
      this.busy = 0;
      this.deadline = now + 1;
    } else if (busy) this.deadline = now;
    return this.deadline - now;
  }

  left(now: number): number {
    if (this.budget) return this.budget.left(now);
    const left = this.deadline - now;
    return left < 0.25 ? 0 : left;
  }

  // Optional faster presentation target during opening. Avoid indefinitely starving a lower priority queue.
  remaining(now: number, opening: boolean, interval = 1000 / 144, margin = 0.5): number {
    const left = this.left(now);
    if (!left) return 0;
    if (!opening || this.progress) {
      this.opening = 0;
      return left;
    }
    const fast = this.start + interval - margin - now;
    if (fast < 0.25 && ++this.opening < 4) return 0;
    this.opening = 0;
    return Math.min(left, Math.max(0.25, fast));
  }

  free() { this.budget?.free(); this.budget = undefined; }
}
