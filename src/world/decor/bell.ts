// The Brass Hand Bell (data/decor.ts): a bell of polished brass, flared to its lip with a band round it, a turned
// wooden handle on its crown, standing on a round oak block.
import { Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { fineMats, part, turned } from '../decorKit';
import type { Mats } from '../rooms';

/** the block's height, the bell's height over it, the lip's radius (m) */
const BLOCK = 0.02;
const HIGH = 0.13;
const LIP = 0.056;

export function model(g: Node, M: Mats): void {
  const F = fineMats();
  part(g, turned([[0, 0], [0.06, 0], [0.062, 0.004], [0.062, BLOCK - 0.004], [0.058, BLOCK], [0, BLOCK]], 28), M.oak);
  part(g, turned([[LIP, BLOCK], [LIP - 0.002, BLOCK + 0.012], [0.04, BLOCK + 0.04], [0.028, BLOCK + 0.085],
    [0.02, BLOCK + 0.11], [0.012, BLOCK + HIGH], [0, BLOCK + HIGH + 0.002]], 28), F.brass);
  part(g, shapes.torus(LIP - 0.001, 0.003, 6, 28).rotateX(Math.PI / 2), F.brass, [0, BLOCK + 0.006, 0]);
  // (the handle: a turned wooden grip up from the crown, a brass cap)
  part(g, turned([[0, 0], [0.011, 0], [0.013, 0.012], [0.016, 0.04], [0.012, 0.062], [0.016, 0.068], [0.01, 0.075],
    [0, 0.077]], 16), F.walnut, [0, BLOCK + HIGH - 0.004, 0]);
  part(g, shapes.cylinder(0.012, 0.012, 0.004, 14), F.brass, [0, BLOCK + HIGH - 0.002, 0]);
}
