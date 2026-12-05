// The Tiered Stand of Cut Gems (data/decor.ts; one of the goods on Odo's display table, from play: "its items should be
// buyable curios too"): a brass stand of three dishes on one turned rod, each smaller than the one under it and lined in
// green velvet, cut stones set round each in a ring, a large emerald in a cup at the rod's top.
// (it was six stones in the hollows of a walnut box, its lid open behind, and beside the brooch on its easel the two read
// as one shape, "both like a laptop", from Victor's review of #1076: three tiers stand tall where no other curio does)
import { Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { fineMats, gemCut, part, turned } from '../decorKit';
import type { Mats } from '../rooms';

/** each tier: its height (its dish's foot, m), its radius, how many stones and how big */
const TIERS: readonly { y: number; r: number; stones: number; gem: number }[] = [
  { y: 0.032, r: 0.094, stones: 7, gem: 0.0115 },
  { y: 0.112, r: 0.068, stones: 5, gem: 0.0105 },
  { y: 0.186, r: 0.044, stones: 4, gem: 0.009 },
];
/** a dish's floor over its foot, and the velvet's thickness (m) */
const FLOOR = 0.008;
const VELVET = 0.003;
/** the rod's radius and its top (m) */
const ROD = { r: 0.0048, top: 0.236 };

export function model(g: Node, M: Mats): void {
  void M;
  const F = fineMats();
  // (the foot: a round brass base, moulded and domed up into the rod)
  part(g, turned([[0, 0], [0.07, 0], [0.072, 0.005], [0.064, 0.01], [0.03, 0.016], [0.012, 0.026], [0.008, 0.034],
    [0, 0.034]], 32), F.brass);
  part(g, shapes.cylinder(ROD.r, ROD.r, ROD.top - 0.03, 12), F.brass, [0, 0.03 + (ROD.top - 0.03) / 2, 0]);
  const stones = [F.ruby, F.sapphire, F.emerald, F.amber, F.amethyst, F.garnet, F.moonstone];
  TIERS.forEach((tier, t) => {
    const { y, r } = tier;
    // (the dish: shallow, its rim rolled, a knop under it on the rod)
    part(g, turned([[0, 0], [r * 0.3, 0], [r, 0.004], [r + 0.004, 0.012], [r + 0.001, 0.0135], [r - 0.004, FLOOR],
      [0, FLOOR]], 40), F.brass, [0, y, 0]);
    part(g, shapes.sphere(0.009, 12, 8).scale(1, 0.6, 1), F.brass, [0, y - 0.003, 0]);
    const bed = y + FLOOR + 0.0005;
    part(g, shapes.cylinder(r - 0.007, r - 0.007, VELVET, 36), F.velvetGreen, [0, bed + VELVET / 2, 0]);
    // (the stones round it, each sitting down a little in the velvet, its table up)
    for (let k = 0; k < tier.stones; k++) {
      const a = (k / tier.stones) * Math.PI * 2 + t * 0.4;
      const gem = tier.gem * (k % 2 ? 0.9 : 1);
      const at = r * 0.66;
      part(g, gemCut(gem), stones[(k + t * 2) % stones.length],
        [Math.sin(a) * at, bed + VELVET + gem * 0.86 * 0.5, Math.cos(a) * at], [-0.2, a, 0]);
    }
  });
  // (the finial: a little brass cup at the rod's top, a large emerald sitting in it)
  part(g, turned([[0, 0], [0.004, 0], [0.012, 0.008], [0.013, 0.012], [0.009, 0.011], [0, 0.006]], 20), F.brass,
    [0, ROD.top - 0.002, 0]);
  part(g, gemCut(0.016), F.emerald, [0, ROD.top + 0.004 + 0.016 * 0.86, 0]);
}
