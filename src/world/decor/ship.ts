// The Miniature Ship (data/decor.ts): a little boxwood ship under full sail, side on to the room: its hull, two masts with
// three sails on the main and two on the fore, a bowsprit and a pennant, lying in a walnut cradle on a base.
import { Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { fineMats, part, slab } from '../decorKit';
import type { Mats } from '../rooms';

/** the base (m), the cradle's blocks' height, the hull's half length, height and breadth */
const BASE = { w: 0.26, h: 0.012, d: 0.1 };
const CRADLE = 0.03;
const HULL = { half: 0.11, high: 0.026, wide: 0.032 };

export function model(g: Node, M: Mats): void {
  void M;
  const F = fineMats();
  slab(g, BASE.w, BASE.h, BASE.d, [0, 0, 0], F.walnut);
  for (const x of [-0.05, 0.05]) slab(g, 0.012, CRADLE, 0.07, [x, BASE.h, 0], F.walnut);
  // (the hull: a long ellipsoid, the deck a thin plank over it, a gold band along the wale)
  const floor = BASE.h + CRADLE;
  part(g, shapes.sphere(1, 20, 12).scale(HULL.half, HULL.high, HULL.wide), F.sand, [0, floor + HULL.high * 0.55, 0]);
  slab(g, HULL.half * 1.6, 0.003, HULL.wide * 1.55, [0, floor + HULL.high * 1.45, 0], F.walnut);
  slab(g, 0.05, 0.016, HULL.wide * 1.4, [-HULL.half * 0.78, floor + HULL.high * 1.45, 0], F.walnut);
  // (the masts, the sails on them: each a thin slab a little bowed, wider the lower)
  const deck = floor + HULL.high * 1.45;
  const mast = (x: number, high: number, sails: number): void => {
    part(g, shapes.cylinder(0.0035, 0.0045, high, 6), F.walnut, [x, deck + high / 2, 0]);
    for (let k = 0; k < sails; k++) {
      const wide = 0.1 - k * 0.025, tall = high / sails - 0.012;
      const y = deck + 0.012 + k * (tall + 0.008) + tall / 2;
      part(g, shapes.box(0.003, tall, wide), F.wax, [x + 0.003, y, 0], [0, 0, 0]);
      part(g, shapes.cylinder(0.0022, 0.0022, wide + 0.012, 5).rotateX(Math.PI / 2), F.walnut, [x, y + tall / 2, 0]);
    }
  };
  mast(-0.015, 0.17, 3);
  mast(0.05, 0.13, 2);
  // (the bowsprit out from the bow, a pennant at the main's head)
  part(g, shapes.cylinder(0.0025, 0.003, 0.05, 6).rotateZ(Math.PI / 2), F.walnut, [HULL.half + 0.005, deck + 0.004, 0], [0, 0, 0.2]);
  part(g, shapes.cone(0.004, 0.03, 4).rotateZ(Math.PI / 2), F.ruby, [-0.015 + 0.015, deck + 0.17, 0]);
}
