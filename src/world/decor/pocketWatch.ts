// The Gold Pocket Watch (data/decor.ts): a gold hunter's watch with its cover swung open, propped on a little walnut
// stand, its white face with its twelve marks and two hands, its bow and crown at the top and its chain laid out over
// the stand.
import { Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { fineMats, part, slab } from '../decorKit';
import type { Mats } from '../rooms';

/** the stand's base (m), the watch's radius and thickness, how far it leans back (rad) */
const BASE = { w: 0.13, h: 0.012, d: 0.1 };
const WATCH = { r: 0.04, thick: 0.014, lean: 0.35 };

export function model(g: Node, M: Mats): void {
  void M;
  const F = fineMats();
  slab(g, BASE.w, BASE.h, BASE.d, [0, 0, 0], F.walnut);
  const watch = new Node();
  watch.position.set(0, BASE.h + 0.002, 0.012);
  watch.rotation.x = -WATCH.lean;
  g.add(watch);
  const disc = (r: number, h: number): ReturnType<typeof shapes.cylinder> => shapes.cylinder(r, r, h, 32).rotateX(Math.PI / 2);
  part(watch, disc(WATCH.r, WATCH.thick), F.gold, [0, WATCH.r, 0]);
  part(watch, disc(WATCH.r - 0.004, 0.003), F.wax, [0, WATCH.r, WATCH.thick / 2]);
  part(watch, shapes.torus(WATCH.r - 0.002, 0.0028, 6, 32), F.gold, [0, WATCH.r, WATCH.thick / 2]);
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    part(watch, shapes.box(0.0022, k % 3 ? 0.004 : 0.007, 0.0015), F.leather,
      [Math.sin(a) * 0.031, WATCH.r + Math.cos(a) * 0.031, WATCH.thick / 2 + 0.002], [0, 0, -a]);
  }
  part(watch, shapes.box(0.0025, 0.026, 0.0015), F.leather, [0.006, WATCH.r + 0.011, WATCH.thick / 2 + 0.003], [0, 0, -0.5]);
  part(watch, shapes.box(0.002, 0.032, 0.0015), F.leather, [-0.007, WATCH.r + 0.012, WATCH.thick / 2 + 0.003], [0, 0, 0.35]);
  // (the crown and the bow on top, the chain from the bow down the stand and out across it)
  part(watch, shapes.cylinder(0.0045, 0.0045, 0.008, 10), F.gold, [0, WATCH.r * 2 + 0.003, 0]);
  part(watch, shapes.torus(0.007, 0.0015, 6, 14), F.gold, [0, WATCH.r * 2 + 0.01, 0]);
  const chain = shapes.sphere(0.0032, 6, 5);
  for (let k = 0; k <= 26; k++) {
    const t = k / 26;
    part(g, chain, F.gold, [0.014 + t * 0.045, BASE.h + 0.0032 + Math.sin(t * Math.PI) * 0.004, 0.034 + Math.sin(t * 5) * 0.006 + t * 0.012]);
  }
  // (the prop behind: a walnut post from the base to the watch's back)
  part(g, shapes.cylinder(0.004, 0.004, 0.06, 6), F.walnut, [0, 0.036, -0.035], [0.7, 0, 0]);
}
