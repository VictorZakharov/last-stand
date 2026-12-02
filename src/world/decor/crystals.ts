// The Amethyst Cluster (data/decor.ts): a cluster of amethyst crystals, each a six-sided shaft with a pointed head and a
// paler tip, grown thick from a rough grey matrix of stone studded with little druse points, set on a turned walnut plinth
// with a brass rim.
import { Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { fineMats, part, ring, turned } from '../decorKit';
import type { Mats } from '../rooms';

/** each crystal: its foot from the middle (x, z), its length, its width and its lean (rad about x, z) */
const CRYSTALS: readonly (readonly [number, number, number, number, number, number])[] = [
  [0, 0, 0.15, 0.019, 0, 0], [0.034, 0.014, 0.115, 0.016, 0.12, -0.3], [-0.034, 0.016, 0.1, 0.015, 0.12, 0.3],
  [0.014, -0.036, 0.098, 0.014, -0.34, -0.1], [-0.02, -0.034, 0.08, 0.013, -0.34, 0.15], [0.065, -0.012, 0.07, 0.012, -0.1, -0.6],
  [-0.066, -0.012, 0.064, 0.012, -0.1, 0.6], [0.04, 0.05, 0.05, 0.011, 0.5, -0.2], [-0.045, 0.05, 0.046, 0.01, 0.5, 0.2],
  [0.09, 0.02, 0.04, 0.009, 0.1, -0.9], [-0.092, 0.02, 0.036, 0.009, 0.1, 0.9],
];
/** the plinth's height and the matrix's */
const PLINTH = 0.03, STONE = 0.034;

export function model(g: Node, M: Mats): void {
  void M;
  const F = fineMats();
  // (a plinth turned in walnut with a brass rim)
  part(g, turned([[0, 0], [0.13, 0], [0.135, 0.006], [0.126, 0.012], [0.115, 0.022], [0.11, PLINTH], [0, PLINTH]], 36), F.walnut);
  ring(g, 0.128, 0.0025, F.brass, [0, 0.008]);
  // (the matrix: a lumpy mass of slate-grey stone of overlapping blobs, with pale druse crystals on its face)
  for (const [x, z, sx, sz, h] of [[0, 0, 0.1, 0.075, 1], [0.05, 0.02, 0.06, 0.05, 0.8], [-0.05, 0.02, 0.06, 0.05, 0.8],
    [0, -0.04, 0.07, 0.04, 0.75], [0.085, -0.01, 0.04, 0.035, 0.5], [-0.085, -0.01, 0.04, 0.035, 0.5]] as const) {
    part(g, shapes.sphere(1, 14, 10).scale(sx, STONE * h, sz), F.slate, [x, PLINTH + 0.004, z]);
  }
  for (let k = 0; k < 16; k++) {
    const a = k * 2.4;
    const r = 0.04 + (k % 5) * 0.012;
    part(g, shapes.cone(0.004, 0.014 + (k % 3) * 0.004, 6), F.amethyst,
      [Math.sin(a) * r, PLINTH + 0.026, Math.cos(a) * r * 0.75], [Math.cos(a) * 0.5, 0, -Math.sin(a) * 0.5]);
  }
  // (the crystals: each a shaft from the matrix with a pointed head, a pale tip on the tallest)
  const head = shapes.cone(1, 1, 6);
  for (const [x, z, long, wide, leanX, leanZ] of CRYSTALS) {
    const crystal = new Node();
    crystal.position.set(x, PLINTH + STONE * 0.6, z);
    crystal.rotation.set(leanX, 0, leanZ);
    g.add(crystal);
    part(crystal, shapes.cylinder(wide * 0.86, wide, long, 6), F.amethyst, [0, long / 2, 0]);
    part(crystal, head.clone().scale(wide * 0.86, wide * 1.7, wide * 0.86), F.amethyst, [0, long + wide * 0.85, 0]);
    part(crystal, shapes.cone(wide * 0.3, wide * 0.7, 6), F.moonstone, [0, long + wide * 1.5, 0]);
  }
}
