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
  /** struck from above by a blow that rocks it back: its knees give this many times as far as another's */
  buckle?: number;
  height?: number;
  rise?: number;
  /** Direction before a moving limb deflected the prop. */
  incoming?: { x: number; z: number };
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

const sinkTime = (hit: Impact) => (hit.down ? 0.076 : 0.067) + hit.hold * 0.52;

/** Start on the contact frame, covering only this step's share. A
 *  fixed initial angle snapped just as far at quarter speed as at 1x. */
export function reaction(age: number, hit: Impact): number {
  const sink = sinkTime(hit);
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

// Each blow keeps its own clock and world direction. An opposite blow
// can turn the shoulders back while the knees still take the first one.
interface Blow {
  start: number;
  hit: Impact;
  weight: number;
  x: number;
  z: number;
  caught: boolean;
}

function settle(t: number, peak: number, end: number): number {
  const u = Math.min(1, (t - peak) / (end - peak));
  return (1 - u) ** 3 * (1 + 3 * u);
}
const delayed = (t: number, peak: number, end: number) =>
  t < peak ? pulse(t, peak, end) : settle(t, peak, end);

// Leave individual hits alone. Soften the limit under simultaneous
// hits without clipping a reversing shoulder or the start of a step.
function limit(v: number, most = 1): number {
  const over = Math.abs(v) - most;
  return over <= 0 ? v : Math.sign(v) * (most + 0.28 * Math.tanh(over / 0.28));
}

/** the most of a blow a body's pose takes: past it a held swing's reel was whole in its first frame, a golem side on in one
 *  and face on in the next */
const MOST_WEIGHT = 2;
/** how many times as long as a man a big foe takes to be driven round, and to come back */
export const BIG_FOE_REELS = 2.1;

export class Recoil {
  private blows: Blow[] = [];
  until = -Infinity;
  recoil = 0; twist = 0; back = 0; crush = 0;
  load = 0; trail = 0; catchStep = 0;

  /** how many times a man's time it takes */
  private readonly slow: number;

  constructor(slow = 1) { this.slow = slow; }

  add(hit: Impact, weight: number, x: number, z: number, caught: boolean, firstStep = 0): void {
    this.blows = this.blows.filter(b => hit.at - b.hit.at < 0.92 * this.slow);
    // Borrow the first step once. Adding each frame's dt at sample time
    // can wind a reaction backwards on a short frame after a long one.
    this.blows.push({ hit, weight: Math.min(weight, MOST_WEIGHT), x, z, caught, start: hit.at - firstStep });
    this.until = hit.at + 0.92 * this.slow;
  }

  sample(now: number, facing: number): this {
    const s = Math.sin(facing), c = Math.cos(facing);
    let recoil = 0, twist = 0, back = 0, crush = 0, load = 0, trail = 0, step = 0, most = 1;
    for (const b of this.blows) {
      const t = (now - b.start) / this.slow;
      if (t <= 0 || t >= 0.92) continue;
      const peak = sinkTime(b.hit);
      const force = b.weight * (t < peak ? reaction(t, b.hit) : settle(t, peak, 0.78));
      // The shoulders take the incoming motion first. By the end of
      // the check the rest of the reaction follows the local contact.
      const arc = b.hit.incoming;
      const k = arc && t < b.hit.hold ? settle(t, 0, b.hit.hold) : 0;
      const x = arc ? b.x + k * (arc.x - b.x) : b.x;
      const z = arc ? b.z + k * (arc.z - b.z) : b.z;
      const side = s * z - c * x;
      // High hits lead with the shoulders. The legs absorb more of a
      // descending or low contact. Retain that split on each old blow.
      const high = (b.hit.height ?? 0.55) - 0.55, rise = b.hit.rise ?? 0;
      const shoulder = force * (1 + high * 0.5);
      recoil += shoulder;
      back += shoulder * (0.31 * rise - s * x - c * z);
      if (b.hit.down) crush += force;
      else twist += shoulder * side;
      const give = b.hit.buckle ?? 1;
      most = Math.max(most, give);
      load += (give > 1 ? give * Math.min(1, b.weight) : b.weight) * (1 - 0.45 * high - 0.28 * rise) * delayed(t, 0.145, 0.92);
      trail += b.weight * delayed(t - 0.026, 0.1, 0.79);
      // (every blow is caught on a foot, not only a dazed foe's: with both planted, struck foes swayed like puppets. One
      // from above buckles him first, and has no side of its own)
      const foot = b.hit.down ? (side < 0 ? -1 : 1) : side;
      step += foot * b.weight * (b.caught ? 1 : 0.85) * (b.hit.down ? pulse(t - 0.09, 0.1, 0.26) : pulse(t - 0.04, 0.08, 0.2));
    }
    this.recoil = limit(recoil);
    this.twist = limit(twist);
    this.back = limit(back);
    this.crush = limit(crush);
    this.load = limit(load, most);
    this.trail = limit(trail);
    this.catchStep = limit(step);
    return this;
  }
}
