// The Brass Compass (data/decor.ts): a mariner's compass in a round brass case, its lid hinged back upright behind it,
// a card under the glass with its four points and a needle, red at its north end, a gold ring round it.
import { Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { fineMats, part, slab } from '../decorKit';
import type { Mats } from '../rooms';

/** the case's radius and the base's height, the lid's thickness (m) */
const CASE = { r: 0.055, base: 0.03, lid: 0.008 };

export function model(g: Node, M: Mats): void {
  void M;
  const F = fineMats();
  const disc = (r: number, h: number): ReturnType<typeof shapes.cylinder> => shapes.cylinder(r, r, h, 32);
  part(g, disc(CASE.r, CASE.base), F.brass, [0, CASE.base / 2, 0]);
  // (the lid stood up behind the case on its hinge, its inner face to the room)
  part(g, disc(CASE.r, CASE.lid).rotateX(Math.PI / 2), F.brass,
    [0, CASE.base + CASE.r, -CASE.r - CASE.lid / 2 + 0.002]);
  part(g, shapes.cylinder(0.006, 0.006, CASE.r * 0.6, 8).rotateZ(Math.PI / 2), F.brass, [0, CASE.base + 0.002, -CASE.r]);
  // (the card, its ring, and the points)
  part(g, disc(CASE.r - 0.008, 0.004), F.wax, [0, CASE.base + 0.001, 0]);
  part(g, shapes.torus(CASE.r - 0.008, 0.0028, 6, 32).rotateX(Math.PI / 2), F.gold, [0, CASE.base + 0.003, 0]);
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2;
    part(g, shapes.box(0.003, 0.002, 0.014), F.leather, [Math.sin(a) * 0.034, CASE.base + 0.004, Math.cos(a) * 0.034],
      [0, a, 0]);
  }
  // (the needle: its north end red, its south end steel, on a pin)
  part(g, shapes.cone(0.0045, 0.036, 4).rotateX(-Math.PI / 2), F.ruby, [0, CASE.base + 0.007, -0.018], [0, 0.5, 0]);
  part(g, shapes.cone(0.0045, 0.036, 4).rotateX(Math.PI / 2), F.steel, [0, CASE.base + 0.007, 0.018], [0, 0.5, 0]);
  slab(g, 0.003, 0.004, 0.003, [0, CASE.base + 0.003, 0], F.gold);
  part(g, disc(CASE.r - 0.006, 0.003), F.glass, [0, CASE.base + 0.011, 0]);
}
