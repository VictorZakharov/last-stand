// The Brass Hand Bell (data/decor.ts): a hand bell of polished brass, banded and moulded, its lip flared and thickened, its
// clapper's ball hanging just under it, a turned walnut handle in a brass ferrule, standing on a round walnut block with a
// brass inlay ring and a stepped foot.
import * as shapes from '../../engine/api/shapes/index.ts';
import { fineMats, line, part, ring, turned } from '../decorKit';
import type { Mats } from '../rooms';

/** the bell's profile (radius, height over the block's top), from its lip up to its crown; the block's height */
const LIP: readonly (readonly [number, number])[] = [
  [0.075, 0], [0.079, 0.004], [0.072, 0.012], [0.062, 0.03], [0.05, 0.058], [0.04, 0.082], [0.03, 0.098], [0.02, 0.108],
  [0.014, 0.116], [0.01, 0.122], [0, 0.124],
];
const BLOCK = 0.03;

export function model(g: import('../../engine/api/index.ts').Node, M: Mats): void {
  void M;
  const F = fineMats();
  // (the block: a turned walnut disc stepped at its foot, brass inlay ring, a shallow ring where the lip rests)
  part(g, turned([[0, 0], [0.098, 0], [0.1, 0.006], [0.094, 0.012], [0.092, BLOCK - 0.004], [0.088, BLOCK], [0, BLOCK]], 36), F.walnut);
  ring(g, 0.082, 0.0028, F.brass, [0, BLOCK, 0]);
  // (the bell: lifted a hair on its brass rim, banded at the shoulder and the waist, a moulded ring at the crown)
  const lift = BLOCK + 0.002;
  const body = turned(LIP, 40);
  part(g, body, F.brass, [0, lift, 0]);
  for (const [r, h] of [[0.0775, 0.012], [0.066, 0.035], [0.054, 0.056], [0.034, 0.092]] as const) ring(g, r, 0.0024, F.gold, [0, lift + h, 0]);
  ring(g, 0.017, 0.0034, F.brass, [0, lift + 0.113, 0]);
  // (the clapper: a rod and a ball, hanging a little under the lip)
  line(g, [0, lift + 0.12, 0], [0, lift + 0.004, 0], 0.0016, F.steel, 5);
  part(g, shapes.sphere(0.0105, 12, 8), F.steel, [0, lift + 0.006, 0]);
  // (the handle: a brass ferrule, a turned walnut grip with three swells and a cap)
  part(g, turned([[0.014, 0.121], [0.016, 0.125], [0.016, 0.139], [0.012, 0.143], [0, 0.143]], 14), F.brass, [0, lift, 0]);
  part(g, turned([[0.0105, 0.143], [0.016, 0.152], [0.0125, 0.165], [0.0175, 0.178], [0.0125, 0.192], [0.0165, 0.2], [0.012, 0.212],
    [0.007, 0.218], [0, 0.22]], 18), F.walnut, [0, lift, 0]);
  ring(g, 0.0125, 0.0018, F.brass, [0, lift + 0.165, 0]);
  ring(g, 0.0125, 0.0018, F.brass, [0, lift + 0.192, 0]);
}
