import { valueNoise3 } from '../../core/patterns';
import { PLACES } from '../../data/castle';
import { fromWalls } from '../../data/castlePlan';
import type { Geometry } from '../../engine/api/index.ts';
import type { Obstacle } from '../../types';
import { standingOn } from './plots';
import { grow, sow } from './turfCells';
import { floorOf, isBuilt, isCovered, isPaved, turfAt } from './wardWays';

/** the box the ward's ground is in: x and z from and to (m) */
export const BOX = [-34, 34, -56, 25] as const;

const SEED = 881;
export function sowWard() {
  return sow(BOX, (x, z) => {
    const inside = fromWalls(x, z);
    if (inside < 0.02 || isBuilt(x, z) || isCovered(x, z) || isPaved(x, z)) return null;
    const thick = Math.max(turfAt(x, z), (1 - inside / 1.3) * 0.8);
    if (thick < 0.12) return null;
    const dry = valueNoise3(x * 0.5, 5.2, z * 0.5, 51), light = 0.7 + 0.35 * valueNoise3(x * 1.9, 3.3, z * 1.9, 52);
    // (closest round the cook's fire, where one stands to talk to him, and close to its very edge there: elsewhere it's crossed)
    const byFire = Math.min(1, Math.max(0, (8 - Math.hypot(x - PLACES.cauldron.x, z - PLACES.cauldron.z)) / 3));
    const closed = Math.min(1, Math.max(0, (thick - 0.12) / 0.3));
    const sheets = 2 * thick * (1 - byFire) + 10 * closed ** 0.7 * byFire;
    return { thick: thick + (closed - thick) * byFire, sheets, tint: [light * (0.66 + 0.5 * dry), light * (0.68 + 0.15 * dry), light * (0.7 - 0.08 * dry)] };
  }, SEED);
}

export function* wardTurf(obstacles: readonly Obstacle[], seeds?: Parameters<typeof grow>[1]): Generator<void, Geometry[]> {
  const stood = standingOn(obstacles);
  return yield* grow(BOX, seeds ?? (yield* sowWard()), SEED, floorOf, (x, z) => stood.on(x, z, 0.03));
}
