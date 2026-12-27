// Coordinates shared by the well fittings and the carrier. The well and yard
// are static, but the ends of the streams follow the two swinging buckets.
import { PLACES, WATER_STOP } from '../../data/castle';
import { COURT, within } from '../../data/castlePlan';
import { type Mesh, type Node, type Quat, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { clamp, smooth } from '../../util';
import { add } from './kit';
import type { CastleMats } from './mats';

export const SPOUT = { x: 1.14, y: 1.28, z: 0.585 };
const delivery = { x: WATER_STOP.at[0], z: WATER_STOP.at[1], turn: WATER_STOP.facing };
export const WASH = { ...within(delivery, 0, 0.71), top: 0.32, half: 0.94, depth: 0.225 };

/** Pull in the cord to roll a pail forward about its bail pins. Hold it
 * on its side until the tail of the stream reaches the trough. */
export function pourAngle(phase: number) {
  return 1.61 * smooth(clamp((phase - 0.045) / 0.53, 0, 1)) * smooth(clamp((0.99 - phase) / 0.29, 0, 1));
}

/** Intersect the level surface with the tapered staves. Once the low
 * lip goes under, the plane passes through that lip and the back of
 * the floor emerges. A rotated disc stuck out through the wood. */
export function pailSurface(water: Mesh) {
  const { position } = water.geometry.attributes;
  const original = position.array.slice();
  let pouring = false;
  return (fraction: number, angle: number, swing: Quat) => {
    const height = 0.016 + 0.204 * fraction;
    water.position.y = height;
    water.visible = fraction > 0.025 && angle < Math.PI / 2;
    if (!water.visible) return;
    if (angle < 0.002) {
      if (pouring) {
        position.array.set(original);
        position.needsUpdate = true;
        water.geometry.computeVertexNormals();
        pouring = false;
      }
      water.scale.setScalar(0.8 + 0.16 * fraction);
      water.quaternion.copy(swing).invert();
      return;
    }
    pouring = true;
    water.scale.setScalar(1);
    water.quaternion.copy(swing).invert();
    const slope = Math.tan(angle), lip = 0.143, taper = 0.12;
    const intercept = Math.min(height, 0.27 - slope * lip);
    const radius = lip + taper * (intercept - 0.27);
    const front = intercept < height ? lip : radius / (1 - taper * slope);
    const back = Math.max((0.016 - intercept) / slope, -radius / (1 + taper * slope));
    for (let i = 0; i < position.count; i++) {
      const unit = original[i * 3 + 2] / 0.142;
      const z = back + (front - back) * (0.5 + 0.5 * unit);
      const y = intercept + z * slope, r = lip + taper * (y - 0.27);
      const x = Math.sign(original[i * 3]) * Math.sqrt(Math.max(0, r * r - z * z));
      position.array[i * 3] = x;
      position.array[i * 3 + 1] = y - height;
      position.array[i * 3 + 2] = z;
    }
    position.needsUpdate = true;
    water.geometry.computeVertexNormals();
  };
}

export function emptyWater(root: Node, mats: CastleMats, side: number, bucket: Node) {
  const spill = jet(root, mats, 'bucket stream', 0.15);
  const lip = new Vec3(), end = new Vec3();
  const hit = within(WASH, side * 0.585, 0);
  return (phase: number) => {
    const front = clamp((phase - 0.2) / 0.133, 0, 1);
    const tail = clamp((phase - 0.525) / 0.133, 0, 1);
    if (front > tail) {
      root.worldToLocal(bucket.localToWorld(lip.set(0, 0.27, 0.155)));
      root.worldToLocal(end.set(hit.x, COURT + WASH.top, hit.z));
    }
    spill(lip, end, front, tail, (phase - 0.333) * 7);
  };
}

/** A circular jet swept along a falling arc. The leading and trailing edges
 * travel for the fall time rather than switching the whole stream on or off. */
function jet(root: Node, mats: CastleMats, name: string, radius: number) {
  const mesh = add(root, shapes.cylinder(0.017, 0.012, 1, 7, 12, true), mats.water);
  mesh.name = name;
  mesh.visible = mesh.castShadow = false;
  const { position } = mesh.geometry.attributes;
  const original = position.array.slice();
  const ring = add(root, shapes.torus(1, 0.035, 5, 20).rotateX(Math.PI / 2), mats.water);
  ring.castShadow = ring.visible = false;
  ring.name = name + ' ripple';
  return (from: Vec3, to: Vec3, front: number, tail: number, elapsed: number) => {
    mesh.visible = front > tail;
    ring.visible = mesh.visible && front === 1;
    if (ring.visible) {
      const u = elapsed - Math.floor(elapsed), r = 0.012 + radius * u;
      ring.position.copy(to);
      ring.scale.set(r, Math.max(0.001, Math.sin(Math.PI * u) * (1 - tail) * 0.16), r);
    }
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
  const pour = jet(root, mats, 'well stream', 0.056);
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
    pour(start, end, front, tail, (phase - 0.15) * 11);
  };
}
