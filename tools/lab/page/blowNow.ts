// The blow a hero makes now, for a frame's line in `stride --frames`. Apart from `strideBlades.ts`, whose unit test
// loads it with none of the game's code.
import { cleaveBeat, type CleaveMove } from '../../../src/combat/cleaveMotion';
import type { Lab } from './lab';

/** The blow he makes now and how far through it he is (0 its wind-up's start, 1 as it lands, 2 settled), if any. */
export function blowNow(lab: Lab): string {
  const { casting } = lab.player as unknown as { casting?: Casting };
  if (!casting?.motion) return '';
  const { motion, t, fireAt, dur, run = 0 } = casting;
  const from = motion.cut === 'overhead' ? 'over' : motion.side > 0 ? 'right' : 'left';
  return `${from} ${cleaveBeat(motion, t, fireAt, dur, run, 0).beat.toFixed(2)}`;
}
interface Casting { motion?: CleaveMove; t: number; fireAt: number; dur: number; run?: number }
