// Coordinates shared by the well fittings and the carrier. The well and yard
// are static. Brace the yoke under the taps until both streams have stopped.
import { PLACES, WATER_STOP } from '../../data/castle';
import { COURT, within } from '../../data/castlePlan';
import { Attribute, type Mesh, type Node, type Quat, Vec3 } from '../../engine/api/index.ts';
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
  return (phase: number, site = WASH, height = COURT + WASH.top) => {
    const front = clamp((phase - 0.2) / 0.133, 0, 1);
    const tail = clamp((phase - 0.525) / 0.133, 0, 1);
    if (front > tail) {
      root.worldToLocal(bucket.localToWorld(lip.set(0, 0.27, 0.155)));
      const hit = within(site, side * 0.585, 0);
      root.worldToLocal(end.set(hit.x, height, hit.z));
    }
    spill(lip, end, front, tail, (phase - 0.333) * 7);
  };
}

/** A circular jet swept along a falling arc. The leading and trailing edges
 * travel for the fall time rather than switching the whole stream on or off. */
function jet(root: Node, mats: CastleMats, name: string, radius: number) {
  const mesh = add(root, shapes.cylinder(0.021, 0.014, 1, 7, 12, true), mats.fallingWater);
  mesh.name = name;
  mesh.visible = mesh.castShadow = false;
  const { position } = mesh.geometry.attributes;
  const original = position.array.slice();
  const light = new Attribute(new Float32Array(position.count * 3), 3);
  mesh.geometry.setAttribute('color', light);
  const ring = add(root, shapes.torus(1, 0.036, 5, 20).rotateX(Math.PI / 2), mats.waterGlints);
  ring.castShadow = ring.visible = false;
  ring.name = name + ' ripple';
  const beads = Array.from({ length: 5 }, () => {
    const bead = add(root, shapes.sphere(0.005, 5, 4), mats.waterGlints);
    bead.castShadow = bead.visible = false;
    bead.name = name + ' spray';
    return bead;
  });
  return (from: Vec3, to: Vec3, front: number, tail: number, elapsed: number) => {
    mesh.visible = front > tail;
    ring.visible = mesh.visible && front === 1;
    if (ring.visible) {
      const u = elapsed - Math.floor(elapsed), r = 0.012 + radius * u;
      // The crest grows from the surface and sinks back under it before
      // restarting at the impact point, even when the tap shuts mid-cycle.
      const crest = Math.sin(Math.PI * u) * (1 - tail);
      ring.position.copy(to).y += 0.002 * crest - 0.0025;
      ring.scale.set(r, 0.06 + 0.072 * crest, r);
    }
    // Low ballistic splashes around the impact point, with a staggered return.
    for (let k = 0; k < beads.length; k++) {
      const bead = beads[k];
      const flight = elapsed - 0.18 * k;
      bead.visible = ring.visible && flight >= 0;
      if (!bead.visible) continue;
      const t = flight - Math.floor(flight);
      const angle = 2.4 * k + 1.73 * Math.floor(flight);
      const r = 0.013 + radius * 0.69 * t;
      bead.position.copy(to);
      bead.position.x += r * Math.sin(angle);
      bead.position.z += r * Math.cos(angle);
      bead.position.y += (0.11 + 0.014 * k) * t * (1 - t);
      bead.scale.setScalar(Math.max(0.001, (1 - tail) * Math.sin(Math.PI * t)));
      bead.scale.y *= 1 + Math.abs(1 - 2 * t);
    }
    if (!mesh.visible) return;
    mesh.position.copy(from);
    mesh.rotation.y = Math.atan2(to.x - from.x, to.z - from.z);
    const run = Math.hypot(to.x - from.x, to.z - from.z), drop = from.y - to.y;
    for (let i = 0; i < position.count; i++) {
      const u = tail + (front - tail) * (0.5 - original[i * 3 + 1]);
      const dy = drop * (0.28 + 1.44 * u);
      // Narrow as the water accelerates. Small moving changes in radius carry
      // highlights down the stream without steering it from side to side.
      const swell = 1 + 0.073 * Math.sin(u * 19 - elapsed * 4) + 0.046 * Math.sin(u * 31 - elapsed * 7);
      // Broken reflections of bright sky and dark cobbles follow the fall.
      // The two copies of the seam get the same tone, even on the tail.
      const a = Math.atan2(original[i * 3], original[i * 3 + 2]);
      const shine = Math.pow(Math.abs(Math.sin(a + 0.34 * Math.sin(u * 13 - elapsed * 3))), 10);
      const tone = 0.22 + shine * (1.9 + 0.78 * Math.sin(u * 21 - elapsed * 5));
      light.array.fill(tone, i * 3, i * 3 + 3);
      const r = swell * original[i * 3 + 2] / Math.hypot(run, dy);
      position.array[i * 3] = swell * original[i * 3];
      position.array[i * 3 + 1] = -drop * u * (0.28 + 0.72 * u) + r * run;
      position.array[i * 3 + 2] = run * u + r * dy;
    }
    light.needsUpdate = position.needsUpdate = true;
    mesh.geometry.computeVertexNormals();
  };
}

// The last drops run off the rim after the body of the stream has landed.
export const filled = (phase: number) => clamp((phase - 0.15) / 0.67, 0, 1);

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
