// The Brass Spyglass (data/decor.ts): a three-draw spyglass of brass, the thick section wrapped in leather and stitched, a
// knurled gilt ring at each joint, the eyepiece a turned cup, the object glass a glass disc in a gilt rim, with its
// brass lens cap hanging on a short chain; lying in two forked walnut rests on a base with a brass edge.
import { Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { fineMats, line, part, ring, slab, turned } from '../decorKit';
import type { Mats } from '../rooms';

/** the base (m), the rests' height, each section: its middle's x, its length and radius */
const BASE = { w: 0.29, h: 0.012, d: 0.1 };
const REST = 0.036;
const SECTIONS = [{ x: -0.06, long: 0.1, r: 0.0185 }, { x: 0.04, long: 0.1, r: 0.0145 }, { x: 0.11, long: 0.05, r: 0.0112 }] as const;

export function model(g: Node, M: Mats): void {
  void M;
  const F = fineMats();
  slab(g, BASE.w, BASE.h, BASE.d, [0, 0, 0], F.walnut);
  slab(g, BASE.w + 0.004, 0.004, BASE.d + 0.004, [0, 0.006, 0], F.brass);
  const axis = BASE.h + REST + SECTIONS[0].r;
  // (two rests: a turned post carrying a saddle block hollowed in a cradle of two cheeks, a brass collar at their foot)
  for (const x of [-0.07, 0.07]) {
    slab(g, 0.024, 0.01, 0.04, [x, BASE.h, 0], F.walnut);
    part(g, shapes.box(0.02, REST - 0.01, 0.026), F.walnut, [x, BASE.h + 0.01 + (REST - 0.01) / 2, 0]);
    for (const sz of [-1, 1]) {
      slab(g, 0.02, 0.016, 0.008, [x, BASE.h + REST - 0.004, sz * 0.015], F.walnut);
      part(g, shapes.box(0.021, 0.003, 0.003), F.brass, [x, BASE.h + REST + 0.012, sz * 0.015]);
    }
    ring(g, 0.0125, 0.0018, F.brass, [x, BASE.h + 0.012]);
  }
  // (the barrel: leather on the thick section with stitched rings, brass for the draws, each joint a knurled gilt ring)
  for (const [i, s] of SECTIONS.entries()) {
    part(g, shapes.cylinder(s.r, s.r, s.long, 24).rotateZ(Math.PI / 2), i === 0 ? F.leather : F.brass, [s.x, axis, 0]);
    for (let k = 0; k < 9; k++) {
      part(g, shapes.torus(s.r, 0.0016, 5, 18).rotateY(Math.PI / 2), F.gold, [s.x + s.long / 2 + (k - 4) * 0.0013, axis, 0]);
    }
  }
  for (let k = 0; k < 14; k++) {
    part(g, shapes.torus(SECTIONS[0].r + 0.0006, 0.0012, 4, 18).rotateY(Math.PI / 2), F.bronze, [SECTIONS[0].x - 0.045 + k * 0.0066, axis, 0]);
  }
  for (let k = 0; k < 20; k++) {
    const a = k * Math.PI / 10;
    part(g, shapes.box(0.082, 0.0012, 0.0012), F.ebony, [SECTIONS[0].x, axis + Math.cos(a) * (SECTIONS[0].r + 0.0006), Math.sin(a) * (SECTIONS[0].r + 0.0006)], [a, 0, 0]);
  }
  // (the eyepiece at the near end: a turned cup; the object glass: a glass disc in a gilt rim at the far end, a tube shade)
  part(g, turned([[0.0075, 0], [0.0095, 0.004], [0.012, 0.016], [0.0105, 0.02], [0.0085, 0.02], [0.007, 0.004]], 16).rotateZ(-Math.PI / 2), F.brass, [-0.06 - 0.05, axis, 0]);
  const objective = SECTIONS[2].x + SECTIONS[2].long / 2;
  part(g, shapes.cylinder(0.0112, 0.0112, 0.004, 22).rotateZ(Math.PI / 2), F.glass, [objective + 0.0008, axis, 0]);
  part(g, shapes.torus(0.0115, 0.0022, 6, 22).rotateY(Math.PI / 2), F.gold, [objective + 0.0015, axis, 0]);
  // (the lens cap hanging on a short chain from the thick section's ring)
  const cap = new Node();
  cap.position.set(SECTIONS[0].x + 0.03, axis - SECTIONS[0].r - 0.003, 0.0);
  g.add(cap);
  line(cap, [0, 0.0, 0.0], [0.0, -0.012, 0.026], 0.0009, F.gold, 4);
  part(cap, shapes.cylinder(0.0128, 0.0128, 0.008, 18).rotateZ(Math.PI / 2), F.brass, [0.0, -0.014, 0.034], [0, 0, 0]);
  ring(cap, 0.0126, 0.0016, F.gold, [0.0, -0.014, 0.034], [0, Math.PI / 2]);
}
