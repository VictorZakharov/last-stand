import { valueNoise3 } from '../../core/patterns';
import { BEDS, byFountain, GARDEN, HEDGE_LINE, RAIL_LINE } from '../../data/castleGarden';
import type { Node } from '../../engine/api/index.ts';
import type { Obstacle } from '../../types';
import { mulberry } from '../../util';
import { WALKS } from './gardenGround';
import type { GreenMats, Planting } from './greenery';
import { onPaving } from './paving';
import { standingOn, within } from './plots';
import { turf } from './turf';
import { clump } from './verges';

const LAWN = [0x6d9a3a, 0x7fa545, 0x5f8c34, 0x8dac52];

/** Grass standing in the lawn, thickest where the shears don't reach (along the kerbs, the beds, what stands on it), with
 *  daisies in drifts. */
export function* lawnGrass(parent: Node, planting: Planting, green: GreenMats, obstacles: readonly Obstacle[]): Generator<void> {
  const rng = mulberry(907);
  const edge = [...HEDGE_LINE, ...RAIL_LINE.slice(1)].map(([x, z]) => byFountain(x, z));
  const beds = BEDS.map((line) => line.map(([x, z]) => byFountain(x * 1.03, z * 1.03)));
  const kerbs = standingOn([...beds, ...WALKS.flatMap((one) => one.kerbs)].flat().map(([x, z]) => ({ x, z, r: 0, h: 0 })));
  const stood = standingOn(obstacles);
  for (let tries = 0; tries < 5200; tries++) {
    if (tries % 512 === 0) yield;
    const [x, z] = [GARDEN.x0 + rng() * (GARDEN.x1 - GARDEN.x0), GARDEN.z0 + rng() * (GARDEN.z1 - GARDEN.z0)];
    if (!within(edge, x, z) || WALKS.some((paved) => onPaving(paved, x, z)) || beds.some((line) => within(line, x, z))) continue;
    if (stood.on(x, z, 0.02)) continue;
    const kerb = kerbs.nearest(x, z);
    if (rng() > 0.05 + 0.5 * Math.exp(-Math.max(0, kerb - 0.1) / 0.16)) continue;
    clump(planting, x, z, rng, 0.13, LAWN);
    const drift = 0.5 + 0.5 * Math.sin(x * 0.8) * Math.sin(z * 0.9 + 1);
    if (rng() < drift * 0.6) for (let k = 0; k < 2; k++) planting.flower(x + (rng() - 0.5) * 0.35, 0.1 + rng() * 0.03, z + (rng() - 0.5) * 0.35, 0.045,
      k ? 0xc9c4b2 : 0xd9b23a);
  }
  yield* turf(parent, green.turf, [GARDEN.x0, GARDEN.x1, GARDEN.z0, GARDEN.z1], (x, z) => {
    if (!within(edge, x, z) || WALKS.some((paved) => onPaving(paved, x, z)) || beds.some((line) => within(line, x, z))) return null;
    if (stood.on(x, z, 0)) return null;
    const dry = valueNoise3(x * 0.4, 7.2, z * 0.4, 53), light = 0.86 + 0.34 * valueNoise3(x * 1.7, 1.3, z * 1.7, 54);
    return { thick: 0.55 + 0.35 * dry, tint: [light * (0.66 + 0.34 * dry), light * (0.94 + 0.1 * dry), light * 0.62] };
  }, 882);
}
