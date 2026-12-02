// The Inkwell Set (data/decor.ts): a walnut tray with a pewter inkwell (its brass cap off beside it) and a sand pot, and a
// white quill laid across the tray's front.
import { Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { fineMats, part, slab, turned } from '../decorKit';
import type { Mats } from '../rooms';

/** the tray (m): its size, its floor's thickness, its rim */
const TRAY = { w: 0.22, d: 0.13, floor: 0.008, rim: 0.012 };

export function model(g: Node, M: Mats): void {
  void M;
  const F = fineMats();
  slab(g, TRAY.w, TRAY.floor, TRAY.d, [0, 0, 0], F.walnut);
  for (const sz of [-1, 1]) slab(g, TRAY.w, TRAY.rim, 0.01, [0, TRAY.floor, sz * (TRAY.d / 2 - 0.005)], F.walnut);
  for (const sx of [-1, 1]) slab(g, 0.01, TRAY.rim, TRAY.d - 0.02, [sx * (TRAY.w / 2 - 0.005), TRAY.floor, 0], F.walnut);
  // (the inkwell: a squat body, a shoulder, a neck, the cap beside it; the sand pot: a small shaker)
  part(g, turned([[0, 0], [0.036, 0], [0.04, 0.008], [0.04, 0.03], [0.03, 0.04], [0.016, 0.046], [0.016, 0.054],
    [0.012, 0.056], [0, 0.056]], 20), F.pewter, [-0.055, TRAY.floor, -0.01]);
  part(g, turned([[0, 0], [0.018, 0], [0.018, 0.012], [0.014, 0.016], [0, 0.016]], 14), F.brass, [-0.02, TRAY.floor, 0.025],
    [0, 0, 0]);
  part(g, turned([[0, 0], [0.026, 0], [0.028, 0.006], [0.028, 0.026], [0.018, 0.036], [0.012, 0.042], [0.004, 0.058],
    [0, 0.058]], 16), F.pewter, [0.06, TRAY.floor, -0.015]);
  // (the quill lying across the front of the tray, its feather swept along it)
  const quill = new Node();
  quill.position.set(0.0, TRAY.floor + 0.004, 0.038);
  quill.rotation.y = 0.12;
  g.add(quill);
  part(quill, shapes.cylinder(0.0012, 0.003, 0.17, 6).rotateZ(Math.PI / 2), F.wax, [0, 0, 0]);
  part(quill, shapes.sphere(1, 10, 6).scale(0.07, 0.004, 0.014), F.wax, [0.03, 0.001, 0.005]);
}
