// The Miniature Ship (data/decor.ts, a grand piece): a three-masted ship under full sail, carved of boxwood: a hull with a gold
// wale, a gunwale and gun ports, a raised stern with windows and a lantern, a figurehead and a bowsprit, three masts each with
// yards and bellied square sails, rigging lines to the deck and the bulwarks, a pennant and a red ensign, in a walnut cradle
// on a base with a brass plate, over a sea of waves carved in blue.
import { Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { fineMats, line, part, slab } from '../decorKit';
import type { Mats } from '../rooms';

/** the base (m), the cradle's blocks, the hull's half length, height and breadth, and the deck's height over the base */
const BASE = { w: 0.29, h: 0.012, d: 0.12 };
const HULL = { half: 0.12, high: 0.028, wide: 0.034 };
const SPARS = 0.0028;

export function model(root: Node, M: Mats): void {
  void M;
  // (turned a little to the room and brought in, so its sails show and it keeps to its spot)
  const g = new Node();
  g.rotation.y = 0.55;
  g.scale.setScalar(0.85);
  root.add(g);
  const F = fineMats();
  // (the base: a walnut slab with a brass plate on its front, a sea carved on it: blue wave crests along each side)
  slab(g, BASE.w, BASE.h, BASE.d, [0, 0, 0], F.walnut);
  slab(g, 0.05, 0.006, 0.003, [0, 0.003, BASE.d / 2 + 0.0015], F.brass);
  for (let k = 0; k < 7; k++) {
    for (const s of [-1, 1]) {
      part(g, shapes.sphere(1, 10, 6).scale(0.026, 0.006, 0.01), F.cobalt, [-0.12 + k * 0.04 + (s > 0 ? 0.015 : 0), BASE.h + 0.004, s * 0.046]);
    }
  }
  // (the cradle: two carved blocks under the keel)
  const cradle = 0.026;
  for (const x of [-0.06, 0.06]) {
    slab(g, 0.014, cradle, 0.06, [x, BASE.h, 0], F.walnut);
    part(g, shapes.box(0.016, 0.006, 0.07), F.brass, [x, BASE.h + cradle, 0]);
  }
  const floor = BASE.h + cradle + 0.004;
  // (the hull: a long boxwood ellipsoid, a gold wale along it, a darker band of gun ports, the deck a plank over it)
  part(g, shapes.sphere(1, 24, 14).scale(HULL.half, HULL.high, HULL.wide), F.sand, [0, floor + HULL.high * 0.55, 0]);
  const deck = floor + HULL.high * 1.4;
  slab(g, HULL.half * 1.62, 0.004, HULL.wide * 1.7, [0, deck - 0.004, 0], F.walnut);
  for (const s of [-1, 1]) {
    part(g, shapes.box(HULL.half * 1.6, 0.005, 0.003), F.gold, [0, floor + HULL.high * 1.08, s * HULL.wide * 0.9]);
    part(g, shapes.box(HULL.half * 1.55, 0.007, 0.006), F.walnut, [0, deck + 0.0015, s * HULL.wide * 0.82]);
    for (let k = 0; k < 9; k++) {
      part(g, shapes.box(0.007, 0.007, 0.002), F.ebony, [-0.085 + k * 0.021, floor + HULL.high * 0.82, s * (HULL.wide * 0.93)]);
    }
  }
  // (the stern castle: a raised block aft with windows, a gold rail and a lantern; the forecastle forward)
  slab(g, 0.06, 0.02, HULL.wide * 1.6, [-HULL.half * 0.74, deck, 0], F.sand);
  slab(g, 0.064, 0.003, HULL.wide * 1.7, [-HULL.half * 0.74, deck + 0.02, 0], F.gold);
  for (let k = -1; k <= 1; k++) part(g, shapes.box(0.003, 0.008, 0.007), F.amber, [-HULL.half * 0.74 - 0.031, deck + 0.01, k * 0.012]);
  part(g, shapes.box(0.006, 0.014, 0.006), F.gold, [-HULL.half * 0.74 - 0.034, deck + 0.026, 0]);
  slab(g, 0.03, 0.012, HULL.wide * 1.5, [HULL.half * 0.72, deck, 0], F.sand);
  // (the bowsprit with its jib, and a figurehead under it)
  line(g, [HULL.half * 0.9, deck + 0.006, 0], [HULL.half + 0.06, deck + 0.026, 0], 0.0035, F.walnut, 6);
  part(g, shapes.box(0.002, 0.026, 0.04).scale(1, 1, 1), F.wax, [HULL.half + 0.032, deck + 0.026, 0], [0, 0, 0.3]);
  part(g, shapes.sphere(0.008, 8, 6), F.gold, [HULL.half * 0.96, floor + HULL.high * 0.95, 0]);
  // (three masts, each with its yards and its sails, the lowest the widest: main, fore, mizzen)
  const mast = (x: number, high: number, sails: number, wide: number, pennant: boolean): void => {
    line(g, [x, deck, 0], [x, deck + high, 0], 0.0034, F.walnut, 6);
    part(g, shapes.sphere(0.0058, 8, 6), F.gold, [x, deck + high + 0.002, 0]);
    for (let k = 0; k < sails; k++) {
      const w = wide * (1 - k * 0.2), tall = high / sails - 0.01;
      const y = deck + 0.012 + k * (tall + 0.006) + tall / 2;
      // (a sail bellied forward: a thin curved slab of two panels and a yard across its head)
      part(g, shapes.box(0.0026, tall, w * 0.55), F.wax, [x + 0.0048, y, w * 0.24], [0, 0.34, 0]);
      part(g, shapes.box(0.0026, tall, w * 0.55), F.wax, [x + 0.0048, y, -w * 0.24], [0, -0.34, 0]);
      part(g, shapes.cylinder(SPARS, SPARS, w + 0.014, 5).rotateX(Math.PI / 2), F.walnut, [x, y + tall / 2, 0]);
      for (const s of [-1, 1]) line(g, [x, y + tall / 2, s * (w / 2 + 0.006)], [x, y - tall / 2, s * (w / 2 - 0.004)], 0.0009, F.walnut, 3);
    }
    if (pennant) {
      part(g, shapes.cone(0.006, 0.034, 4).scale(1, 1, 0.3), F.ruby, [x - 0.018, deck + high + 0.01, 0], [0, 0, Math.PI / 2 + 0.15]);
    }
  };
  mast(-HULL.half * 0.06, 0.18, 3, 0.1, true);
  mast(HULL.half * 0.5, 0.15, 3, 0.08, false);
  mast(-HULL.half * 0.5, 0.11, 2, 0.062, true);
  // (rigging: shrouds from each mast's head to the bulwarks, stays between the masts' heads and to the bowsprit)
  for (const [x, high] of [[-HULL.half * 0.06, 0.18], [HULL.half * 0.5, 0.15], [-HULL.half * 0.5, 0.11]] as const) {
    for (const s of [-1, 1]) for (const dx of [-0.022, 0.0, 0.022]) {
      line(g, [x, deck + high * 0.86, 0], [x + dx, deck + 0.006, s * HULL.wide * 0.82], 0.0007, F.leather, 3);
    }
  }
  line(g, [-HULL.half * 0.06, deck + 0.18, 0], [HULL.half * 0.5, deck + 0.15, 0], 0.0008, F.leather, 3);
  line(g, [-HULL.half * 0.06, deck + 0.18, 0], [-HULL.half * 0.5, deck + 0.11, 0], 0.0008, F.leather, 3);
  line(g, [HULL.half * 0.5, deck + 0.15, 0], [HULL.half + 0.06, deck + 0.026, 0], 0.0008, F.leather, 3);
  // (the ensign at the stern: a red field on a staff)
  line(g, [-HULL.half * 0.74 - 0.022, deck + 0.02, 0], [-HULL.half * 0.74 - 0.022, deck + 0.07, 0], 0.0018, F.walnut, 5);
  part(g, shapes.box(0.026, 0.017, 0.0018), F.ruby, [-HULL.half * 0.74 - 0.035, deck + 0.062, 0]);
}
