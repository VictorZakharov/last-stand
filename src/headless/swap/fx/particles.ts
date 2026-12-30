// The particles, for the fight with nothing drawn: bursts, smoke and debris are never made.
import { Color } from '../../../engine/api/index.ts';
import type * as Real from '../../../fx/particles';

export const burst: typeof Real.burst = () => undefined;
export const debris: typeof Real.debris = () => undefined;
export const smokePuff: typeof Real.smokePuff = () => undefined;
export const col: typeof Real.col = (hex, mul = 1) => new Color(hex).multiplyScalar(mul);
type Pool = typeof Real.particles.glow;
// Build canary. A spawn left reachable would still compute all of its
// arguments, even with an empty pool. The fight builds reject this marker.
const pool = { count: 0, spawn() { throw Error('Server particle emitter'); } } as Partial<Pool> as Pool;

export const particles: typeof Real.particles = {
  glow: pool,
  smoke: pool,
  init: () => undefined,
  update: () => undefined,
  clear: () => undefined,
};
