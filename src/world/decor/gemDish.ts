// The Dish of Loose Gems (data/decor.ts): a turned pewter dish, its floor flat and its wall sloping to a rolled rim,
// and cut stones of five colours lying on their sides on its floor, none on another.
import { Node } from '../../engine/api/index.ts';
import { fineMats, gemCut, part, turned } from '../decorKit';
import { mulberry } from '../../util';
import type { Mats } from '../rooms';

/** the dish's inner floor's height and its flat's radius (m), and a stone's radius */
const FLOOR = { y: 0.01, flat: 0.072 };
const STONE = 0.012;

export function model(g: Node, M: Mats): void {
  void M;
  const F = fineMats();
  // (its outside from the foot up to the rim, then its inside back down to the floor and in to the middle)
  const dish = turned([[0, 0], [0.07, 0], [0.074, 0.003], [0.1, 0.026], [0.106, 0.03], [0.102, 0.033], [0.096, 0.03],
    [FLOOR.flat, FLOOR.y], [0, FLOOR.y]], 32);
  part(g, dish, F.pewter);
  const stones = [F.ruby, F.sapphire, F.emerald, F.amethyst, F.amber, F.ruby, F.emerald, F.sapphire, F.amethyst];
  const rng = mulberry(41);
  // (laid in a loose ring round the middle and one in it, each on its side: its girdle's radius over the floor)
  stones.forEach((stone, i) => {
    const ring = i === 0 ? 0 : i < 4 ? 0.028 : 0.052;
    const a = i * 2.4 + rng() * 0.4;
    const at: [number, number, number] = [Math.cos(a) * ring, FLOOR.y + STONE * 0.84, Math.sin(a) * ring];
    part(g, gemCut(STONE), stone, at, [Math.PI / 2 - 0.25, rng() * Math.PI * 2, 0]);
  });
}
