// The Silver Hand Mirror (data/decor.ts): an oval mirror in a beaded silver frame on a tapering handle, stood up on a
// little walnut easel, the foot of its handle in a socket and its back held by a walnut strut.
import { Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { fineMats, part, slab } from '../decorKit';
import type { Mats } from '../rooms';

/** the easel's base (m), how far the mirror leans back (rad), the handle's length, the oval's half sizes */
const BASE = { w: 0.12, h: 0.012, d: 0.1 };
const LEAN = 0.2;
const HANDLE = 0.085;
const OVAL = { across: 0.048, high: 0.062 };

export function model(g: Node, M: Mats): void {
  void M;
  const F = fineMats();
  slab(g, BASE.w, BASE.h, BASE.d, [0, 0, 0], F.walnut);
  const lean = new Node();
  lean.position.set(0, BASE.h, 0.005);
  lean.rotation.x = -LEAN;
  g.add(lean);
  // (a socket for the handle's foot, the handle tapering up, a bulb under the frame)
  part(lean, shapes.cylinder(0.014, 0.017, 0.016, 12), F.walnut, [0, 0.008, 0]);
  part(lean, shapes.cylinder(0.012, 0.007, HANDLE, 12), F.silver, [0, HANDLE / 2, 0]);
  part(lean, shapes.sphere(0.011, 10, 8), F.silver, [0, HANDLE, 0]);
  // (the oval: a frame of beaded rings round a face of polished silver)
  const mid = HANDLE + OVAL.high * 0.9;
  part(lean, shapes.cylinder(1, 1, 0.006, 32).scale(OVAL.across, 1, OVAL.high).rotateX(Math.PI / 2), F.silver, [0, mid, 0]);
  const frame = shapes.torus(1, 0.07, 8, 40).scale(OVAL.across, OVAL.high, 1);
  part(lean, frame, F.silver, [0, mid, 0.002]);
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * Math.PI * 2;
    part(lean, shapes.sphere(0.0042, 6, 5), F.gold, [Math.sin(a) * OVAL.across, mid + Math.cos(a) * OVAL.high, 0.005]);
  }
  // (the strut from the base's back to the frame's back)
  const strut = shapes.cylinder(0.005, 0.005, 0.12, 6);
  part(g, strut, F.walnut, [0, 0.06, -0.05], [0.55, 0, 0]);
}
