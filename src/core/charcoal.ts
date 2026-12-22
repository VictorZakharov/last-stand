// A tile of timber burnt to charcoal (the Stag of Ash), a metre and a half or so: it checks into blocks nearly square,
// each a flat face with the wood's grain still in it, some split again by a finer crack, some sunk a little under the
// next. Its `molten` is 1 along the cracks between the blocks (engine/looks/lavaCrust.ts lights them).
import { clamp } from '../util';
import { latticeCells, latticeFbm, latticeNoise, smoothstep, type Cells } from './patterns';
import type { PBRSample } from './pbr';

/** the blocks along a tile's side: a seam's width on the screen is worked out by it (`PLATES_A_TILE`) */
const BLOCKS = 5;

/** One sampler per worker job; everything in it wraps. */
export function charcoalSurface(): (u: number, v: number, out: PBRSample) => void {
  const bendU = latticeFbm(4, 4, 611), bendV = latticeFbm(4, 4, 612), rag = latticeFbm(24, 24, 613, 3);
  const blocks = latticeCells(BLOCKS, BLOCKS, 0.86, 614), checks = latticeCells(13, 17, 0.7, 616);
  const checked = latticeFbm(4, 4, 618), grain = latticeFbm(72, 8, 619, 3), fine = latticeNoise(190, 22, 620);
  const block: Cells = { f1: 0, f2: 0, id: 0, cx: 0, cy: 0 };
  const check: Cells = { ...block };
  return (u, v, out) => {
    const ragged = rag(u, v) - 0.5;
    const across = u + 0.05 * (bendU(u, v) - 0.5) + 0.016 * ragged;
    const down = v + 0.05 * (bendV(u, v) - 0.5) - 0.016 * ragged;
    blocks(across, down, block);
    checks(across, down, check);
    const off = block.f2 - block.f1;
    const seam = Math.max(0, 1 - off / 0.5);
    const crack = 1 - smoothstep(0.02, 0.14, off);
    const split = (1 - smoothstep(0.02, 0.16, check.f2 - check.f1)) * smoothstep(0.4, 0.58, checked(u, v));
    // (a block's own height, its face level but for the grain, its edges broken off short)
    const face = smoothstep(0, 0.22, off) ** 0.7;
    const grown = 0.65 * (grain(across, v) - 0.5) + 0.35 * (fine(across, v) - 0.5);
    out.molten = clamp(seam, 0, 1);
    out.h = 0.8 * face + 0.34 * (block.id - 0.5) * face + 0.72 * grown - 0.32 * split - 0.3 * crack;
    const light = 0.66 + 0.24 * (block.id - 0.5) + 1.25 * grown - 0.24 * split - 0.45 * crack;
    out.r = out.g = out.b = clamp(light, 0, 1);
    out.rough = clamp(0.74 + 0.3 * grown + 0.12 * split, 0, 1);
  };
}
