import { Node, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { TAU } from '../../util';
import { board, fine, framed } from './joinery';
import { add } from './kit';
import type { CastleMats } from './mats';
import { vessel } from './wares';

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);

/** A cart's wheel, its hub at the frame's middle, its face to +z. */
export function cartWheel(node: Node, mats: CastleMats, r: number): void {
  const spokes = 12;
  const rim = vessel(node, [[r - 0.085, -0.035], [r - 0.012, -0.035], [r - 0.012, 0.035], [r - 0.085, 0.035], [r - 0.085, -0.035]], 0, 0, 0, mats.timber, 32);
  rim.rotation.x = Math.PI / 2;
  const tyre = vessel(node, [[r - 0.012, -0.032], [r, -0.03], [r, 0.03], [r - 0.012, 0.032]], 0, 0, 0, mats.iron, 32);
  tyre.rotation.x = Math.PI / 2;
  const hub = vessel(node, [[0, -0.12], [0.06, -0.12], [0.075, -0.09], [0.1, -0.04], [0.1, 0.04], [0.075, 0.09], [0.062, 0.15], [0, 0.15]], 0, 0, 0, mats.timber, 12);
  hub.rotation.x = Math.PI / 2;
  for (const z of [-0.075, 0.075, 0.13]) fine(add(node, shapes.torus(z > 0.1 ? 0.066 : 0.082, 0.009, 5, 14), mats.iron, 0, 0, z));
  for (let k = 0; k < spokes; k++) {
    const angle = (TAU * k) / spokes;
    const out = V(Math.cos(angle), Math.sin(angle), 0);
    const spoke = vessel(node, [[0.024, 0], [0.026, (r - 0.16) * 0.3], [0.017, (r - 0.16) * 0.55], [0.022, r - 0.16]], out.x * 0.09, out.y * 0.09, 0, mats.planks, 6);
    spoke.quaternion.setFromUnitVectors(V(0, 1, 0), out);
    if (k % 2) fine(board(framedAt(node, angle), 0.012, 0.05, 0.078, r - 0.05, -0.025, 0, mats.iron, { ease: 0 }));
  }
}
/** A frame turned about z by `angle`, its x out along a spoke. */
function framedAt(node: Node, angle: number): Node {
  const frame = framed(node, 0, 0, 0);
  frame.rotation.z = angle;
  return frame;
}
