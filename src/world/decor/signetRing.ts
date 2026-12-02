// The Signet Ring (data/decor.ts): a heavy gold ring with a flat engraved seal, worn on the tapering finger of a
// brass ring stand, a round foot under it.
import { Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { fineMats, part, slab, turned } from '../decorKit';
import type { Mats } from '../rooms';

/** the finger's height over its foot, and its radius at the foot of it and at its tip (m); how high the ring rides on it */
const FINGER = { high: 0.1, base: 0.022, tip: 0.012, ring: 0.06 };

/** The finger's radius at height `y` over its foot. */
const radiusAt = (y: number): number => FINGER.base + (FINGER.tip - FINGER.base) * (y / FINGER.high);

export function model(g: Node, M: Mats): void {
  void M;
  const F = fineMats();
  part(g, turned([[0, 0], [0.05, 0], [0.052, 0.006], [0.04, 0.014], [0.018, 0.022], [0, 0.022]], 24), F.brass);
  part(g, shapes.cylinder(FINGER.tip, FINGER.base, FINGER.high, 18), F.velvetRed, [0, 0.02 + FINGER.high / 2, 0]);
  part(g, shapes.sphere(FINGER.tip, 14, 8), F.velvetRed, [0, 0.02 + FINGER.high, 0]);
  // (the ring round the finger, a wide band, its seal a flat plate on its front, cut with a crest)
  const y = 0.02 + FINGER.ring;
  const r = radiusAt(FINGER.ring) + 0.002;
  part(g, shapes.torus(r, 0.0032, 8, 28).rotateX(Math.PI / 2), F.gold, [0, y, 0]);
  part(g, shapes.cylinder(r + 0.003, r + 0.003, 0.011, 28, 1, true), F.gold, [0, y, 0]);
  slab(g, 0.026, 0.02, 0.008, [0, y - 0.01, r + 0.004], F.gold);
  part(g, shapes.box(0.012, 0.004, 0.0015), F.leather, [0, y, r + 0.0125]);
  part(g, shapes.box(0.004, 0.012, 0.0015), F.leather, [0, y, r + 0.0125]);
}
