// The household shares the inner face of the south door. A clock change
// can bring several people to the threshold together. Keep the next one
// back until the first has walked across and both leaves have shut.
import type { Stop } from '../../data/castle';
import { Passage } from './sentry.ts';

export const HALL_STEP: Stop = { at: [0, 11.35], facing: 0, deed: 'stand', secs: Infinity };
const OUTSIDE: Stop = { ...HALL_STEP, at: [0, 14] };
export const TURN_TO_POST = 1.68;
export const TAKE_HANDLE = 1.5;
const READY = TURN_TO_POST + TAKE_HANDLE;

export class HallDoor {
  private crossing?: { walker: Passage; to: Stop; walking: boolean };
  private arrived?: { x: number; z: number };
  private readonly line: object[] = [];
  private readonly remaining = new Map<object, number>();
  private gallery?: object;
  open = 0;
  attending = 0;

  /** The chimney and the pitcher shelf leave one body width. Finish
   * the trip to the musicians' rail and back before Nell comes through,
   * or let her pass while the page waits at the riders' room. */
  west(who: { x: number; z: number }, crossing: boolean): boolean {
    const inside = crossing && who.x > -6.55 && who.x < -3.37 && who.z > -5.85 && who.z < 4.85;
    if (!inside) {
      if (this.gallery === who) this.gallery = undefined;
      return false;
    }
    this.gallery ??= who;
    return this.gallery !== who;
  }

  /** Keep a place in line on a skipped evening, including when the
   * first worker has stopped to let the hero past. */
  wait(who: object, distance: number, dt = 0): boolean {
    // A visitor can stop the first walker just inside the queue. Let its
    // tail reach back along the approach before the next pair overlap.
    const gap = 0.76 + dt;
    if (distance > 6.8 && !this.remaining.has(who)) {
      const tail = this.line[this.line.length - 1];
      if (!tail || distance > this.remaining.get(tail)! + gap) return false;
    }
    if (!this.line.includes(who)) this.line.push(who);
    this.remaining.set(who, distance);
    const i = this.line.indexOf(who);
    const ahead = i + Number(!!this.crossing || !!this.arrived);
    // On release the first worker needs a few strides to reach the
    // threshold. Keep the next one back until that gap really opens.
    const previous = i ? this.remaining.get(this.line[i - 1])! : 0;
    return ahead > 0 && distance <= Math.max(ahead * 0.94 + dt, previous + gap);
  }

  cancel(who: object): void {
    this.remaining.delete(who);
    if (who === this.arrived) this.arrived = undefined;
    const spot = this.line.indexOf(who);
    if (spot !== -1) this.line.splice(spot, 1);
  }

  /** A visitor can stop the first arrival just beyond the swing.
   * Hold the next worker behind the closed doors until there is room. */
  onLanding(at: { x: number; z: number }): void {
    this.arrived = at;
  }

  admit(step: Stop, morning: boolean): Passage | undefined {
    if (this.crossing || this.arrived || (morning && this.line.length)) return;
    const walker = new Passage(morning ? { ...OUTSIDE, facing: Math.PI } : step);
    this.crossing = { walker, to: morning ? { ...step, facing: Math.PI } : OUTSIDE, walking: false };
    return walker;
  }

  update(dt: number): void {
    const at = this.arrived;
    if (at && Math.hypot(at.x, at.z - HALL_STEP.at[1]) >= 1.15) this.arrived = undefined;
    const move = this.crossing;
    // The watch sees an approaching servant before they reach the arch.
    // When the signal comes from outside, let him turn and take hold first.
    if (move || (this.remaining.get(this.line[0]) ?? Infinity) < 2.8) {
      const prepare = Math.min(dt, READY - this.attending);
      this.attending += prepare;
      dt -= prepare;
    } else this.attending = Math.max(0, this.attending - dt);
    if (!move) return;
    if (!move.walking) {
      this.open = Math.min(1, this.open + dt / 1.5);
      if (this.open === 1) {
        move.walking = true;
        move.walker.go(move.to);
      }
    } else if (move.walker.arrived || move.to === OUTSIDE && move.walker.pastSwing) {
      // Keep the leaves reserved until shut. The worker already in the hall
      // can keep walking as soon as their trailing foot clears the swing.
      if (move.to !== OUTSIDE) move.walker.finished = true;
      this.open = Math.max(0, this.open - dt / 1.5);
      if (!this.open && move.walker.arrived) {
        move.walker.finished = true;
        this.crossing = undefined;
      }
    }
  }
}
