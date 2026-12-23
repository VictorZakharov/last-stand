// The Rootmother's two maps, made as her wave loads her (`readyMap` in textures.ts): a living root's skin, and a twig
// clad in needles for her hair. Both lie under vertex colours that shade them, so their own contrast is low.
import { clamp } from '../util';
import { fract, latticeFbm, latticeNoise, smoothstep } from './patterns';
import type { makeVoronoi, PBRSample } from './pbr';

type Surface = (u: number, v: number, out: PBRSample) => void;

/** A root's skin, v along the root: wrinkles running along it, parting and meeting as they go, cracked across here and
 *  there into long plates (`plates`, six to a tile). All plates, a face in it was a lizard's. */
export function rootWoodSurface(plates: ReturnType<typeof makeVoronoi>): Surface {
  const sway = latticeFbm(3, 2, 165), run = latticeFbm(7, 3, 166, 2), shown = latticeFbm(12, 3, 168, 2);
  const fine = latticeNoise(52, 5, 167), worn = latticeFbm(4, 3, 169);
  return (u, v, out) => {
    const bend = sway(u, v) - 0.5;
    const across = fract(u + bend * 0.09 + 1);
    const wear = worn(u, v), fibre = fine(across, v), seen = shown(u, v);
    // (lines side by side, bent by a slow field till some meet, each coming and going on its way; finer ones between)
    const bends = run(across, v);
    const lines = (every: number, by: number): number => 1 - Math.abs(fract(across * every + bends * by) - 0.5) * 2;
    const wrinkle = Math.max(smoothstep(0.6, 1, lines(11, 3.2)) * smoothstep(0.3, 0.52, seen),
      0.5 * smoothstep(0.55, 1, lines(27, 5.8)) * smoothstep(0.6, 0.42, seen));
    const { f1, f2, id } = plates(u * 4 + bend * 0.5, v + (sway(fract(u + 0.37), v) - 0.5) * 0.2);
    const crack = (1 - smoothstep(0.0, 0.13, f2 - f1)) * 0.7 * smoothstep(0.35, 0.65, worn(fract(u + 0.5), v));
    const deep = Math.max(wrinkle, crack);
    out.h = (1 - deep) * 0.6 + fibre * 0.14 + wear * 0.14 + id * 0.06;
    const light = (0.84 + id * 0.08 + (fibre - 0.5) * 0.16 + (wear - 0.5) * 0.2) * (1 - 0.4 * deep);
    out.r = 0.62 * light;
    out.g = 0.6 * light * (1 - 0.06 * deep);
    out.b = 0.58 * light * (1 - 0.12 * deep);
    out.rough = clamp(0.78 + deep * 0.16 - wear * 0.1, 0, 1);
  };
}

/** the needles across a tile, and their rows down it */
const NEEDLES = { across: 7, rows: 12 };
/** A twig's needles, v down it from its root: in rows, each half a needle aside of the last and lying over the next
 *  one's roots, dark at their feet and between them, pale at their tips. */
export function needlesSurface(): Surface {
  const { across, rows } = NEEDLES;
  const own = latticeNoise(across, rows, 171), hair = latticeNoise(90, 20, 172);
  return (u, v, out) => {
    let high = 0, tip = 0;
    for (let back = 0; back < 3; back++) {
      const row = Math.floor(v * rows) - back;
      const along = (v * rows - row) / 2.6;
      if (along > 1) continue;
      const wrapped = ((row % rows) + rows) % rows;
      const half = 0.5 * (wrapped % 2);
      for (let k = -1; k <= 1; k++) {
        const column = Math.floor(u * across - half) + k;
        const shade = own((((column % across) + across) % across) / across, wrapped / rows);
        // (each grown sooner or later than its row and leaning its own way: in step, they were a snake's scales)
        const grown = along + 0.4 * (shade - 0.5);
        if (grown <= 0 || grown >= 1) continue;
        const off = Math.abs(u * across - half - column - 0.5 - (shade - 0.5) * 1.5 * grown);
        const wide = 0.44 * Math.min(1, grown * 5) * (1 - grown) ** 0.65;
        if (off > wide) continue;
        const rise = 0.25 + 0.6 * grown + 0.2 * shade - 0.35 * (off / wide) ** 2;
        if (rise > high) {
          high = rise;
          tip = grown * (0.6 + 0.8 * shade);
        }
      }
    }
    const light = 0.42 + 0.58 * smoothstep(0.1, 0.95, tip) * smoothstep(0.1, 0.5, high) + (hair(u, v) - 0.5) * 0.08;
    out.h = high;
    out.r = out.g = clamp(0.8 * light, 0, 1);
    out.b = clamp(0.72 * light, 0, 1);
    out.rough = 0.85;
  };
}
