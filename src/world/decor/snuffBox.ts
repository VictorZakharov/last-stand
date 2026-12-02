// The Silver Snuff Box (data/decor.ts): a round silver box with a gold band, its lid swung open on its hinge and set
// with a garnet, standing on a little green velvet pad.
import { Node, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { fineMats, part, setStone, slab } from '../decorKit';
import type { Mats } from '../rooms';

/** the pad (m), the box's radius and height, the lid's thickness, how far it swings open (rad) */
const PAD = { w: 0.13, h: 0.006, d: 0.12 };
const BOX = { r: 0.045, high: 0.022, lid: 0.012, open: 1.1 };

export function model(g: Node, M: Mats): void {
  void M;
  const F = fineMats();
  slab(g, PAD.w, PAD.h, PAD.d, [0, 0, 0], F.velvetGreen);
  const disc = (r: number, h: number): ReturnType<typeof shapes.cylinder> => shapes.cylinder(r, r, h, 32);
  part(g, disc(BOX.r, BOX.high), F.silver, [0, PAD.h + BOX.high / 2, 0]);
  part(g, shapes.torus(BOX.r, 0.0025, 6, 32).rotateX(Math.PI / 2), F.gold, [0, PAD.h + BOX.high * 0.6, 0]);
  part(g, disc(BOX.r - 0.004, 0.002), F.wax, [0, PAD.h + BOX.high, 0]);
  // (the lid, hinged along the box's back top edge and swung up and back, a garnet set on its face)
  const hinge = new Node();
  hinge.position.set(0, PAD.h + BOX.high, -BOX.r);
  hinge.rotation.x = -BOX.open;
  g.add(hinge);
  part(hinge, disc(BOX.r, BOX.lid), F.silver, [0, BOX.lid / 2 - 0.002, BOX.r]);
  setStone(hinge, 0.0075, new Vec3(0, BOX.lid + 0.001, BOX.r), new Vec3(0, 1, 0), F.garnet, F.gold);
  part(hinge, shapes.torus(BOX.r - 0.006, 0.002, 6, 32).rotateX(Math.PI / 2), F.gold, [0, BOX.lid - 0.003, BOX.r]);
}
