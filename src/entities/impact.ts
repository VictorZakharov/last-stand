import { POISE } from '../data/balance';

/** Sample only on contact. Protection after a break lets a defender
 *  finish recovering even against simultaneous hits from a crowd. */
export class Poise {
  private strain = 0;
  private last = -Infinity;
  private safe = -Infinity;

  reset(): void {
    this.strain = 0;
    this.last = this.safe = -Infinity;
  }

  take(now: number, force: number, capacity: number, grace: number): number {
    if (now < this.safe) return 0;
    const carried = Math.max(0, this.strain - (now - this.last) * POISE.recover);
    this.last = now;
    this.strain = carried + force / capacity;
    if (this.strain < 1) return this.strain;
    this.strain = 0;
    this.safe = now + grace;
    return 1;
  }
}

// Only the contact pose holds. Neither game time nor input pauses.
export interface Impact {
  at: number;
  hold: number;
  down: boolean;
}

/** Land on the authored contact frame even when a step skipped over it.
 *  Release from rest, taking back the borrowed time inside this recovery.
 *  Arrive at the next cast with the original exit speed. */
export function release(age: number, remaining: number, hold: number): number {
  if (remaining <= 0 || age >= remaining) return 1;
  if (age <= hold) return 0;
  const t = (age - hold) / (remaining - hold);
  const endSpeed = 1 - hold / remaining;
  return t * t * (3 - 2 * t - endSpeed * (1 - t));
}

/** Start on the contact frame, covering only this step's share. A
 *  fixed initial angle snapped just as far at quarter speed as at 1x. */
export function reaction(age: number, hit: Impact): number {
  const sink = (hit.down ? 0.076 : 0.067) + hit.hold * 0.52;
  if (age < sink) {
    const k = Math.sin(Math.PI * 0.5 * age / sink);
    return hit.down ? k : k * (0.36 + 0.64 * k);
  }
  const rise = Math.min(1, (age - sink) / (hit.down ? 0.27 : 0.21));
  return 1 - rise * rise * (3 - 2 * rise);
}

/** The shoulders move first. The knees catch the weight later, then
 *  release it without a discontinuity at either end of the interval. */
export function pulse(t: number, peak: number, end: number): number {
  if (t <= 0 || t >= end) return 0;
  const k = t < peak ? t / peak : (end - t) / (end - peak);
  return k * k * (3 - 2 * k);
}
