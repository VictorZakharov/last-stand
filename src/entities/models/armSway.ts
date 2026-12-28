// The arms' swing at a run, as a body's own: pendulums the legs under them drive (`walkCycle` in rig.ts hangs each arm's
// joints on it, one after another; how far each goes is `runForm.ts`'s).
import type { Joints } from './rig';

/** how loosely an arm hangs in its shoulder (its damping, a share of critical): looser, it's slower to take up a new
 *  stride; stiffer, it copies each jolt of the thigh */
const LOOSE = 0.4;
/** the longest step it swings by (rad of the stride) */
const STEP = 0.1;
/** a swing is let past its whole by this much, softly */
const OVER = 0.12;

const between = (from: number, to: number): number => Math.atan2(Math.sin(to - from), Math.cos(to - from));

/**
 * The arms as pendulums the legs swing: one swing for the pair, one arm back as the other comes forward. It takes the
 * thighs' swing at the stride's own rate whole and with no delay, and little of what is quicker, so the arm turns round
 * smoothly at the ends of its swing. (The thighs' own angle, cut off at the end of the arm's reach, stopped the upper
 * arm dead there four frames a stride.) Its lag is asked of it, never of the clock, so each joint down the arm follows
 * the one above it at any speed and through a turn.
 */
export class ArmSway {
  private at = 0;
  private rate = 0;
  private phase = 0;
  private drive = 0;

  /** Not running: the swing is `drive`, ready to run on from it. */
  rest(phase: number, drive: number): void {
    this.at = this.drive = drive;
    this.rate = 0;
    this.phase = phase;
  }

  /** The stride moved on to `phase`, the thighs apart by `drive` (1: the whole of a run's swing). */
  follow(phase: number, drive: number): void {
    const on = Math.abs(between(this.phase, phase));
    this.phase = phase;
    if (on < 1e-5) return;
    const steps = Math.ceil(on / STEP);
    const step = on / steps;
    const driven = (drive - this.drive) / on;
    this.drive = drive;
    for (let i = 0; i < steps; i++) {
      this.rate += step * (2 * LOOSE * (driven - this.rate) - this.at);
      this.at += step * this.rate;
    }
  }

  /** The swing `lag` rad of the stride ago (-1 to 1: the left arm forward to back). */
  late(lag: number): number {
    const whole = Math.hypot(this.at, this.rate);
    const most = whole > 1 ? 1 + OVER * (1 - Math.exp((1 - whole) / OVER)) : whole;
    return (this.at * Math.cos(lag) - this.rate * Math.sin(lag)) * (whole > 1e-6 ? most / whole : 1);
  }
}

const sways = new WeakMap<Joints, ArmSway>();

/** The arms' swing of the body `joints` are. */
export function armSwayOf(joints: Joints): ArmSway {
  let sway = sways.get(joints);
  if (!sway) sways.set(joints, sway = new ArmSway());
  return sway;
}
