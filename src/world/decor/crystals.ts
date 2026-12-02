// The Amethyst Cluster (data/decor.ts): seven amethyst crystals of different heights grown out of a rough pewter-grey
// stone, each a six-sided shaft with a pointed head, leaning out from the middle.
import { Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { fineMats, part } from '../decorKit';
import type { Mats } from '../rooms';

/** each crystal: how far from the middle (x, z), its length, its width and its lean (rad about x, z) */
const CRYSTALS: readonly (readonly [number, number, number, number, number, number])[] = [
  [0, 0, 0.13, 0.016, 0, 0], [0.03, 0.01, 0.1, 0.013, 0.1, -0.25], [-0.03, 0.012, 0.09, 0.013, 0.1, 0.25],
  [0.012, -0.03, 0.085, 0.012, -0.3, -0.08], [-0.015, -0.03, 0.07, 0.011, -0.3, 0.12],
  [0.05, -0.012, 0.06, 0.01, -0.1, -0.5], [-0.05, -0.01, 0.055, 0.01, -0.1, 0.5],
];
/** the stone's height (m): the crystals' feet are in it */
const STONE = 0.03;

export function model(g: Node, M: Mats): void {
  void M;
  const F = fineMats();
  part(g, shapes.sphere(1, 14, 10).scale(0.08, STONE, 0.06), F.pewter, [0, STONE, 0]);
  const head = shapes.cone(1, 1, 6);
  for (const [x, z, long, wide, leanX, leanZ] of CRYSTALS) {
    const crystal = new Node();
    crystal.position.set(x, STONE * 1.3, z);
    crystal.rotation.set(leanX, 0, leanZ);
    g.add(crystal);
    part(crystal, shapes.cylinder(wide * 0.85, wide, long, 6), F.amethyst, [0, long / 2, 0]);
    part(crystal, head.clone().scale(wide * 0.85, wide * 1.6, wide * 0.85), F.amethyst, [0, long + wide * 0.8, 0]);
  }
}
