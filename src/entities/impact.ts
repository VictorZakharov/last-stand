// Shared visual timing, in game seconds. Never stop input, attacks or AI.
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

/** Immediate compression at contact, then the shoulders finish travelling
 *  over the planted feet. The body rises more slowly than it went down. */
export function reaction(age: number, hit: Impact): number {
  const t = age - hit.hold;
  if (t <= 0) return 0.62;
  const sink = hit.down ? 0.092 : 0.078;
  if (t < sink) return 1 - 0.38 * (1 - t / sink) ** 2;
  const rise = Math.min(1, (t - sink) / (hit.down ? 0.27 : 0.21));
  return 1 - rise * rise * (3 - 2 * rise);
}
