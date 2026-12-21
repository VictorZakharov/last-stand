// A tile of shale for the Trials. The beds break into inclined plates. Exposed edges pick up
// pale calcite, deep cuts stay dark and seepage leaves smoother streaks down the face.
import { clamp } from '../util';
import { latticeCells, latticeFbm, latticeNoise, smoothstep, type Cells } from './patterns';
import type { PBRSample } from './pbr';

/** One sampler per worker job. All fields wrap, including those bending the beds and fractures. */
export function shaleSurface(): (u: number, v: number, out: PBRSample) => void {
  const fold = latticeFbm(3, 3, 481), fault = latticeFbm(6, 6, 487);
  const beds = latticeFbm(4, 18, 493, 3), flakes = latticeFbm(16, 68, 501, 3);
  const chips = latticeFbm(36, 30, 510, 3), grit = latticeNoise(256, 256, 518);
  const seep = latticeFbm(20, 3, 520, 3), oxide = latticeFbm(5, 7, 527, 3);
  const plates = latticeCells(4, 7, 0.95, 535);
  const cell: Cells = { f1: 0, f2: 0, id: 0, cx: 0, cy: 0 };
  return (u, v, out) => {
    const dip = fold(u, v) - 0.5, shear = fault(u, v) - 0.5;
    const gritAt = grit(u, v) - 0.5, chip = chips(u, v) - 0.5;
    const x = u + 0.14 * shear + 0.025 * chip;
    const y = v + 0.14 * dip + 0.034 * shear + 0.012 * chip;
    const bed = beds(x, y) - 0.5, flake = flakes(u, y) - 0.5;

    // Interrupt the cracks so they never outline a complete course of blocks. A thin dark line
    // sits inside a wider bevel. Both the normal and the colour come from the same fracture.
    plates(x, y, cell);
    const edge = cell.f2 - cell.f1;
    const split = smoothstep(-0.11, 0.175, bed + 0.73 * shear + 0.46 * flake);
    const bevel = (1 - smoothstep(0, 0.145, edge)) * split;
    const crack = (1 - smoothstep(0.007, 0.042, edge)) * split;
    const shelf = smoothstep(-0.04, 0.05, bed + 0.24 * flake);
    const iron = smoothstep(0.52, 0.78, oxide(u, v) + 0.13 * flake);
    const wet = smoothstep(0.5, 0.79, seep(u + shear * 0.035, v) - 0.22 * bed + 0.1 * chip);
    const vein = (1 - smoothstep(0.004, 0.024, Math.abs(dip + 0.48 * shear + 0.052 * flake)))
      * smoothstep(-0.1, 0.12, chip + bed + 0.2 * flake);
    const ledge = (cell.id - 0.5) * smoothstep(0, 0.19, edge);
    out.h = 0.46 * bed + 0.21 * shelf + 0.24 * ledge + 0.25 * flake + 0.24 * chip + 0.092 * gritAt
      - 0.34 * bevel - 0.22 * crack + 0.06 * vein;
    const stone = 0.705 + 0.21 * bed + 0.09 * shelf + 0.12 * ledge + 0.17 * flake + 0.18 * chip
      + 0.14 * gritAt - 0.17 * bevel - 0.26 * crack - 0.13 * wet + 0.21 * vein;
    out.r = stone + 0.085 * iron - 0.065 * wet;
    out.g = stone - 0.038 * iron + 0.015 * vein;
    out.b = stone + 0.025 - 0.14 * iron;
    out.rough = clamp(0.84 + 0.12 * chip + 0.11 * crack - 0.35 * wet - 0.21 * vein, 0.32, 1);
  };
}
