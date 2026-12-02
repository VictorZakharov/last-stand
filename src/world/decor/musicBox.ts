// The Music Box (data/decor.ts): a rosewood music box on bun feet, its lid inlaid with a maple oval and swung open on brass
// hinges to show a mirror inside, the movement under a brass plate: a steel comb of thirty teeth, a pinned brass cylinder,
// a winding key at the side, and on the mirror a little dancer in a white skirt with her arms raised.
import { Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { fineMats, line, part, ring, slab, turned } from '../decorKit';
import type { Mats } from '../rooms';

/** the box's breadth, depth and height (m), the walls' thickness and its feet's height */
const BOX = { w: 0.24, d: 0.19, high: 0.075, wall: 0.01, feet: 0.014 };

export function model(g: Node, M: Mats): void {
  void M;
  const F = fineMats();
  const top = BOX.feet + BOX.high;
  // (four bun feet, the case: a floor, four walls of rosewood, a brass beading round the top edge, a lining of green velvet)
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    part(g, turned([[0, 0], [0.013, 0], [0.016, 0.006], [0.012, BOX.feet], [0, BOX.feet]], 12), F.walnut, [sx * (BOX.w / 2 - 0.02), 0, sz * (BOX.d / 2 - 0.02)]);
  }
  slab(g, BOX.w, BOX.high, BOX.d, [0, BOX.feet, 0], F.rosewood);
  // (the beading's top a mm under the case's: level with it, the two tops flickered)
  slab(g, BOX.w + 0.004, 0.003, BOX.d + 0.004, [0, top - 0.004, 0], F.brass);
  slab(g, BOX.w - BOX.wall * 2, 0.004, BOX.d - BOX.wall * 2, [0, top, 0], F.velvetGreen);
  slab(g, BOX.w + 0.006, 0.004, BOX.d + 0.006, [0, BOX.feet + 0.012, 0], F.brass);
  // (the movement under its plate: a brass plate, a comb's base of steel, thirty teeth of two lengths, a pinned cylinder)
  const plate = top + 0.003;
  slab(g, 0.19, 0.004, 0.11, [-0.012, plate - 0.001, -0.005], F.brass);
  slab(g, 0.19, 0.008, 0.014, [-0.015, plate + 0.003, 0.03], F.steel);
  for (let k = 0; k < 30; k++) {
    const long = 0.026 - (k % 7) * 0.0022 + (k < 8 ? 0.004 : 0);
    part(g, shapes.box(0.0042, 0.0014, long), F.steel, [-0.1 + k * 0.0063, plate + 0.0092, 0.03 - long / 2]);
  }
  const drum = part(g, shapes.cylinder(0.015, 0.015, 0.17, 16).rotateZ(Math.PI / 2), F.brass, [-0.015, plate + 0.017, -0.01]);
  void drum;
  for (let k = 0; k < 44; k++) {
    const a = k * 2.399963;
    part(g, shapes.box(0.0012, 0.0045, 0.0012), F.steel, [-0.092 + (k % 22) * 0.0077, plate + 0.017 + Math.sin(a) * 0.0165, -0.01 + Math.cos(a) * 0.0165], [a, 0, 0]);
  }
  for (const s of [-1, 1]) slab(g, 0.008, 0.032, 0.012, [-0.015 + s * 0.09, plate, -0.01], F.brass);
  // (the key: a brass shaft out of the case's side, with a butterfly grip)
  line(g, [BOX.w / 2, BOX.feet + 0.04, 0.0], [BOX.w / 2 + 0.018, BOX.feet + 0.04, 0.0], 0.0036, F.brass, 6);
  part(g, shapes.box(0.004, 0.026, 0.008), F.brass, [BOX.w / 2 + 0.02, BOX.feet + 0.04, 0.0]);
  part(g, shapes.sphere(0.006, 8, 6), F.brass, [BOX.w / 2 + 0.02, BOX.feet + 0.053, 0.0]);
  part(g, shapes.sphere(0.006, 8, 6), F.brass, [BOX.w / 2 + 0.02, BOX.feet + 0.027, 0.0]);
  // (the lid, hinged along the back and swung open: a rosewood slab with the mirror inside, a maple oval inlaid on it, a rim)
  const hinge = new Node();
  hinge.position.set(0, top + 0.001, -BOX.d / 2);
  hinge.rotation.x = -1.6;
  g.add(hinge);
  const lid = 0.026;
  part(hinge, shapes.box(BOX.w, lid, BOX.d), F.rosewood, [0, lid / 2 - 0.0, BOX.d / 2]);
  part(hinge, shapes.box(BOX.w + 0.004, 0.003, BOX.d + 0.004), F.brass, [0, -0.0005, BOX.d / 2]);
  part(hinge, shapes.box(BOX.w - 0.034, 0.003, BOX.d - 0.034), F.mirror, [0, -0.0022, BOX.d / 2]);
  part(hinge, shapes.cylinder(1, 1, 0.003, 32).scale(0.075, 1, 0.045), F.sand, [0, lid + 0.0008, BOX.d / 2]);
  for (const s of [-1, 1]) part(g, shapes.cylinder(0.004, 0.004, 0.034, 8).rotateZ(Math.PI / 2), F.brass, [s * 0.08, top + 0.001, -BOX.d / 2]);
  // (the dancer on the plate by the comb: a turned skirt, a little body, a head, two arms raised in a ring)
  const dancer = new Node();
  dancer.position.set(0.09, plate + 0.004, -0.045);
  g.add(dancer);
  part(dancer, turned([[0, 0], [0.002, 0], [0.012, 0.004], [0.016, 0.008], [0.008, 0.02], [0.004, 0.026], [0.004, 0.036], [0.0035, 0.04], [0, 0.04]], 14), F.wax);
  part(dancer, shapes.sphere(0.0055, 8, 6), F.wax, [0, 0.046, 0]);
  part(dancer, shapes.sphere(0.0058, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2), F.ebony, [0, 0.047, -0.001]);
  for (const s of [-1, 1]) line(dancer, [s * 0.003, 0.034, 0], [s * 0.0085, 0.056, 0], 0.0013, F.wax, 4);
}
