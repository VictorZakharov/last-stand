// The Jewelled Goblet (data/decor.ts): a goblet turned in gold, a broad foot, a stem with a knop, a deep bowl to a
// lipped rim, a gold band round the bowl's foot and rubies and sapphires set round its belly.
import { Node, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { fineMats, part, setStone, turned } from '../decorKit';
import type { Mats } from '../rooms';

/** where the stones sit on the bowl (its radius there and the height) and how many */
const BELT = { r: 0.0478, y: 0.128, stones: 6 };

export function model(g: Node, M: Mats): void {
  void M;
  const F = fineMats();
  // (its outside from the foot up to the rim, and its inside back down to the bowl's floor)
  part(g, turned([[0, 0], [0.045, 0], [0.046, 0.004], [0.03, 0.012], [0.012, 0.022], [0.009, 0.05], [0.017, 0.058],
    [0.017, 0.064], [0.009, 0.072], [0.011, 0.086], [0.034, 0.1], [0.048, 0.13], [0.053, 0.172], [0.055, 0.176],
    [0.05, 0.176], [0.046, 0.132], [0.03, 0.104], [0, 0.098]], 32), F.gold);
  part(g, shapes.torus(0.03, 0.0022, 6, 32).rotateX(Math.PI / 2), F.gold, [0, 0.1, 0]);
  for (let k = 0; k < BELT.stones; k++) {
    const a = (k / BELT.stones) * Math.PI * 2;
    const out = new Vec3(Math.sin(a), -0.32, Math.cos(a)).normalize();
    const at = new Vec3(Math.sin(a) * BELT.r, BELT.y, Math.cos(a) * BELT.r);
    setStone(g, 0.0065, at, out, k % 2 ? F.sapphire : F.ruby, F.gold);
  }
}
