// Thornwood's floor. A six metre tile contains ten stones across and two repeats of the leaf litter.
import { hash3, latticeCells, latticeFbm, mix, smoothstep, type Cells } from './patterns.ts';
import type { PBRSample } from './pbr';

export function fieldstones(): (u: number, v: number, soil: PBRSample) => void {
  const stones = latticeCells(10, 10, 0.78, 491);
  const beds = latticeFbm(7, 7, 912, 3), flecks = latticeFbm(58, 58, 134, 3);
  const cell: Cells = { f1: 0, f2: 0, cx: 0, cy: 0, id: 0 };
  return (u, v, soil) => {
    const damp = beds(u, v), grain = flecks(u, v);
    const { f1, f2, id, cx, cy } = stones(u + (damp - 0.5) * 0.033, v + (grain - 0.5) * 0.011, cell);
    // Round off the corners of each cell and let leaf litter break through the lowest stones.
    const edge = Math.min((f2 - f1) * 0.56, 0.54 + 0.13 * id - f1);
    const rock = smoothstep(0.012, 0.066, edge) * smoothstep(0.15, 0.29, damp + id * 0.16);
    const crown = Math.sqrt(smoothstep(0.005, 0.26, edge));
    const moss = smoothstep(0.39, 0.68, damp + grain * 0.39 - edge * 1.25);
    const lichen = smoothstep(0.69, 0.8, grain + 0.22 * (damp - 0.5));
    const rust = hash3(cx, cy, 404);
    const mineral = (soil.h - 0.5) * 0.08 + (grain - 0.5) * 0.13;
    const granite = (0.14 + id * 0.105 + mineral) * (0.69 + crown * 0.31);
    const seams = 0.48 + grain * 0.43;
    const green = moss * (1 - 0.9 * rock);
    const face = granite + lichen * 0.054;
    soil.r = mix(soil.r * seams, face * (0.94 + rust * 0.23), rock) + green * 0.022;
    soil.g = mix(soil.g * seams, face, rock) + green * 0.085;
    soil.b = mix(soil.b * seams, granite * (1.03 - rust * 0.23), rock) + green * 0.012;
    soil.h = mix(0.12 * soil.h + 0.14 * moss, 0.20 + crown * (0.61 + id * 0.16) + mineral * 0.29, rock);
    soil.rough = mix(0.96, 0.85 - 0.19 * crown + mineral, rock);
  };
}
