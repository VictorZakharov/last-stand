// The Moonstone Brooch (data/decor.ts): a silver brooch lying on a blue velvet pad on a little oak board, its rim a
// twisted rope of silver round a pale domed moonstone, four leaves of silver at its quarters.
import { Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { fineMats, part, slab } from '../decorKit';
import type { Mats } from '../rooms';

/** the board and the pad on it (m), and the brooch's radius and thickness */
const BOARD = { w: 0.13, h: 0.012 };
const PAD = { w: 0.11, h: 0.018 };
const BROOCH = { r: 0.034, h: 0.006 };

export function model(g: Node, M: Mats): void {
  const F = fineMats();
  slab(g, BOARD.w, BOARD.h, BOARD.w, [0, 0, 0], M.oak);
  slab(g, PAD.w, PAD.h, PAD.w, [0, BOARD.h, 0], F.velvetBlue);
  // (lying flat on the pad, pressed into it a millimetre)
  const on = BOARD.h + PAD.h - 0.001;
  part(g, shapes.cylinder(BROOCH.r, BROOCH.r, BROOCH.h, 28), F.silver, [0, on + BROOCH.h / 2, 0]);
  const rope = on + BROOCH.h;
  for (let k = 0; k < 2; k++) {
    part(g, shapes.torus(BROOCH.r - 0.003, 0.0024, 6, 40).rotateX(Math.PI / 2), F.silver,
      [0, rope, 0], [0, k * 0.08, 0]);
  }
  // (the moonstone, a low dome, and its bezel)
  part(g, shapes.cylinder(0.0175, 0.0175, 0.003, 24), F.silver, [0, rope + 0.0015, 0]);
  const dome = shapes.sphere(0.016, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.55, 1);
  part(g, dome, F.moonstone, [0, rope + 0.003, 0]);
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2;
    const leaf = shapes.sphere(0.006, 10, 6).scale(1.6, 0.4, 0.8);
    part(g, leaf, F.silver, [Math.cos(a) * 0.024, rope + 0.001, Math.sin(a) * 0.024], [0, -a, 0]);
  }
}
