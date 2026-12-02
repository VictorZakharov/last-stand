// The Sapphire Ring (data/decor.ts): a silver ring set with a sapphire in four claws, standing in a split blue velvet
// cushion on a round silver dish.
import { Node, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { fineMats, part, setStone, turned } from '../decorKit';
import type { Mats } from '../rooms';

/** the dish's radius and rim height, the cushion's height over it, the band's radius and wire, how far it's sunk (m) */
const DISH = { r: 0.07, rim: 0.012 };
const CUSHION = 0.03;
const BAND = { r: 0.0125, wire: 0.0026, sunk: 0.006 };

export function model(g: Node, M: Mats): void {
  void M;
  const F = fineMats();
  part(g, turned([[0, 0], [0.04, 0], [0.042, 0.004], [DISH.r, 0.008], [DISH.r + 0.004, DISH.rim], [DISH.r - 0.004, DISH.rim],
    [0.04, 0.006], [0, 0.006]], 30), F.silver);
  part(g, shapes.sphere(1, 18, 12).scale(0.05, CUSHION, 0.034), F.velvetBlue, [0, 0.005 + CUSHION * 0.5, 0]);
  const y = 0.005 + CUSHION + BAND.r - BAND.sunk;
  part(g, shapes.torus(BAND.r, BAND.wire, 8, 28), F.silver, [0, y, 0]);
  const top = new Vec3(0, y + BAND.r + BAND.wire * 0.6, 0);
  setStone(g, 0.0065, top, new Vec3(0, 1, 0), F.sapphire, F.silver);
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
    part(g, shapes.cylinder(0.0008, 0.0011, 0.008, 4), F.silver,
      [Math.cos(a) * 0.0065, top.y + 0.002, Math.sin(a) * 0.0065], [Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35]);
  }
}
