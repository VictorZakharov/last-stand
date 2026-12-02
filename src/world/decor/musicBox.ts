// The Music Box (data/decor.ts): a walnut box on four brass ball feet, its lid hinged back open on red velvet, inside a
// brass bed plate with its pinned drum and the steel comb whose teeth the pins pluck, a winding key at its side.
import { Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { fineMats, part, slab } from '../decorKit';
import type { Mats } from '../rooms';

/** the box: its width, depth, the walls' thickness, its floor's and its walls' tops; the feet's radius; the lid */
const BOX = { w: 0.15, d: 0.1, wall: 0.008, floor: 0.02, top: 0.07 };
const FOOT = 0.006;
const LID = { h: 0.012, open: 1.75 };

export function model(g: Node, M: Mats): void {
  void M;
  const F = fineMats();
  const ball = shapes.sphere(FOOT, 10, 8);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    part(g, ball, F.brass, [sx * (BOX.w / 2 - 0.014), FOOT, sz * (BOX.d / 2 - 0.014)]);
  }
  // (the floor on the feet, the four walls on the floor)
  const foot = FOOT * 2 - 0.002;
  slab(g, BOX.w, BOX.floor - foot, BOX.d, [0, foot, 0], F.walnut);
  const high = BOX.top - BOX.floor;
  for (const sz of [-1, 1]) slab(g, BOX.w, high, BOX.wall, [0, BOX.floor, sz * (BOX.d - BOX.wall) / 2], F.walnut);
  for (const sx of [-1, 1]) {
    slab(g, BOX.wall, high, BOX.d - BOX.wall * 2, [sx * (BOX.w - BOX.wall) / 2, BOX.floor, 0], F.walnut);
  }
  // (inside: the bed plate on the floor, the drum on two brackets, its pins, the comb on its block before it)
  const bed = BOX.floor + 0.004;
  slab(g, BOX.w - BOX.wall * 2 - 0.01, 0.004, BOX.d - BOX.wall * 2 - 0.01, [0, BOX.floor, 0], F.brass);
  const drum = { y: bed + 0.016, z: -0.014, r: 0.012, long: 0.074 };
  for (const sx of [-1, 1]) slab(g, 0.004, drum.y - bed, 0.01, [sx * (drum.long / 2 + 0.003), bed, drum.z], F.brass);
  part(g, shapes.cylinder(drum.r, drum.r, drum.long, 18).rotateZ(Math.PI / 2), F.brass, [0, drum.y, drum.z]);
  const pin = shapes.sphere(0.0012, 4, 3);
  for (let k = 0; k < 28; k++) {
    const a = k * 2.39, x = -drum.long / 2 + 0.004 + ((k * 7) % 27) * 0.0025;
    part(g, pin, F.silver, [x, drum.y + Math.cos(a) * drum.r, drum.z + Math.sin(a) * drum.r]);
  }
  slab(g, 0.07, 0.012, 0.012, [0, bed, 0.026], F.brass);
  for (let k = 0; k < 14; k++) {
    slab(g, 0.0035, 0.0015, 0.02 - (k % 5) * 0.001, [-0.032 + k * 0.0049, bed + 0.01, 0.012], F.silver);
  }
  // (the lid, hinged along the back wall's top and swung back past upright, red velvet inside)
  const hinge = new Node();
  hinge.position.set(0, BOX.top, -BOX.d / 2);
  hinge.rotation.x = -LID.open;
  g.add(hinge);
  // (its walnut from the hinge's line, the velvet lining its inner face, laid a hair into the wood)
  slab(hinge, BOX.w + 0.004, LID.h, BOX.d + 0.004, [0, 0, BOX.d / 2], F.walnut);
  slab(hinge, BOX.w - 0.016, 0.003, BOX.d - 0.016, [0, -0.002, BOX.d / 2], F.velvetRed);
  // (the winding key out of the right wall: its shaft, and a bow of two brass loops)
  part(g, shapes.cylinder(0.002, 0.002, 0.012, 6).rotateZ(Math.PI / 2), F.brass, [BOX.w / 2 + 0.006, 0.045, 0]);
  for (const sz of [-1, 1]) {
    part(g, shapes.torus(0.006, 0.0018, 6, 14).rotateY(Math.PI / 2), F.brass, [BOX.w / 2 + 0.013, 0.045, sz * 0.006]);
  }
}
