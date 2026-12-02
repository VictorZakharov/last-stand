// The Marble Bust (data/decor.ts, a grand piece): a marble bust of a bearded elder, his hair swept back from a high brow, a
// fold of toga over one shoulder, on a turned socle of marble and a stepped plinth of dark slate edged in brass.
import { Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { fineMats, part, slab, turned } from '../decorKit';
import type { Mats } from '../rooms';

export function model(root: Node, M: Mats): void {
  // (built a little large and brought to the pieces' height)
  const g = new Node();
  g.scale.setScalar(0.82);
  root.add(g);
  void M;
  const F = fineMats();
  // (the plinth: a stepped block of slate with a brass inlay line, a marble cap)
  slab(g, 0.22, 0.02, 0.2, [0, 0, 0], F.slate);
  slab(g, 0.19, 0.06, 0.17, [0, 0.02, 0], F.slate);
  part(g, shapes.box(0.194, 0.004, 0.174), F.brass, [0, 0.062, 0]);
  slab(g, 0.2, 0.014, 0.18, [0, 0.08, 0], F.marble);
  // (the socle: a turned marble stem flaring to the bust's chest)
  part(g, turned([[0, 0.094], [0.06, 0.094], [0.056, 0.104], [0.036, 0.116], [0.03, 0.14], [0.042, 0.16], [0, 0.16]], 24), F.marble);
  // (the chest and shoulders: broad, cut off square below the collar bone, a shallow chest)
  part(g, shapes.sphere(1, 24, 14).scale(0.105, 0.075, 0.062), F.marble, [0, 0.2, 0]);
  part(g, shapes.box(0.2, 0.05, 0.1), F.marble, [0, 0.168, 0]);
  // (a fold of toga over the left shoulder and across the chest: a thick band on a slant, its edge a thin ridge)
  part(g, shapes.cylinder(0.026, 0.026, 0.19, 12).scale(1, 1, 0.55), F.marble, [0.012, 0.205, 0.045], [0, 0, 1.0]);
  part(g, shapes.torus(0.05, 0.007, 6, 16, Math.PI), F.marble, [-0.05, 0.19, 0.052], [0, 0, 3.4]);
  // (the neck and the head: a tall skull, a high brow, the cheeks and jaw)
  part(g, shapes.cylinder(0.026, 0.034, 0.045, 16), F.marble, [0, 0.245, 0.002]);
  part(g, shapes.sphere(1, 28, 20).scale(0.052, 0.068, 0.058), F.marble, [0, 0.305, 0]);
  part(g, shapes.sphere(1, 16, 10).scale(0.046, 0.036, 0.044), F.marble, [0, 0.278, 0.012]);
  // (the face: brow ridge over deep eyes, a straight nose, cheekbones, the mouth hidden in the beard, ears)
  part(g, shapes.box(0.082, 0.012, 0.016), F.marble, [0, 0.312, 0.052]);
  for (const s of [-1, 1]) {
    part(g, shapes.sphere(1, 10, 8).scale(0.011, 0.007, 0.006), F.slate, [s * 0.02, 0.304, 0.056]);
    part(g, shapes.sphere(1, 10, 8).scale(0.012, 0.01, 0.01), F.marble, [s * 0.026, 0.288, 0.05]);
    part(g, shapes.sphere(1, 10, 8).scale(0.008, 0.016, 0.01), F.marble, [s * 0.053, 0.295, -0.002]);
  }
  part(g, shapes.cone(0.012, 0.04, 4).scale(1, 1, 0.8), F.marble, [0, 0.292, 0.06], [0.2, 0, 0]);
  part(g, shapes.sphere(1, 10, 8).scale(0.016, 0.008, 0.01), F.marble, [0, 0.268, 0.056]);
  // (the beard: a thick wedge from the cheeks to a point at the chest, in three fluted locks; the moustache over it)
  part(g, shapes.sphere(1, 18, 12).scale(0.04, 0.052, 0.034), F.marble, [0, 0.252, 0.034]);
  for (const x of [-0.022, 0, 0.022]) {
    part(g, shapes.cone(0.014, 0.05, 6), F.marble, [x, 0.215, 0.05], [Math.PI + 0.12, x * 6, 0]);
  }
  part(g, shapes.capsule(0.006, 0.05, 4, 8).rotateZ(Math.PI / 2), F.marble, [0, 0.272, 0.062]);
  // (the hair swept back over the skull in waves: a cap, and rolls of locks behind each ear and across the crown)
  part(g, shapes.sphere(1, 24, 12, 0, Math.PI * 2, 0, 1.2).scale(0.056, 0.06, 0.063), F.marble, [0, 0.318, -0.006], [-0.3, 0, 0]);
  for (let k = 0; k < 5; k++) {
    part(g, shapes.torus(0.05 - k * 0.003, 0.006, 6, 20, Math.PI * 0.9), F.marble, [0, 0.318 + k * 0.01, -0.012 - k * 0.002],
      [0.9 - k * 0.15, 0, Math.PI * 0.55]);
  }
  for (const s of [-1, 1]) part(g, shapes.sphere(1, 12, 8).scale(0.016, 0.03, 0.02), F.marble, [s * 0.046, 0.28, -0.02]);
}
