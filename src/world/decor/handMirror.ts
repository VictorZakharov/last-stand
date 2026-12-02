// The Silver Hand Mirror (data/decor.ts): a silver hand mirror, its oval glass bright in a frame of beads and a rope with
// acanthus scrolls at the top and a shell at the foot, the handle turned in swells and a moulded cap, propped upright in a
// walnut easel with a brass rail across it on a footed base.
import { Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { fineMats, line, part, ring, slab, turned } from '../decorKit';
import type { Mats } from '../rooms';

/** the glass's half breadth and half height (m), and how far its middle stands over the base and leans back (rad) */
const GLASS = { a: 0.07, b: 0.095 };
const LEAN = 0.2;

export function model(g: Node, M: Mats): void {
  void M;
  const F = fineMats();
  // (the easel: a base slab with a lip, two back struts and a cross rail the handle rests on)
  slab(g, 0.28, 0.014, 0.17, [0, 0, 0], F.walnut);
  slab(g, 0.28, 0.004, 0.012, [0, 0.014, 0.07], F.brass);
  for (const s of [-1, 1]) {
    line(g, [s * 0.06, 0.014, -0.05], [s * 0.05, 0.2, -0.065], 0.006, F.walnut, 6);
    line(g, [s * 0.06, 0.014, 0.05], [s * 0.04, 0.12, -0.02], 0.005, F.walnut, 6);
  }
  line(g, [-0.065, 0.1, 0.0], [0.065, 0.1, 0.0], 0.005, F.brass, 6);
  // (the mirror in a frame leaning back on its handle's rest, built upright then tilted)
  const mirror = new Node();
  mirror.position.set(0, 0.06, -0.03);
  mirror.rotation.x = -LEAN;
  mirror.scale.setScalar(0.8);
  g.add(mirror);
  const glassAt = GLASS.b + 0.1;
  // (the handle: a long turned stem of swells ending in a cap, down from the frame's foot)
  part(mirror, turned([[0, -0.0], [0.011, 0.0], [0.007, 0.012], [0.0105, 0.03], [0.0075, 0.05], [0.012, 0.062], [0.0065, 0.072],
    [0.0065, 0.1], [0.0095, 0.106], [0, 0.108]], 14), F.silver, [0, 0.0, 0]);
  const frame = new Node();
  frame.position.set(0, glassAt - 0.002, 0);
  mirror.add(frame);
  // (the glass: an oval disc, an oval collar of silver round it, a thick beaded rim and a rope outside it)
  part(frame, shapes.cylinder(1, 1, 0.004, 40).scale(GLASS.a, 1, GLASS.b).rotateX(Math.PI / 2), F.mirror, [0, 0, 0.0035]);
  part(frame, shapes.cylinder(1, 1, 0.008, 40).scale(GLASS.a + 0.026, 1, GLASS.b + 0.026).rotateX(Math.PI / 2), F.silver, [0, 0, -0.003]);
  for (let k = 0; k < 36; k++) {
    const t = k * Math.PI / 18;
    part(frame, shapes.sphere(0.0044, 6, 4), F.silver, [Math.sin(t) * (GLASS.a + 0.0125), Math.cos(t) * (GLASS.b + 0.0125), 0.0075]);
    part(frame, shapes.sphere(0.0034, 6, 4), F.silver, [Math.sin(t + 0.087) * (GLASS.a + 0.024), Math.cos(t + 0.087) * (GLASS.b + 0.024), 0.003]);
  }
  // (a pair of leafy scrolls at the top, a scallop shell at the foot between the handle's springs)
  for (const s of [-1, 1]) {
    part(frame, shapes.torus(0.016, 0.0036, 6, 14, 4.3), F.silver, [s * 0.022, GLASS.b + 0.034, 0.004], [0, 0, s > 0 ? 0.4 : 2.0]);
    part(frame, shapes.sphere(1, 8, 6).scale(0.012, 0.006, 0.0045), F.silver, [s * 0.044, GLASS.b + 0.026, 0.005], [0, 0, s * 0.6]);
  }
  part(frame, shapes.sphere(0.012, 10, 8), F.silver, [0, GLASS.b + 0.044, 0.004]);
  part(frame, shapes.cone(0.03, 0.026, 12, 1).scale(1, 1, 0.3), F.silver, [0, -GLASS.b - 0.028, 0.004], [0, 0, Math.PI]);
  for (let k = -3; k <= 3; k++) {
    part(frame, shapes.box(0.0018, 0.022, 0.0034), F.gold, [k * 0.0075, -GLASS.b - 0.026, 0.0095], [0, 0, k * 0.17]);
  }
  ring(frame, 0.006, 0.0014, F.gold, [0, -GLASS.b - 0.046, 0.0]);
}
