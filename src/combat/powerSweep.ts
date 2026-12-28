// A Power Strike from the side, as it goes round him: the weapon out at arm's length and level from one side to the other,
// at one speed through everyone it meets, as the arrow on the ground said it would. (Posed by an ordinary cut's keys it
// was checked in the first body, then the arm folded home: from the owner, "side swing does not visibly swing according to
// arc shown in strike preview".) His pose, the ground's fire and the lab's reading all go by this one clock.
import type { Strike } from './heldStrikes.ts';
import { tunable } from '../core/tuning.ts';
import { clamp, smooth } from '../util.ts';

/** how far to either side it goes in all (rad), how fast it crosses the middle (rad/s), and when before it lands it has come
 *  out level from where it was held (s) */
export const SWEEP = tunable('powerSweep', { ends: 2.05, speed: 17, level: 0.075 });

/** How far round it is (rad, his left positive), and how much of his pose is the sweep's (0 to 1). */
export interface PowerSweep { round: number; share: number }

export const sweepsRound = (strike?: Strike): strike is 'right' | 'left' => strike === 'right' || strike === 'left';

/** Where it is `since` it landed (s, before it less than 0), let go `wind` before that; `pace` the weapon's weight. */
export function powerSweep(strike: 'right' | 'left', since: number, wind: number, pace: number): PowerSweep {
  const goes = strike === 'right' ? 1 : -1, level = SWEEP.level * pace;
  return {
    round: goes * SWEEP.ends * Math.tanh(since * SWEEP.speed / pace / SWEEP.ends),
    share: smooth(clamp((since + wind) / Math.max(0.01, wind - level), 0, 1)),
  };
}

/** ...and when it comes `round` that far the way it goes (rad past his middle, less than 0 before it): since it landed (s). */
export const powerSwept = (round: number, pace: number): number =>
  Math.atanh(clamp(round / SWEEP.ends, -0.97, 0.97)) * SWEEP.ends * pace / SWEEP.speed;
