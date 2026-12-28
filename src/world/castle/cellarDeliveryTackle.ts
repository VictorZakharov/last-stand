// The cradle carries the two drawer cords. A separate, smaller spool
// raises the return weight as the shelf slides out.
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
  pole(wheel, V(-0.042, 0, 0), V(0.068, 0, 0), drum - 0.005, mats.iron, 16);
  for (const x of [0.025, 0.068]) {
    pole(wheel, V(x, 0, 0), V(x + 0.007, 0, 0), 0.039, mats.copper);
  }
  pole(weight, V(0, -0.086, 0), V(0, -0.016, 0), 0.035, mats.cast);
  for (const y of [-0.01, -0.083]) pole(weight, V(0, y, 0), V(0, y - 0.009, 0), 0.04, mats.copper);
  const rope = add(node, cylinder(0.006, 0.006, 1, 6), mats.sack, 0.533, 0, -drum);
  keepApart(rope);
  // Keep the inner ends on a spindle spanning the two fixed runners.
  // It travels vertically with the cradle. Ending the cords at the
  // outer sheaves left both cleats disconnected on the way up.
  const cradle = tray.parent!, feed = -0.21;
  pole(cradle, V(feed, -0.105, -0.44), V(feed, -0.105, 0.44), 0.009, mats.timber, 12);
  const pulls = [-1, 1].map(s => {
    const z = s * 0.31;
    // The passing shutter lip clears the low bracket. The axle stands
    // between two cheeks with room for the guide to turn on it.
    board(node, 0.158, 0.029, 0.054, 0.478, 0.645, z, mats.iron);
    for (const e of [-1, 1]) {
      board(node, 0.074, 0.036, 0.007, 0.52, 0.674, z + 0.025 * e, mats.iron);
      pole(cradle, V(feed, -0.105, z + 0.018 * e), V(feed, -0.105, z + 0.024 * e), 0.013, mats.copper);
    }
    pole(node, V(0.531, 0.702, z - 0.032), V(0.531, 0.702, z + 0.032), 0.006, mats.copper);
    pole(node, V(0.531, 0.702, z - 0.019), V(0.531, 0.702, z + 0.019), 0.028, mats.beams, 16);
    board(tray, 0.035, 0.048, 0.046, 0.218, -0.094, z, mats.iron);
    const line = add(cradle, cylinder(0.006, 0.006, 1, 8).rotateZ(Math.PI / 2), mats.sack, 0, -0.09, z);
    line.name = 'shelf draw cord';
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
    const reach = extension + 0.218 - feed;
    for (const line of pulls) {
      line.position.x = feed + reach / 2;
      line.scale.x = reach;
    }
  };
}
