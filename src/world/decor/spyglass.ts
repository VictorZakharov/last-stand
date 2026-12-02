// The Brass Spyglass (data/decor.ts): a brass spyglass of three drawn sections with a leather-wrapped barrel and a gold
// ring at each joint, its object glass at the front, lying in two forked walnut rests on a base.
import { Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { fineMats, part, slab } from '../decorKit';
import type { Mats } from '../rooms';

/** the base (m), the rests' height, the barrel's radius at its sections */
const BASE = { w: 0.28, h: 0.01, d: 0.08 };
const REST = 0.034;
const SECTIONS = [{ x: -0.06, long: 0.1, r: 0.017 }, { x: 0.04, long: 0.1, r: 0.0135 }, { x: 0.11, long: 0.05, r: 0.0105 }] as const;

export function model(g: Node, M: Mats): void {
  void M;
  const F = fineMats();
  slab(g, BASE.w, BASE.h, BASE.d, [0, 0, 0], F.walnut);
  const axis = BASE.h + REST + SECTIONS[0].r;
  // (two rests: a post with a V of two cheeks, under the thick and the middle sections)
  for (const x of [-0.07, 0.07]) {
    slab(g, 0.018, REST, 0.03, [x, BASE.h, 0], F.walnut);
    for (const sz of [-1, 1]) slab(g, 0.018, 0.012, 0.008, [x, BASE.h + REST, sz * 0.014], F.walnut);
  }
  for (const [i, s] of SECTIONS.entries()) {
    const section = shapes.cylinder(s.r, s.r, s.long, 20).rotateZ(Math.PI / 2);
    part(g, section, i === 0 ? F.leather : F.brass, [s.x, axis, 0]);
    part(g, shapes.torus(s.r, 0.0022, 6, 20).rotateY(Math.PI / 2), F.gold, [s.x + s.long / 2, axis, 0]);
  }
  // (the eyepiece at the near end and the object glass at the far, a cap of glass in a gold rim)
  part(g, shapes.cylinder(0.008, 0.011, 0.02, 14).rotateZ(Math.PI / 2), F.brass, [-0.06 - 0.06, axis, 0]);
  part(g, shapes.cylinder(0.0103, 0.0103, 0.003, 18).rotateZ(Math.PI / 2), F.glass, [0.135 + 0.0015, axis, 0]);
  part(g, shapes.torus(0.0105, 0.0016, 6, 18).rotateY(Math.PI / 2), F.gold, [0.135 + 0.0015, axis, 0]);
}
