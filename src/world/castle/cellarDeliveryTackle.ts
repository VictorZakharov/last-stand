// A take-up drum shared by the two drawer cords. Its smaller spool raises
// the return weight as the shelf slides out, then draws the runners home.
import { Node, Vec3 } from '../../engine/api/index.ts';
import { cylinder, torus } from '../../engine/api/shapes/index.ts';
import { keepApart, mergeRoom } from '../rooms';
import { board, framed } from './joinery';
import { add, pole } from './kit';
import type { CastleMats } from './mats';

const V = (x: number, y: number, z: number) => new Vec3(x, y, z);

/** Exposed gearing at the foot of each serving hatch. All cord lengths
 * and the wheel angle use the actual travel of the extended pallet. */
export function tackle(node: Node, tray: Node, mats: CastleMats) {
  const high = 0.505, radius = 0.113, drum = 0.03;
  const wheel = framed(node, 0.473, high, 0);
  wheel.name = 'shelf windlass';
  const weight = framed(node, 0.533, 0, -drum);
  weight.name = 'shelf return weight';
  pole(node, V(0.38, high, 0), V(0.55, high, 0), 0.016, mats.iron);
  add(wheel, torus(radius, 0.016, 6, 20).rotateY(Math.PI / 2), mats.beams);
  for (let i = 0; i < 4; i++) {
    const part = framed(wheel, 0, 0, 0);
    part.rotation.x = Math.PI * i / 4;
    board(part, 0.021, 0.016, radius * 2, 0, -0.008, 0, mats.timber);
  }
  pole(wheel, V(-0.042, 0, 0), V(0.068, 0, 0), drum, mats.iron);
  for (const x of [0.025, 0.068]) {
    pole(wheel, V(x, 0, 0), V(x + 0.007, 0, 0), 0.039, mats.copper);
  }
  pole(weight, V(0, -0.086, 0), V(0, -0.016, 0), 0.035, mats.cast);
  for (const y of [-0.01, -0.083]) pole(weight, V(0, y, 0), V(0, y - 0.009, 0), 0.04, mats.copper);
  const rope = add(node, cylinder(0.006, 0.006, 1, 6), mats.sack, 0.533, 0, -drum);
  keepApart(rope);
  const pulls = [-1, 1].map(s => {
    const z = s * 0.31;
    // Step down the bracket behind the sheave for the passing shutter lip.
    board(node, 0.158, 0.029, 0.054, 0.478, 0.645, z, mats.iron);
    board(node, 0.074, 0.036, 0.054, 0.52, 0.674, z, mats.iron);
    pole(node, V(0.531, 0.702, z - 0.021), V(0.531, 0.702, z + 0.021), 0.03, mats.beams);
    board(tray, 0.035, 0.048, 0.046, 0.218, -0.094, z, mats.iron);
    const line = add(node, cylinder(0.006, 0.006, 1, 6).rotateZ(Math.PI / 2), mats.sack, 0, 0.736, z);
    keepApart(line);
    return line;
  });
  for (const part of [wheel, weight]) {
    mergeRoom(part);
    keepApart(part);
  }
  return (extension: number) => {
    wheel.rotation.x = extension / radius;
    weight.position.y = 0.132 + wheel.rotation.x * drum;
    rope.scale.y = high - weight.position.y + 0.01;
    rope.position.y = high - rope.scale.y / 2;
    const reach = extension + 0.218 - 0.531;
    for (const line of pulls) {
      line.visible = reach > 0;
      line.position.x = 0.531 + reach / 2;
      line.scale.x = Math.max(0.001, reach);
    }
  };
}
