// The Brass Armillary (data/decor.ts): a little armillary sphere, three brass rings crossed at a golden bead, one level and
// two upright (one tilted, as the sky's is), held up on a turned brass stem over a round foot.
import { Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { fineMats, part, turned } from '../decorKit';
import type { Mats } from '../rooms';

/** the rings' radius and wire, and the height of their middle over the foot (m) */
const RING = { r: 0.07, wire: 0.0042 };
const MIDDLE = 0.15;

export function model(g: Node, M: Mats): void {
  void M;
  const F = fineMats();
  part(g, turned([[0, 0], [0.05, 0], [0.052, 0.006], [0.04, 0.014], [0.014, 0.024], [0.01, 0.07],
    [0.006, MIDDLE - RING.r + 0.006], [0, MIDDLE - RING.r + 0.006]], 24), F.brass);
  const ring = shapes.torus(RING.r, RING.wire, 8, 40);
  part(g, ring.clone().rotateX(Math.PI / 2), F.brass, [0, MIDDLE, 0]);
  part(g, ring.clone(), F.brass, [0, MIDDLE, 0], [0, 0.4, 0.41]);
  part(g, ring.clone().rotateY(Math.PI / 2), F.brass, [0, MIDDLE, 0], [0.41, 0, 0]);
  // (the axis through the bead, tipped with the rings' tilt, and the bead at the middle)
  const axis = new Node();
  axis.position.set(0, MIDDLE, 0);
  axis.rotation.z = 0.41;
  g.add(axis);
  part(axis, shapes.cylinder(0.0025, 0.0025, RING.r * 2.3, 6), F.gold);
  part(g, shapes.sphere(0.014, 14, 10), F.gold, [0, MIDDLE, 0]);
}
