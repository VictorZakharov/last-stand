// The Bronze Owl (data/decor.ts): a bronze owl perched on a stone plinth, its plump body feathered in rows of overlapping
// scales, its folded wings laid back with long primaries crossing over the tail, a round head with a facial disc, ear
// tufts, big amber eyes with black pupils, a hooked beak, and talons gripping the plinth's edge, on a stepped slate base
// with a marble cap.
import { Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { fineMats, part, ring, slab, turned } from '../decorKit';
import type { Mats } from '../rooms';

export function model(g: Node, M: Mats): void {
  void M;
  const F = fineMats();
  // (the plinth: a stepped slate block with a marble cap and a brass plate on its front)
  slab(g, 0.24, 0.016, 0.2, [0, 0, 0], F.slate);
  slab(g, 0.2, 0.05, 0.16, [0, 0.016, 0], F.slate);
  slab(g, 0.21, 0.012, 0.17, [0, 0.066, 0], F.marble);
  slab(g, 0.08, 0.016, 0.003, [0, 0.03, 0.0815], F.brass);
  const base = 0.078;
  // (the body: an egg of bronze, tilted a little forward, its breast scaled in rows of feathers)
  const owl = new Node();
  owl.position.set(0, base, -0.004);
  g.add(owl);
  part(owl, shapes.sphere(1, 28, 20).scale(0.066, 0.092, 0.058), F.bronze, [0, 0.105, 0]);
  for (let row = 0; row < 7; row++) {
    const y = 0.05 + row * 0.0135;
    const half = 0.058 - Math.abs(row - 3) * 0.006 - (row === 6 ? 0.01 : 0);
    const n = 9 - (row === 6 ? 2 : 0);
    for (let k = 0; k < n; k++) {
      const x = (k - (n - 1) / 2) * (half * 2 / Math.max(1, n - 1)) * (1 + (row % 2) * 0.0);
      const front = Math.sqrt(Math.max(0, 1 - (x / 0.066) ** 2)) * 0.058 - 0.004 + (row % 2) * 0.0015;
      part(owl, shapes.sphere(1, 8, 6).scale(0.0075, 0.0095, 0.0035), F.bronze, [x + (row % 2 ? 0.005 : 0), y, front * (1 - Math.abs(row - 3) * 0.045)], [0.3 - row * 0.05, 0, 0]);
    }
  }
  // (the folded wings: two long tapering shapes down the sides, the primaries crossing over the tail behind)
  for (const s of [-1, 1]) {
    part(owl, shapes.sphere(1, 16, 12).scale(0.016, 0.075, 0.046), F.bronze, [s * 0.058, 0.098, -0.004], [0, 0, s * 0.1]);
    for (let k = 0; k < 4; k++) {
      part(owl, shapes.box(0.004, 0.06, 0.034), F.bronze, [s * (0.052 + k * 0.0016), 0.052 - k * 0.002, -0.026 - k * 0.002], [0.35 + k * 0.03, 0, s * (0.04 + k * 0.02)]);
    }
  }
  part(owl, shapes.box(0.04, 0.052, 0.008), F.bronze, [0, 0.026, -0.042], [0.4, 0, 0]);
  for (const s of [-1, 1]) part(owl, shapes.box(0.007, 0.048, 0.005), F.bronze, [s * 0.007, 0.02, -0.052], [0.4, 0, s * 0.1]);
  // (the head: a round skull on a short neck, the facial disc a shallow plate with a rim, the beak between the eyes, ear tufts)
  part(owl, shapes.sphere(1, 24, 18).scale(0.054, 0.05, 0.05), F.bronze, [0, 0.196, 0.006]);
  for (const s of [-1, 1]) {
    part(owl, shapes.cylinder(0.024, 0.024, 0.004, 22).rotateX(Math.PI / 2 - 0.12), F.bronze, [s * 0.0215, 0.193, 0.052], [0, s * 0.1, 0]);
    ring(owl, 0.0245, 0.0018, F.brass, [s * 0.0215, 0.193, 0.0535], [Math.PI / 2 - 0.12, 0]);
    part(owl, shapes.sphere(0.0155, 14, 10), F.amber, [s * 0.0215, 0.196, 0.0552]);
    part(owl, shapes.sphere(0.008, 10, 8), F.ebony, [s * 0.0215, 0.196, 0.0685]);
    part(owl, shapes.sphere(0.0022, 6, 4), F.wax, [s * 0.0195, 0.2, 0.0725]);
    part(owl, shapes.cone(0.0105, 0.04, 4), F.bronze, [s * 0.034, 0.234, 0.0], [0.1, 0, s * -0.3]);
  }
  part(owl, shapes.cone(0.0085, 0.026, 4).scale(0.9, 1, 1.4), F.brass, [0, 0.182, 0.066], [Math.PI / 2 + 0.55, 0, 0]);
  // (the talons: two feet gripping the plinth's edge, each three toes in front and a hind one)
  for (const s of [-1, 1]) {
    part(owl, shapes.cylinder(0.006, 0.0065, 0.026, 6), F.bronze, [s * 0.026, 0.014, 0.01]);
    for (let k = -1; k <= 1; k++) {
      part(owl, shapes.capsule(0.003, 0.016, 3, 6), F.bronze, [s * 0.026 + k * 0.007, 0.004, 0.026], [Math.PI / 2, 0, -k * 0.2]);
      part(owl, shapes.cone(0.0028, 0.007, 5), F.steel, [s * 0.026 + k * 0.0095, 0.002, 0.038], [Math.PI / 2, 0, -k * 0.2]);
    }
  }
  void turned;
}
