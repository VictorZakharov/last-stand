// The Ornate Dagger (data/decor.ts): a gilt-hilted dagger and its scabbard on a green velvet board in a walnut stand: a
// double-edged blade with a raised fuller and bevelled edges, a curved gold crossguard ending in balls, a wire-wrapped grip,
// a garnet pommel in a gold setting; beside it the scabbard of black leather with a gold locket, a gold chape and a ring.
// The board slants back on its two forked feet.
import { Node, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { fineMats, part, ring, setStone, slab } from '../decorKit';
import type { Mats } from '../rooms';

/** the board's length, breadth, its tilt (rad) and the stand's height at its back */
const BOARD = { long: 0.28, wide: 0.17, tilt: 0.42 };

export function model(g: Node, M: Mats): void {
  void M;
  const F = fineMats();
  // (the stand: a base slab, two forked feet, the board on them tilted toward the viewer, a brass lip along its foot)
  slab(g, 0.29, 0.012, 0.19, [0, 0, 0], F.walnut);
  for (const s of [-1, 1]) {
    slab(g, 0.016, 0.07, 0.016, [s * 0.12, 0.012, -0.06], F.walnut);
    slab(g, 0.016, 0.026, 0.016, [s * 0.12, 0.012, 0.06], F.walnut);
  }
  const board = new Node();
  board.position.set(0, 0.062, 0);
  board.rotation.z = 0;
  board.rotation.x = BOARD.tilt;
  g.add(board);
  part(board, shapes.box(BOARD.long, 0.012, BOARD.wide), F.walnut, [0, 0, 0]);
  part(board, shapes.box(BOARD.long - 0.016, 0.005, BOARD.wide - 0.016), F.velvetGreen, [0, 0.008, 0]);
  part(board, shapes.box(BOARD.long, 0.01, 0.006), F.brass, [0, 0.004, BOARD.wide / 2]);
  // (the dagger on the board, hilt to the left, point to the right, its face up; laid in the board's frame)
  const knife = new Node();
  knife.position.set(0, 0.012, -0.04);
  board.add(knife);
  const blade = 0.17;
  const bladeX = 0.02;
  part(knife, shapes.box(blade, 0.003, 0.03), F.steel, [bladeX + blade / 2, 0.0035, 0]);
  part(knife, shapes.cone(0.015, 0.03, 4).rotateZ(-Math.PI / 2).scale(1, 1, 0.1), F.steel, [bladeX + blade + 0.015, 0.0035, 0]);
  part(knife, shapes.box(blade - 0.01, 0.0042, 0.008), F.steel, [bladeX + blade / 2 - 0.005, 0.0055, 0]);
  part(knife, shapes.box(blade - 0.02, 0.002, 0.003), F.ebony, [bladeX + blade / 2 - 0.01, 0.0072, 0]);
  for (const s of [-1, 1]) part(knife, shapes.box(blade - 0.02, 0.0014, 0.004), F.silver, [bladeX + blade / 2, 0.0054, s * 0.0135]);
  // (the guard: a curved bar with a ball at each end, a gilt langet down the blade)
  part(knife, shapes.box(0.012, 0.0095, 0.084), F.gold, [bladeX - 0.006, 0.006, 0]);
  for (const s of [-1, 1]) part(knife, shapes.box(0.012, 0.0095, 0.03), F.gold, [bladeX - 0.01, 0.006, s * 0.034], [0, s * 0.35, 0]);
  for (const s of [-1, 1]) part(knife, shapes.sphere(0.0085, 10, 8), F.gold, [bladeX - 0.008, 0.006, s * 0.042]);
  part(knife, shapes.box(0.03, 0.004, 0.012), F.gold, [bladeX + 0.014, 0.0045, 0]);
  // (the grip: a rod wrapped in gold wire, with a swell, ring-bound; the pommel with the garnet)
  part(knife, shapes.cylinder(0.0085, 0.0085, 0.07, 12).rotateZ(Math.PI / 2), F.leather, [-0.022, 0.0065, 0]);
  for (let k = 0; k < 12; k++) {
    part(knife, shapes.torus(0.0088, 0.0012, 5, 12).rotateY(Math.PI / 2), F.gold, [-0.052 + k * 0.0055, 0.0065, 0]);
  }
  part(knife, shapes.sphere(0.0125, 12, 8), F.gold, [-0.022, 0.0065, 0]);
  part(knife, shapes.sphere(0.014, 12, 8).scale(1.2, 1, 1), F.gold, [-0.064, 0.0065, 0]);
  setStone(knife, 0.0085, new Vec3(-0.0775, 0.0065, 0), new Vec3(-1, 0, 0), F.garnet, F.gold);
  // (the scabbard beside it: black leather with a gold locket, a belt ring and a chape, its mouth toward the hilt)
  const sheath = new Node();
  sheath.position.set(0, 0.012, 0.04);
  board.add(sheath);
  part(sheath, shapes.box(0.2, 0.011, 0.028), F.ebony, [0.1 + 0.0, 0.0085, 0]);
  part(sheath, shapes.cone(0.014, 0.05, 4).rotateZ(-Math.PI / 2).scale(1, 0.4, 1), F.ebony, [0.225, 0.0085, 0]);
  part(sheath, shapes.box(0.036, 0.0128, 0.0305), F.gold, [0.032, 0.0088, 0]);
  part(sheath, shapes.box(0.03, 0.0128, 0.0305), F.gold, [0.215, 0.0088, 0]);
  part(sheath, shapes.cone(0.013, 0.036, 4).rotateZ(-Math.PI / 2).scale(1, 0.4, 1), F.gold, [0.246, 0.0088, 0]);
  ring(sheath, 0.01, 0.0014, F.gold, [0.0, 0.0125, 0.0], [0, 0]);
  part(sheath, shapes.torus(0.008, 0.0016, 5, 12).rotateX(Math.PI / 2), F.gold, [0.12, 0.014, 0.0]);
  part(sheath, shapes.box(0.02, 0.0125, 0.0305), F.gold, [0.12, 0.0088, 0]);
  knife.position.x = -0.05;
  sheath.position.x = -0.105;
  knife.scale.setScalar(0.78);
  sheath.scale.setScalar(0.78);
}
