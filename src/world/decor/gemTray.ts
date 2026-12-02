// The Tray of Cut Gems (data/decor.ts; one of the goods on Odo's display table, from play: "its items should be buyable
// curios too"): a walnut box on four bun feet, brass caps at its corners and a brass escutcheon at its front, its floor a
// bed of green velvet with six hollows, a cut stone sitting in each, its lid open on two brass hinges behind, lined in
// the same velvet with a gilt line round it.
import { Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { fineMats, gemCut, part, slab } from '../decorKit';
import type { Mats } from '../rooms';

/** the box's breadth, depth and its walls' height over its floor, their thickness, the feet's height (m) */
const BOX = { w: 0.24, d: 0.16, high: 0.042, wall: 0.009, foot: 0.008 };
/** the velvet bed's top over the box's foot */
const BED = BOX.foot + 0.008 + 0.012;

export function model(g: Node, M: Mats): void {
  void M;
  const F = fineMats();
  const { w, d, high, wall, foot } = BOX;
  // (four bun feet, then the bottom board, the four walls standing on it and a moulding round the top)
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    part(g, shapes.sphere(0.009, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI).scale(1, 0.9, 1), F.brass,
      [sx * (w / 2 - 0.016), foot, sz * (d / 2 - 0.016)]);
  }
  slab(g, w, 0.008, d, [0, foot, 0], F.walnut);
  const floor = foot + 0.008;
  slab(g, w, high, wall, [0, floor, d / 2 - wall / 2], F.walnut);
  slab(g, w, high, wall, [0, floor, -d / 2 + wall / 2], F.walnut);
  for (const sx of [-1, 1]) slab(g, wall, high, d - wall * 2, [sx * (w / 2 - wall / 2), floor, 0], F.walnut);
  const rim = floor + high;
  // (a rounded brass bead round the walls' top, standing a hair proud of their faces)
  for (const sz of [-1, 1]) {
    part(g, shapes.cylinder(0.0022, 0.0022, w + 0.003, 8).rotateZ(Math.PI / 2), F.brass, [0, rim, sz * (d / 2 + 0.0005)]);
  }
  for (const sx of [-1, 1]) {
    part(g, shapes.cylinder(0.0022, 0.0022, d + 0.003, 8).rotateX(Math.PI / 2), F.brass, [sx * (w / 2 + 0.0005), rim, 0]);
  }
  // (brass caps over the four corners, each wrapping the corner a few mm proud, two nail heads on each)
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = sx * (w / 2 - 0.009), z = sz * (d / 2 - 0.009);
    slab(g, 0.022, 0.016, 0.022, [x, rim - 0.0155, z], F.brass);
    for (const y of [rim - 0.006, rim - 0.012]) {
      part(g, shapes.sphere(0.0015, 6, 4), F.gold, [sx * (w / 2 + 0.002), y, z - sz * 0.004]);
    }
  }
  // (the escutcheon at the front: a little brass plate with a keyhole, and a hasp over it from the lid's edge)
  part(g, shapes.box(0.026, 0.02, 0.002), F.brass, [0, floor + high * 0.55, d / 2 + 0.001]);
  part(g, shapes.cylinder(0.0022, 0.0022, 0.0025, 8).rotateX(Math.PI / 2), F.ebony, [0, floor + high * 0.6, d / 2 + 0.0019]);
  part(g, shapes.box(0.0014, 0.006, 0.0025), F.ebony, [0, floor + high * 0.48, d / 2 + 0.0019]);
  // (the velvet bed, and its six hollows: a darker ring of velvet round each, the stone sitting down in it)
  slab(g, w - wall * 2 + 0.002, 0.012, d - wall * 2 + 0.002, [0, floor, 0], F.velvetGreen);
  const stones = [F.ruby, F.sapphire, F.emerald, F.amber, F.amethyst, F.moonstone];
  stones.forEach((stone, i) => {
    const x = -0.068 + (i % 3) * 0.068, z = -0.03 + Math.floor(i / 3) * 0.062;
    part(g, shapes.torus(0.017, 0.0045, 8, 20).rotateX(Math.PI / 2), F.velvetGreen, [x, BED - 0.001, z]);
    const r = 0.0125 + (i % 2) * 0.002;
    part(g, gemCut(r), stone, [x, BED + r * 0.86 * 0.55, z], [-0.25, i * 0.7, 0]);
  });
  // (the lid, opened back on its hinges past upright: its board, its walls' rim and its velvet lining on its inside,
  // the face that comes toward the room as it opens; the hasp hanging from its front edge)
  const lid = new Node();
  lid.position.set(0, rim + 0.002, -d / 2);
  lid.rotation.x = -(Math.PI / 2 + 0.28);
  g.add(lid);
  slab(lid, w, 0.012, d, [0, 0, d / 2], F.walnut);
  slab(lid, w - 0.03, 0.003, d - 0.03, [0, 0.012, d / 2], F.walnut);
  part(lid, shapes.box(w - wall * 2, 0.004, d - wall * 2), F.velvetGreen, [0, -0.002, d / 2]);
  part(lid, shapes.box(w - wall * 2 - 0.012, 0.0012, 0.0016), F.gold, [0, -0.0046, d - wall - 0.007]);
  part(lid, shapes.box(w - wall * 2 - 0.012, 0.0012, 0.0016), F.gold, [0, -0.0046, wall + 0.007]);
  for (const sx of [-1, 1]) {
    part(lid, shapes.box(0.0016, 0.0012, d - wall * 2 - 0.012), F.gold, [sx * (w / 2 - wall - 0.007), -0.0046, d / 2]);
  }
  part(lid, shapes.box(0.012, 0.03, 0.0025), F.brass, [0, -0.013, d + 0.0015]);
  // (two hinges at the back: knuckles along the hinge's line)
  for (const sx of [-1, 1]) {
    part(g, shapes.cylinder(0.0035, 0.0035, 0.03, 10).rotateZ(Math.PI / 2), F.brass, [sx * 0.07, rim + 0.002, -d / 2 - 0.002]);
  }
}
