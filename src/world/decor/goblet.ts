// The Jewelled Goblet (data/decor.ts): a gold goblet on a stepped foot ringed in beads, its stem turned in knops, its deep
// bowl chased with a rope and set round with eight rubies and sapphires between pearls, a gold rim, on a round velvet
// coaster in a walnut dish.
import { Node, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { fineMats, part, ring, setStone, turned } from '../decorKit';
import type { Mats } from '../rooms';

/** the goblet's profile (radius, height over the coaster): a foot, a stem with knops, a deep tulip bowl */
const CUP: readonly (readonly [number, number])[] = [
  [0, 0], [0.058, 0], [0.062, 0.006], [0.056, 0.012], [0.038, 0.02], [0.022, 0.03], [0.012, 0.04], [0.02, 0.048], [0.012, 0.056],
  [0.009, 0.075], [0.016, 0.085], [0.024, 0.094], [0.014, 0.101], [0.022, 0.108], [0.052, 0.13], [0.064, 0.17], [0.066, 0.205],
  [0.062, 0.235], [0.058, 0.252], [0.062, 0.256], [0.058, 0.26],
];

export function model(g: Node, M: Mats): void {
  void M;
  const F = fineMats();
  part(g, turned([[0, 0], [0.095, 0], [0.098, 0.004], [0.094, 0.01], [0.09, 0.014], [0, 0.014]], 36), F.walnut);
  part(g, turned([[0, 0.014], [0.082, 0.014], [0.082, 0.018], [0, 0.018]], 32), F.velvetRed);
  const cup = new Node();
  cup.position.y = 0.018;
  g.add(cup);
  part(cup, turned(CUP, 40), F.gold);
  // (the bowl's inside: a darker disc of wine at the rim)
  part(cup, shapes.cylinder(0.054, 0.054, 0.002, 28), F.garnet, [0, 0.238, 0]);
  // (beads round the foot, ropes at the bowl's belly and under its rim, a gilt band at the lip)
  for (let k = 0; k < 20; k++) {
    const a = k * Math.PI / 10;
    part(cup, shapes.sphere(0.0038, 6, 4), F.gold, [Math.sin(a) * 0.058, 0.01, Math.cos(a) * 0.058]);
  }
  ring(cup, 0.0662, 0.0024, F.gold, [0, 0.19]);
  ring(cup, 0.0655, 0.0024, F.gold, [0, 0.222]);
  ring(cup, 0.059, 0.003, F.silver, [0, 0.256]);
  // (eight stones round the bowl, rubies and sapphires in gold collets with a pearl between each)
  for (let k = 0; k < 8; k++) {
    const a = k * Math.PI / 4;
    const out = new Vec3(Math.sin(a), 0, Math.cos(a));
    const stone = k % 2 ? F.sapphire : F.ruby;
    setStone(cup, 0.0085, out.clone().multiplyScalar(0.0655).setY(0.206), out, stone, F.gold);
    const b = a + Math.PI / 8;
    part(cup, shapes.sphere(0.0048, 8, 6), F.pearl, [Math.sin(b) * 0.0665, 0.206, Math.cos(b) * 0.0665]);
  }
  // (a leaf scroll in gilt at the stem's knop and three stones in the foot)
  for (let k = 0; k < 3; k++) {
    const a = k * Math.PI * 2 / 3;
    const out = new Vec3(Math.sin(a), 0.4, Math.cos(a)).normalize();
    setStone(cup, 0.0055, new Vec3(Math.sin(a) * 0.05, 0.016, Math.cos(a) * 0.05), out, F.emerald, F.gold);
  }
}
