// The household shares the inner face of the south door. A clock change
// can bring several people to the threshold together. Keep the next one
// back until the first has walked across and both leaves have shut.
import type { Stop } from '../../data/castle';
import { Passage } from './sentry.ts';

export const HALL_STEP: Stop = { at: [0, 11.35], facing: 0, deed: 'stand', secs: Infinity };
const OUTSIDE: Stop = { ...HALL_STEP, at: [0, 14] };

export class HallDoor {
  private crossing?: { walker: Passage; to: Stop; walking: boolean };
  private arrived?: { x: number; z: number };
  private readonly line: object[] = [];
  open = 0;

  /** Keep a place in line on a skipped evening, including when the
   * first worker has stopped to let the hero past. */
  wait(who: object, distance: number): boolean {
    if (distance > 3.6) return false;
    if (!this.line.includes(who)) this.line.push(who);
    const ahead = this.line.indexOf(who) + Number(!!this.crossing || !!this.arrived);
    return ahead > 0 && distance <= ahead * 0.94;
  }

  cancel(who: object): void {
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
    if (!move) return;
    if (!move.walking) {
      this.open = Math.min(1, this.open + dt / 1.5);
      if (this.open === 1) {
        move.walking = true;
        move.walker.go(move.to);
      }
    } else if (move.walker.arrived) {
      this.open = Math.max(0, this.open - dt / 1.5);
      if (!this.open) {
        move.walker.finished = true;
        this.crossing = undefined;
      }
    }
  }
}
