// The Hollow Husk's linen: strips wound round a shin, crossing as they go, an end hanging loose.
import { mergeGeometries, Vec3, type Geometry } from '../../../../engine/api/index.ts';
import type { Tone } from '../../form/bodyForm';
import { strapped } from '../../form/laid';
import type { Field } from '../../surfaceNets';
import { LINEN, LINEN_EDGE } from './tones';

const worn = (seed: number) => (u: number, v: number): Tone => {
  const light = 0.84 + 0.22 * Math.sin(u * 23 + seed * 1.7) * Math.sin(u * 9 + seed);
  return (v < 0.05 || v > 0.95 ? LINEN_EDGE : LINEN).map((share) => share * light) as Tone;
};
const WHOLE: [number, number][] = [[0, 1]];

/** A limb's strips: `turns` of them round the line from `top` to `foot`, each crossing the last. */
export function bound(field: Field, top: Vec3, foot: Vec3, turns: number, wide: number, reach: number): Geometry {
  return mergeGeometries(Array.from({ length: turns }, (_, i) => {
    const middle = top.clone().lerp(foot, i / (turns - 1));
    const lean = (i % 2 ? 0.26 : -0.22) * (i === 0 || i === turns - 1 ? 0.25 : 1);
    return strapped(field, {
      middle: middle.toArray(), ahead: [0, lean * 0.8, 1], up: [1, lean, 0], wide, off: 0.0035 + (i % 3) * 0.0014, reach, cols: 12,
    }, worn(i), () => WHOLE);
  }))!;
}
