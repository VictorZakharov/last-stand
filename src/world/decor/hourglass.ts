// The Brass Hourglass (data/decor.ts): an hourglass of two blown glass bulbs joined at a waist, the sand run mostly through
// and a thread still falling, held between two turned walnut end plates by three twisted brass columns, a brass collar at
// the waist, on a stepped round foot.
import { Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { fineMats, line, part, ring, turned } from '../decorKit';
import type { Mats } from '../rooms';

/** the bulbs' radius, the plates' spacing and where the waist is (m over the foot) */
const BULB = 0.058;
const FOOT = 0.03, GAP = 0.19;

export function model(g: Node, M: Mats): void {
  void M;
  const F = fineMats();
  const low = FOOT + 0.014, high = low + GAP;
  const waist = (low + high) / 2;
  // (the foot: a stepped round of walnut with a brass band, the lower plate on it)
  part(g, turned([[0, 0], [0.1, 0], [0.104, 0.005], [0.098, 0.012], [0.085, 0.02], [0.082, FOOT], [0, FOOT]], 36), F.walnut);
  ring(g, 0.099, 0.0026, F.brass, [0, 0.008]);
  part(g, turned([[0, FOOT], [0.085, FOOT], [0.085, low - 0.004], [0.08, low], [0, low]], 32), F.walnut);
  part(g, turned([[0, high], [0.08, high], [0.085, high + 0.004], [0.085, high + 0.014], [0, high + 0.014]], 32), F.walnut);
  ring(g, 0.083, 0.0024, F.brass, [0, low - 0.002]);
  ring(g, 0.083, 0.0024, F.brass, [0, high + 0.002]);
  part(g, turned([[0, high + 0.014], [0.03, high + 0.014], [0.026, high + 0.022], [0.012, high + 0.03], [0, high + 0.032]], 18), F.walnut);
  // (three twisted columns of brass between the plates, each wound with a thin gilt thread)
  for (let k = 0; k < 3; k++) {
    const a = k * Math.PI * 2 / 3 + 0.5;
    const x = Math.sin(a) * 0.066, z = Math.cos(a) * 0.066;
    line(g, [x, low, z], [x, high, z], 0.0048, F.brass, 8);
    for (let n = 0; n < 11; n++) {
      part(g, shapes.torus(0.0052, 0.0011, 4, 8).rotateX(Math.PI / 2), F.gold, [x, low + 0.012 + n * (GAP - 0.024) / 10, z], [0.25, 0, 0.25]);
    }
  }
  // (the glass: two bulbs on a narrow waist, their glass thin and bright, a brass collar at the waist)
  part(g, turned([[0, low + 0.004], [0.034, low + 0.004], [0.052, low + 0.02], [BULB, low + 0.05], [0.054, low + 0.08],
    [0.028, waist - 0.014], [0.009, waist - 0.003], [0.006, waist], [0.009, waist + 0.003], [0.028, waist + 0.014],
    [0.054, high - 0.08], [BULB, high - 0.05], [0.052, high - 0.02], [0.034, high - 0.004], [0, high - 0.004]], 32), F.glass);
  ring(g, 0.012, 0.0036, F.brass, [0, waist]);
  // (sand: a heap in the bottom bulb, a little left in the top one, a thread falling between)
  part(g, turned([[0, low + 0.005], [0.04, low + 0.005], [0.05, low + 0.02], [0.054, low + 0.034], [0.03, low + 0.05], [0.008, low + 0.066],
    [0, low + 0.068]], 28), F.sand);
  part(g, turned([[0, waist + 0.006], [0.012, waist + 0.014], [0.026, waist + 0.03], [0, waist + 0.03]], 18), F.sand, [0, 0.0, 0]);
  line(g, [0, waist + 0.006, 0], [0, low + 0.066, 0], 0.0011, F.sand, 4);
  void Node;
}
