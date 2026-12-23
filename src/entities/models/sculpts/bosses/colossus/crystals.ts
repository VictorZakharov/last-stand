// The Hollow Colossus's amethysts: a crown fanned over its head from temple to temple, a mane of them broken out of its
// back and shoulders, the geode in its chest with one great crystal afloat in it, and the shards that ring it.
import { mergeGeometries, type Geometry, type Vec3Tuple } from '../../../../../engine/api/index.ts';
import { crystals, lining, type Crystal } from '../../../form/crystals';
import { mulberry } from '../../../../../util';
import { GEODE } from './body';
import { AMETHYST } from './tones';

const LIT = { ...AMETHYST, glow: [0.03, 0.34] as [number, number] };

/** The crown (the head's space): each crystal's foot before the brow and its point (x, y), and how thick it is. */
const CROWN: [foot: [number, number], point: [number, number], r: number][] = [
  [[0, 0.178], [0, 0.45], 0.05], [[0.066, 0.182], [0.094, 0.375], 0.038], [[0.112, 0.18], [0.156, 0.318], 0.03], [[0.144, 0.168], [0.19, 0.238], 0.02],
];
export function crown(): Geometry {
  const list = CROWN.flatMap(([foot, point, r]): Crystal[] => (foot[0] ? [1, -1] : [1]).map((side) => ({
    at: [foot[0] * side, foot[1], 0.092 - Math.abs(foot[0]) * 0.35], way: [(point[0] - foot[0]) * side, point[1] - foot[1], -0.03],
    long: Math.hypot(point[0] - foot[0], point[1] - foot[1]), r: r * (side > 0 ? 1 : 0.92), foot: 0.2, neck: 0.66,
  })));
  // (and a lesser row behind it)
  for (const [x, long, r] of [[0.03, 0.2, 0.03], [-0.035, 0.17, 0.028], [0.085, 0.13, 0.024], [-0.09, 0.14, 0.024]]) {
    list.push({ at: [x, 0.2 - Math.abs(x) * 0.4, 0.0], way: [x * 2.4, 1, -0.35], long, r });
  }
  return crystals(list, { ...LIT, seed: 3 });
}

/** The mane's rows, from the top of the back down (the chest's space): height, how far back, how wide it runs, how long
 *  its middle crystals are, and how far each leans back. */
const ROWS: { y: number; z: number; wide: number; step: number; long: number; back: number }[] = [
  { y: 0.4, z: -0.13, wide: 0.42, step: 0.078, long: 0.4, back: 0.3 }, { y: 0.37, z: -0.2, wide: 0.34, step: 0.085, long: 0.4, back: 0.62 },
  { y: 0.27, z: -0.24, wide: 0.27, step: 0.09, long: 0.33, back: 0.95 }, { y: 0.15, z: -0.26, wide: 0.18, step: 0.09, long: 0.26, back: 1.25 },
  { y: 0.03, z: -0.26, wide: 0.1, step: 0.085, long: 0.2, back: 1.5 }, { y: -0.07, z: -0.25, wide: 0.02, step: 0.08, long: 0.15, back: 1.7 },
];
export function mane(): Geometry {
  const random = mulberry(27);
  const jitter = (by: number): number => (random() - 0.5) * by;
  const list: Crystal[] = [];
  for (const { y, z, wide, step, long, back } of ROWS) {
    const each = Math.round(wide / step);
    for (let k = -each; k <= each; k++) {
      const x = k * step + jitter(0.03);
      const out = Math.abs(x) / 0.42;
      const size = (1 - 0.55 * out ** 1.2) * (0.72 + 0.5 * random());
      const at: Vec3Tuple = [x, y - 0.27 * out ** 2 + jitter(0.03), z + 0.09 * out ** 2];
      list.push({ at, way: [x * 2.1 + jitter(0.25), 1, -back + jitter(0.2)], long: long * size + 0.05, r: 0.026 + 0.05 * size, neck: 0.64 + jitter(0.12) });
      // (a lesser one at its foot)
      list.push({
        at: [at[0] + jitter(0.07), at[1] - 0.03, at[2] - 0.02], way: [x * 2.6 + jitter(0.6), 0.8, -back - 0.4 + jitter(0.4)],
        long: (long * size) * 0.45 + 0.05, r: 0.018 + 0.028 * size, neck: 0.6,
      });
    }
  }
  return crystals(list, { ...LIT, seed: 8 });
}

/** The geode's lining, its mouth's crystals pale and lit just under the stone lip, those down in it ever darker. */
export function geode(): Geometry {
  const all = lining([GEODE.half[0], GEODE.half[1], GEODE.half[2] - 0.03], 7, 0.031, 14);
  const deep = (crystal: Crystal): number => -crystal.at[2] / GEODE.half[2];
  const [mouth, wall, floor] = [[-1, 0.3], [0.3, 0.72], [0.72, 2]].map(([from, to]) => (
    all.filter((crystal) => deep(crystal) >= from && deep(crystal) < to)
  ));
  // (those of its mouth great and small, as they grew)
  const random = mulberry(5);
  const uneven = (crystal: Crystal): Crystal => {
    const grown = 0.65 + 0.85 * random() ** 1.6;
    return { ...crystal, long: crystal.long * grown, r: crystal.r * (0.4 + 0.75 * grown) };
  };
  return mergeGeometries([
    crystals(mouth.map(uneven), { root: [0.07, 0.012, 0.22], tip: [0.5, 0.22, 0.7], glow: [0.03, 0.3],
      seed: 6, sides: 5 }),
    crystals(wall, { root: [0.016, 0.003, 0.055], tip: [0.13, 0.03, 0.27], glow: [0.006, 0.09], seed: 7, sides: 4 }),
    crystals(floor, { root: [0.008, 0.001, 0.028], tip: [0.05, 0.01, 0.12], glow: [0.002, 0.03], seed: 9, sides: 4 }),
  ])!.translate(GEODE.at[0], GEODE.at[1], GEODE.at[2] - 0.034);
}

/** The crystal at its heart, afloat in the geode's hollow, behind its lip. */
export const heart = (): Geometry =>
  crystals([{ at: [0, -0.098, 0], way: [0, 1, 0], long: 0.196, r: 0.052, foot: 0.52, neck: 0.56 }], {
  root: [0.16, 0.03, 0.42], tip: [0.45, 0.2, 0.7], glow: [0.05, 0.12], seed: 2,
}).translate(GEODE.at[0], GEODE.at[1], GEODE.at[2] - 0.075);

/** A shard of the ring round it. */
export const shard = (seed: number): Geometry => crystals([{ at: [0, -0.085, 0], way: [0, 1, 0], long: 0.17, r: 0.04, foot: 0.46, neck: 0.52 }], {
  ...LIT, seed, glow: [0.12, 0.3],
});
