// What dresses the ward: the traders' stalls and the watch's board (stalls.ts), tubs of flowers, the herbs in the kitchen's
// beds and the weeds at the walls' feet. Keep the goods by the watch, off the patrol's path and clear of the carrier's
// yoke all the way from the well to the cook.
import { ARCH } from '../../data/castle';
import { inFrame } from '../../data/castlePlan';
import { mulberry, TAU } from '../../util';
import { walkedPast } from '../solids';
import { APPLES, fruitTree } from './fruitTrees';
import { Planting, type GreenMats } from './greenery';
import { at, drum, type Yard } from './kit';
import { herbBeds } from './kitchenYard';
import type { Scenery } from './scenery';
import { bowyer, dyer, orders, provisions, supplies, wagon } from './stalls';
import { coopered } from './stores';
import { verges } from './verges';
import { turfAhead } from './wardGround';

/** where the tubs of flowers stand: by the keep's door and its pillars, at the inner gate, the traders' and the board, and either side of the arch */
const TUBS = [[-5.6, -15], [5.6, -15], [-9.0, -14.7], [9.0, -14.7], [-8.6, 1.75], [-1.4, 1.75], [11.4, 3.5], [0.7, 17.4], [16.2, -14.2], [-11.8, -9.2],
  inFrame(ARCH, -2.55, 0.5), inFrame(ARCH, 2.55, 0.5)] as const;

/** the orchard's trees, and the two that shade the court (x, z) */
const ORCHARD = [[27.2, -36.4], [28.2, -41], [24.4, -42.4], [-14.6, -3.5], [15.6, -3.7]] as const;

/** Herbs, marigolds and roses in the ward. Draw all the tufts together and the flowers together. */
export function* dressWard(yard: Yard, green: GreenMats, workers: boolean, scenery?: Scenery): Generator<void | PromiseLike<unknown>, ReturnType<typeof turfAhead>, undefined> {
  const market = scenery && (yield* scenery('market', yard.group, yard.mats));
  if (market) yard.obstacles.push(...market.obstacles);
  else {
    wagon(yard);
    yield;
    provisions(yard);
    yield;
    orders(yard);
    yield;
    dyer(yard);
    yield;
    bowyer(yard);
    yield;
    yield* supplies(yard);
  }
  yield;
  const { mats: m, group } = yard;
  for (const [k, [x, z]] of ORCHARD.entries()) {
    yield* fruitTree(yard, green, x, z, 31 + k * 17, APPLES);
    yield;
  }
  const planting = new Planting(734);
  const rng = mulberry(184);
  const [gold, scarlet, cream] = [{ foot: 0xb8640f, lip: 0xd9992a, heart: 0x7d3a0c }, { foot: 0x7d1018, lip: 0xb8262f, heart: 0xb98a1c },
    { foot: 0x9a8a62, lip: 0xc2b48c, heart: 0xb97c18 }];
  for (const [x, z] of TUBS) {
    yield;
    const planter = at(yard, 'flower tub', x, z), ground = planter.position.y;
    coopered(planter, m, [[0.36, 0], [0.42, 0.22], [0.46, 0.45]], 0, 0, 0, { hoops: [0.07, 0.36], wood: m.planks, iron: m.iron, staves: 18 });
    drum(planter, 0.43, 0.42, 0.018, 0, 0.42, 0, m.earth, 14);
    yard.obstacles.push({ x, z, r: 0.46, h: 0.64 });
    walkedPast(planter);
    for (let k = 0; k < 34; k++) {
      const r = 0.45 * Math.sqrt(rng()), a = rng() * TAU;
      const px = x + r * Math.sin(a), pz = z + r * Math.cos(a), y = ground + 0.75 - 0.47 * r + rng() * 0.11;
      planting.tuft(px, y - 0.12, pz, 0.42, k % 2 ? 0x547439 : 0x789841);
      if (k % 2) planting.clump(k % 3 ? 'marigold' : 'daisy', k % 3 ? (k % 4 > 1 ? gold : scarlet) : cream, px * 0.8 + x * 0.2, y - 0.26, pz * 0.8 + z * 0.2, 1.05);
    }
  }
  yield;
  const turf = turfAhead(workers, yard.obstacles);
  yield* verges(planting, yard.obstacles);
  yield;
  yield* herbBeds(yard, planting);
  yield;
  yield* planting.steps(group, green);
  return turf;
}
