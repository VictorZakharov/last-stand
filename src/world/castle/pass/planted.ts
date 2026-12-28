// Where every tree of the pass stands: in drifts as the woods lie (`cover.ts`), oaks and ashes on the valley's floor and firs
// up its sides, a tree a square of a grid each moved about in its own. Smaller the farther off, so the mountains are taken
// for the miles away they'd be. Plain numbers, for a worker.
import { mulberry, TAU } from '../../../util';
import { onLand, steepAt, woodsAt } from './cover';
import { EDGE, LAND, landHigh } from './lie';
import { noiseAt } from './noise';

/** A tree: where its foot is, how it's turned, how high it is (m), its kind's place among its sort's, and its own tone (0 to 1) */
export interface Stood { x: number; y: number; z: number; turn: number; high: number; fir: boolean; kind: number; tone: number }

/** how far out from the land's middle a tree is its own model, and past there a picture (m) */
export const MODELLED = 96;
/** how far apart they stand, the models and the pictures (m) */
const APART = { near: 5.4, far: 3.7 };

/** Whether a picture of a tree would stand mostly in the slope: it's a flat card faced to the castle, and with the ground risen
 *  over most of it on one side, or before it, a sliver of it hung on the rock. */
function buried(x: number, z: number, y: number, high: number): boolean {
  const out = Math.hypot(x - LAND.x, z - LAND.z), [toX, toZ] = [(LAND.x - x) / out, (LAND.z - z) / out];
  const aside = high * 0.2;
  const over = Math.max(landHigh(x - toZ * aside, z + toX * aside), landHigh(x + toZ * aside, z - toX * aside), landHigh(x + toX * 2, z + toZ * 2));
  return over - y > high * 0.3;
}

/** Every tree from `from` m out to `to` m, `apart` m from the next, thick enough woods. */
function* grown(from: number, to: number, apart: number, seed: number): Generator<void, Stood[]> {
  const rng = mulberry(seed);
  const trees: Stood[] = [];
  const half = Math.ceil(to / apart);
  for (let i = -half; i <= half; i++) {
    if ((i + half) % 12 === 11) yield;
    for (let j = -half; j <= half; j++) {
      const [dx, dz, turn, size, tone, pick, chance] = [rng(), rng(), rng(), rng(), rng(), rng(), rng()];
      const [x, z] = [LAND.x + (i + dx * 0.9) * apart, LAND.z + (j + dz * 0.9) * apart];
      const out = Math.hypot(x - LAND.x, z - LAND.z);
      if (out < from || out >= to) continue;
      const y = landHigh(x, z), steep = steepAt(x, z, y);
      const woods = woodsAt(x, z, y, steep);
      if (chance > woods * 1.15 || !onLand(x, z)) continue;
      const fir = pick < 0.5 + (y - 14) * 0.022 + noiseAt(x * 0.018, z * 0.018, 91) * 0.9;
      const shrunk = 1 - 0.42 * Math.max(0, (out - MODELLED) / (EDGE - MODELLED));
      // (the wood's edge is young trees)
      const old = 0.62 + 0.38 * Math.min(1, woods * 1.6);
      const high = (fir ? 7.4 + size * 5.2 : 5.6 + size * 3.2) * old * shrunk;
      if (from >= MODELLED && buried(x, z, y, high)) continue;
      trees.push({ x, z, y, turn: turn * TAU, fir, kind: Math.floor(tone * 977) % 3, tone, high });
    }
  }
  return trees;
}

/** The trees near enough to be their own models. */
export const nearTrees = (): Generator<void, Stood[]> => grown(0, MODELLED, APART.near, 4401);
/** The trees that are pictures of them. */
export const farTrees = (): Generator<void, Stood[]> => grown(MODELLED, EDGE - 3, APART.far, 4402);
