// The paired Sword has one fixed effective mass. In p / p_normal it
// cancels, so use the velocity of the same point on the rendered edge
// in the travelling root frame. Walking and a rigid pivot earn nothing.
interface Point { x: number; y: number; z: number }
interface Interval extends Point { start: number; end: number }
const WINDOW = 1 / 30;
// Calibrated on the ordinary alternating hits. With 22 as the
// reference, even the opening cut was pinned at the damage ceiling.
const REFERENCE = 30;

/** Fraction of the arm's motion left after a confirmed contact. */
export const retained = (resistance: number) => Math.exp(-0.47 * resistance);

/** One per physical edge per swing. Measure a fixed span of game time
 *  before impact so a slowed windup really is slower. Sum vectors, not
 *  distances. Shaking back and forth cannot accumulate extra damage. */
export class SwordMomentum {
  private intervals: Interval[] = [];
  private last?: Point;
  private time = 0;

  sample(time: number, point: Point) {
    const p = this.last;
    if (p && time > this.time) {
      while (this.intervals.length && this.intervals[0].end <= this.time - WINDOW) this.intervals.shift();
      this.intervals.push({
        start: this.time, end: time,
        x: point.x - p.x, y: point.y - p.y, z: point.z - p.z,
      });
    }
    this.last = point;
    this.time = time;
  }

  /** The swept collision can occur partway through a long frame. Do
   *  not give it credit for motion that only happens after contact. */
  scale(fraction: number) {
    const last = this.intervals.at(-1);
    if (!last) return 1;
    const at = last.start + (last.end - last.start) * fraction;
    let x = 0, y = 0, z = 0;
    for (const v of this.intervals) {
      const dt = Math.min(v.end, at) - Math.max(v.start, at - WINDOW);
      if (dt <= 0) continue;
      const k = dt / (v.end - v.start);
      x += v.x * k;
      y += v.y * k;
      z += v.z * k;
    }
    const ratio = Math.hypot(x, y, z) / (WINDOW * REFERENCE);
    return Math.max(0.78, Math.min(1.12, 1 + 0.25 * (ratio - 1)));
  }

  /** The pose on this frame was already drawn. Check only the motion
   *  already sampled, including any other contacts in this same sweep.
   *  New samples will show the motor's response and need no correction. */
  spend(resistance: number) {
    const k = retained(resistance);
    for (const v of this.intervals) {
      v.x *= k;
      v.y *= k;
      v.z *= k;
    }
  }
}
