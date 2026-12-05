// The Dish of Loose Gems (data/decor.ts): a pewter dish with a fluted rim on three ball feet, heaped with loose cut stones of
// every colour (round brilliants, long emerald cuts, a pair of little pearls), a pair of silver tweezers and a jeweller's
// loupe laid beside it, all on a round walnut tray with a brass rim and a green velvet mat.
import { Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { fineMats, gemCut, line, part, ring, turned } from '../decorKit';
import type { Mats } from '../rooms';

const TRAY = 0.014;

export function model(g: Node, M: Mats): void {
  void M;
  const F = fineMats();
  part(g, turned([[0, 0], [0.135, 0], [0.138, 0.004], [0.132, 0.01], [0.13, TRAY], [0, TRAY]], 40), F.walnut);
  ring(g, 0.133, 0.0028, F.brass, [0, TRAY - 0.002]);
  part(g, shapes.cylinder(0.115, 0.115, 0.003, 40), F.velvetGreen, [0, TRAY + 0.001, 0]);
  // (the dish: a deep bowl of pewter with a flared, fluted rim, three ball feet, a gilt line under the lip)
  const dishAt = [-0.02, 0.0] as const;
  const dish = new Node();
  dish.position.set(dishAt[0], TRAY + 0.003, dishAt[1]);
  g.add(dish);
  part(dish, turned([[0, 0.012], [0.04, 0.012], [0.07, 0.022], [0.088, 0.038], [0.094, 0.05], [0.1, 0.056], [0.097, 0.058], [0.088, 0.054],
    [0.078, 0.044], [0.05, 0.026], [0, 0.022]], 36), F.pewter);
  for (let k = 0; k < 18; k++) {
    const a = k * Math.PI / 9;
    part(dish, shapes.sphere(0.0044, 6, 4).scale(1, 0.7, 1), F.pewter, [Math.sin(a) * 0.0985, 0.0575, Math.cos(a) * 0.0985]);
  }
  ring(dish, 0.092, 0.0016, F.gold, [0, 0.046]);
  for (let k = 0; k < 3; k++) {
    const a = k * Math.PI * 2 / 3 + 0.4;
    part(dish, shapes.sphere(0.011, 8, 6), F.pewter, [Math.sin(a) * 0.04, 0.011, Math.cos(a) * 0.04]);
  }
  // (the stones in a heap, tallest at the middle: brilliants of each colour, tipped every which way)
  const stones = [F.ruby, F.sapphire, F.emerald, F.amber, F.amethyst, F.garnet, F.moonstone];
  for (let k = 0; k < 26; k++) {
    const a = k * 2.399963;
    const r = Math.sqrt(k / 26) * 0.068;
    const rise = 0.032 + (1 - r / 0.068) * 0.022;
    const size = 0.0105 + (k % 4) * 0.0018;
    part(dish, gemCut(size), stones[k % stones.length], [Math.sin(a) * r, rise, Math.cos(a) * r],
      [0.5 + (k % 3) * 0.4, a, 0.3 * (k % 5) - 0.5]);
  }
  for (const [x, z] of [[0.025, 0.02], [-0.03, -0.035]] as const) part(dish, shapes.sphere(0.0075, 10, 8), F.pearl, [x, 0.052, z]);
  // (beside the dish on the mat: tweezers, a loupe on its rim, two stray stones)
  const tweezers = new Node();
  tweezers.position.set(0.075, TRAY + 0.0033, 0.07);
  tweezers.rotation.y = 0.9;
  g.add(tweezers);
  for (const s of [-1, 1]) line(tweezers, [0, 0.002, s * 0.004], [0.06, 0.002, s * 0.0008], 0.0016, F.silver, 5);
  part(tweezers, shapes.box(0.012, 0.002, 0.009), F.silver, [-0.003, 0.002, 0]);
  const loupe = new Node();
  loupe.position.set(0.06, TRAY + 0.0033, -0.07);
  g.add(loupe);
  part(loupe, turned([[0.014, 0], [0.018, 0.002], [0.019, 0.016], [0.016, 0.026], [0.013, 0.026], [0.013, 0.004]], 14), F.brass);
  part(loupe, shapes.cylinder(0.012, 0.012, 0.002, 14), F.glass, [0, 0.026, 0]);
  part(loupe, gemCut(0.009), F.emerald, [-0.045, 0.008, 0.01], [0.5, 0.4, 0.2]);
  part(loupe, gemCut(0.008), F.sapphire, [-0.07, 0.006, -0.02], [1.2, 0.2, 0.5]);
}
