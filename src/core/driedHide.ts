// The dried hide and old bone of the dead (the `driedHide` recipe, core/pbr.ts; the Hollow Husk's body): a net of fine
// creases as leathered skin has, a little drawn out along the limb (along v), hairline cracks and pores. Its
// contrast is kept low and its lines short, so bone reads as bone under it: long fibres along v read as wood grain.
// A neutral colour, for a body's own tones to be laid over, darker and redder down in the creases.
import { clamp, makeFbm, smooth } from '../util';
import type { PBRSample } from './pbr';

/** The hide's sampler: its height, colour and roughness at a point of the tile. */
export function driedHideSurface(): (u: number, v: number, out: PBRSample) => void {
  const wander = makeFbm(211, 4, 3);
  const wrinkle = makeFbm(223, 9, 3);
  const fine = makeFbm(227, 21, 2);
  const crack = makeFbm(229, 5, 4);
  const stain = makeFbm(233, 4, 4);
  const grain = makeFbm(239, 64, 2);
  // (a crease is where a noise crosses its middle: a thin line that wanders and closes on itself)
  const line = (value: number, sharp: number): number => clamp(1 - Math.abs(value - 0.5) * sharp, 0, 1);
  return (u, v, out) => {
    const aside = (wander(u, v) - 0.5) * 0.05;
    const [x, y] = [u + aside, v + aside];
    const deep = line(wrinkle(x * 2, y), 11);
    const small = line(fine(x * 2, y), 8);
    const worn = smooth(clamp((stain(u, v) - 0.3) / 0.45, 0, 1));
    // (the cracks only where it's worn, so none runs far)
    const split = line(crack(x, y), 60) * smooth(clamp((stain(v, u) - 0.48) / 0.12, 0, 1));
    const speck = grain(u, v);
    out.h = 0.5 - deep * 0.2 - small * 0.1 - split * 0.4 + speck * 0.07 + worn * 0.06;
    const light = clamp(0.8 + worn * 0.14 + (speck - 0.5) * 0.1 - deep * 0.13 - small * 0.07 - split * 0.3, 0.08, 1);
    const sunk = clamp(1 - light, 0, 1);
    out.r = light;
    out.g = light * (1 - sunk * 0.18);
    out.b = light * (1 - sunk * 0.3);
    out.rough = clamp(0.74 + deep * 0.12 + small * 0.06 + split * 0.2 - worn * 0.1, 0, 1);
  };
}
