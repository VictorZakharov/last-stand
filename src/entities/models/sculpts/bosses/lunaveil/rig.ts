// The wing roots pivot behind the shoulder ruff. The two breast plates part at the collar.
import { Node } from '../../../../../engine/api/index.ts';
import * as shapes from '../../../../../engine/api/shapes/index.ts';
import { joint } from '../../../rig';

export function mothRig() {
  const root = new Node(), body = joint(root, 0, 2.1), head = joint(body, 0, 0.36, 0.27);
  const heart = joint(body, 0, -0.22, 0.49), tail = joint(body, 0, -0.46, -0.09);
  const sides = [1, -1].map(s => ({
    s, upper: joint(body, s * 0.22, 0.19, -0.14), lower: joint(body, s * 0.24, 0.08, -0.21),
    feeler: joint(head, s * 0.19, 0.22, 0.04), plate: joint(body, s * 0.27, 0.06, 0.47),
    claws: joint(body, s * 0.37, -0.11, 0.05),
  }));
  // The dedicated fight keeps the central mass for aim tests, without any of the display geometry.
  const stand = () => [
    { on: body, geometry: shapes.sphere(1, 12, 8).scale(0.54, 0.73, 0.53) },
    { on: head, geometry: shapes.sphere(0.4, 12, 8) },
    { on: tail, geometry: shapes.sphere(1, 12, 8).scale(0.33, 0.52, 0.33).translate(0, -0.4, -0.2) },
  ];
  return { root, body, head, heart, tail, sides, stand };
}
export type MothRig = ReturnType<typeof mothRig>;
