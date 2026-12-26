// The paired Sword has one fixed effective mass. In p / p_normal it
// cancels, so use the velocity of the same point on the rendered edge
// in the travelling root frame. Walking and a rigid pivot earn nothing.
interface Point { x: number; y: number; z: number }
interface Interval extends Point { start: number; end: number }
const WINDOW = 1 / 30;
// Use the same span of game time at every frame rate. Include the
// approach and the surface pass. At confirmation the fitted arm may
// already be slowing, especially at high simulation rates.
const SINGLE_WINDOW = 1 / 8;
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
      while (this.intervals.length && this.intervals[0].end <= this.time - SINGLE_WINDOW) this.intervals.shift();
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
  private speed(fraction: number, span = WINDOW) {
    const last = this.intervals.at(-1);
    if (!last) return 0;
    const at = last.start + (last.end - last.start) * fraction;
    let x = 0, y = 0, z = 0;
    for (const v of this.intervals) {
      const dt = Math.min(v.end, at) - Math.max(v.start, at - span);
      if (dt <= 0) continue;
      const k = dt / (v.end - v.start);
      x += v.x * k;
      y += v.y * k;
      z += v.z * k;
    }
    return Math.hypot(x, y, z) / span;
  }

  // The motion and continuous contact checks already reject a tap.
  // Scale the accepted motion from zero, with no minimum award. `weight`: how many times a Sword's the weapon is.
  single(fraction: number, weight = 1) {
    return Math.min(1.12, this.speed(fraction, SINGLE_WINDOW) * weight / 15);
  }

  scale(fraction: number) {
    if (!this.intervals.length) return 1;
    const ratio = this.speed(fraction) / REFERENCE;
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
