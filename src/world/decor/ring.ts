// The Garnet Ring (data/decor.ts): a gold ring set with a garnet in six claws, the band tapering and beaded at the
// shoulders, sitting in a slit of a velvet roll in a leather ring box open on its hinge: the box's body gold-tooled, its
// lid raised and lined in cream silk with a little brass catch.
import { Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { fineMats, part, ring, setStone, slab, turned } from '../decorKit';
import type { Mats } from '../rooms';
import { Vec3 } from '../../engine/api/index.ts';

/** the box's breadth, depth and height (m) */
const BOX = { w: 0.21, d: 0.16, high: 0.06 };

export function model(g: Node, M: Mats): void {
  void M;
  const F = fineMats();
  // (the box's body: dark leather, a gold line tooled round its edge, a hollow lined in velvet)
  slab(g, BOX.w, BOX.high, BOX.d, [0, 0, 0], F.leather);
  slab(g, BOX.w + 0.004, 0.004, BOX.d + 0.004, [0, BOX.high * 0.5, 0], F.gold);
  // (the foot's gold line a mm up from the bottom: level with it, the two bottoms flickered)
  slab(g, BOX.w + 0.004, 0.003, BOX.d + 0.004, [0, 0.001, 0], F.gold);
  slab(g, BOX.w - 0.02, 0.006, BOX.d - 0.02, [0, BOX.high, 0], F.velvetRed);
  const top = BOX.high + 0.006;
  // (the roll the ring stands in: a plump velvet cylinder with a slit along its top, ends capped)
  part(g, shapes.cylinder(0.026, 0.026, 0.13, 20).rotateZ(Math.PI / 2), F.velvetRed, [0, top + 0.014, 0]);
  part(g, shapes.box(0.12, 0.002, 0.003), F.ebony, [0, top + 0.04, 0]);
  ring(g, 0.0262, 0.0015, F.gold, [0, top + 0.014, 0]);
  // (the ring in the slit: a band seen end on, tapering up to the claws: its hoop a torus, the stone on top)
  const band = new Node();
  band.position.set(0, top + 0.019, 0);
  band.scale.setScalar(1.7);
  g.add(band);
  part(band, shapes.torus(0.0125, 0.0026, 8, 24).rotateY(Math.PI / 2), F.gold, [0, 0.0125, 0]);
  for (const s of [-1, 1]) part(band, shapes.sphere(0.0034, 6, 4), F.gold, [0, 0.0235, s * 0.0065]);
  part(band, shapes.cylinder(0.0075, 0.005, 0.01, 8), F.gold, [0, 0.0278, 0]);
  setStone(band, 0.0105, new Vec3(0, 0.035, 0), new Vec3(0, 1, 0), F.garnet, F.gold);
  for (let k = 0; k < 6; k++) {
    const a = k * Math.PI / 3;
    part(band, shapes.cone(0.0021, 0.01, 5), F.gold, [Math.sin(a) * 0.0103, 0.0395, Math.cos(a) * 0.0103], [Math.cos(a) * -0.3, 0, Math.sin(a) * 0.3]);
  }
  // (the lid: raised behind, a leather shell with a cream silk lining and a tooled gold edge; a brass hinge and a front catch)
  const lid = new Node();
  lid.position.set(0, BOX.high + 0.004, -BOX.d / 2);
  lid.rotation.x = -1.78;
  g.add(lid);
  part(lid, shapes.box(BOX.w, 0.02, BOX.d), F.leather, [0, 0.01, BOX.d / 2]);
  part(lid, shapes.box(BOX.w - 0.02, 0.004, BOX.d - 0.02), F.wax, [0, -0.0012, BOX.d / 2]);
  part(lid, shapes.box(BOX.w + 0.004, 0.003, BOX.d + 0.004), F.gold, [0, 0.015, BOX.d / 2]);
  part(lid, shapes.cylinder(0.014, 0.014, 0.002, 20), F.gold, [0, 0.0205, BOX.d / 2]);
  part(g, shapes.cylinder(0.0045, 0.0045, 0.07, 8).rotateZ(Math.PI / 2), F.brass, [0, BOX.high + 0.004, -BOX.d / 2]);
  part(g, shapes.box(0.018, 0.012, 0.006), F.brass, [0, BOX.high - 0.012, BOX.d / 2 + 0.003]);
  void turned;
  void slab;
}
