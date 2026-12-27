// Coordinates shared by the well fittings and the carrier. The well and yard
// are static, but the ends of the streams follow the two swinging buckets.
import { PLACES } from '../../data/castle';
import { COURT } from '../../data/castlePlan';
import { type Node, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { clamp, smooth } from '../../util';
import { add } from './kit';
import type { CastleMats } from './mats';

export const SPOUT = { x: 1.14, y: 1.28, z: 0.585 };

/** A circular jet swept along a falling arc. The leading and trailing edges
 * travel for the fall time rather than switching the whole stream on or off. */
export function jet(root: Node, mats: CastleMats, name: string) {
  const mesh = add(root, shapes.cylinder(0.017, 0.012, 1, 7, 12, true), mats.water);
  mesh.name = name;
  mesh.visible = mesh.castShadow = false;
  const { position } = mesh.geometry.attributes;
  const original = position.array.slice();
  return (from: Vec3, to: Vec3, front: number, tail: number) => {
    mesh.visible = front > tail;
    if (!mesh.visible) return;
    mesh.position.copy(from);
    mesh.rotation.y = Math.atan2(to.x - from.x, to.z - from.z);
    const run = Math.hypot(to.x - from.x, to.z - from.z), drop = from.y - to.y;
    for (let i = 0; i < position.count; i++) {
      const u = tail + (front - tail) * (0.5 - original[i * 3 + 1]);
      const dy = drop * (0.28 + 1.44 * u);
      const r = original[i * 3 + 2] / Math.hypot(run, dy);
      position.array[i * 3] = original[i * 3];
      position.array[i * 3 + 1] = -drop * u * (0.28 + 0.72 * u) + r * run;
      position.array[i * 3 + 2] = run * u + r * dy;
    }
    position.needsUpdate = true;
    mesh.geometry.computeVertexNormals();
  };
}

export const filled = (phase: number) => smooth(clamp((phase - 0.15) / 0.69, 0, 1));

export function drawWater(root: Node, mats: CastleMats, side: number, water: Node) {
  const pour = jet(root, mats, 'well stream');
  const start = new Vec3(), end = new Vec3();
  return (phase: number) => {
    // The falling water reaches the bottom first. Leave the bail and
    // the rope clear by landing slightly to the far side of the centre.
    const front = clamp((phase - 0.04) / 0.11, 0, 1);
    const tail = clamp((phase - 0.73) / 0.11, 0, 1);
    if (front > tail) {
      root.worldToLocal(start.set(PLACES.well.x + SPOUT.x, COURT + SPOUT.y, PLACES.well.z + side * SPOUT.z));
      root.worldToLocal(water.getWorldPosition(end));
      end.z -= 0.04;
    }
    pour(start, end, front, tail);
  };
}
