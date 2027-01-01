// Her cocoon's clock, plain numbers alone: how far she is wound in and when she bursts out. The fight, her model, the
// effects and the tests all read this one clock.
import { COCOON } from '../data/foes/lunaveil.ts';

/** the moments of it (s from its start): it's whole, it stirs, she bursts out */
export const COCOON_AT = {
  whole: COCOON.wrap, stirs: COCOON.wrap + COCOON.sealed - COCOON.stir, bursts: COCOON.wrap + COCOON.sealed,
} as const;
export const COCOON_TIME = COCOON_AT.bursts + COCOON.spread;

/** How far she's wound in, `time` s into it (0 to 1): off at once as she bursts out. */
export function wound(time: number): number {
  if (time >= COCOON_AT.bursts) return 0;
  const k = Math.max(0, Math.min(1, time / COCOON.wrap));
  return k * k * (3 - 2 * k);
}

/** How hard it shakes (0 to 1): a tremble now and then, then harder and harder till it gives. */
export const stirring = (time: number): number =>
  time >= COCOON_AT.bursts ? 0 : Math.max(0, Math.min(1, (time - COCOON_AT.stirs) / COCOON.stir));
