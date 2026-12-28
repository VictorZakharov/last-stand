// The drover tests a rolled leather keeper. His fist lifts its middle,
// taking up slack on either side without stretching either end.
import { Vec3, type SkinnedMesh } from '../../engine/api/index.ts';
import { tugFit } from '../../entities/models/donkeyHitch.ts';

// Let the outside foreleg pass the heavier cart's splayed iron ends.
export const CART_TUGS = tugFit(0.35);

/** Follow a point on a fitting by the skin weights of a vertex on that
 * fitting. The hanger, eye and ring each have uniform weights of their own. */
export function saddlePoint(mesh: SkinnedMesh, at: Vec3, sample = at) {
  const points = mesh.geometry.attributes.position;
  const v = new Vec3();
  let vertex = 0, nearest = Infinity;
  for (let k = 0; k < points.count; k++) {
    const dist = v.fromBufferAttribute(points, k).distanceToSquared(sample);
    if (dist < nearest) {
      vertex = k;
      nearest = dist;
    }
  }
  return (to: Vec3) => mesh.localToWorld(mesh.applyBoneTransform(vertex, to.copy(at)));
}


export function keeperEnd(at: Vec3, front: boolean, pull: number): Vec3 {
  return at.set(CART_TUGS.x + 0.02 + 0.041 * pull, 0.14 + 0.029 * pull, front ? 0.196 : 0.044);
}

/** Four equal lengths of leather tracing an arc. The two inner pieces
 * meet the chord at angle a, the outer ones at 3a. Hence the span divided
 * by the length is (cos(a)+cos(3a))/2 = 2c³-c. Solve from straight (c=1).
 * The way the strap buckles is in the animal's frame, even on the ramp. */
export function keeperArc(length: number) {
  const points = Array.from({ length: 5 }, () => new Vec3());
  const along = new Vec3(), out = new Vec3();
  return (start: Vec3, end: Vec3, way: Vec3) => {
    const span = along.subVectors(end, start).length();
    along.normalize();
    out.copy(way).addScaledVector(along, -way.dot(along)).normalize();
    const ratio = Math.min(span / length, 1);
    let c = 1;
    for (let i = 0; i < 4; i++) c -= (2 * c * c * c - c - ratio) / (6 * c * c - 1);
    const s = Math.sqrt(1 - c * c), link = length / 4;
    const rise = s * (4 * c * c - 1) * link; // sin(3a)
    const run = span / 2 - c * link;
    points[0].copy(start);
    points[1].copy(start).addScaledVector(along, run).addScaledVector(out, rise);
    points[2].copy(start).lerp(end, 0.5).addScaledVector(out, rise + s * link);
    points[3].copy(end).addScaledVector(along, -run).addScaledVector(out, rise);
    points[4].copy(end);
    return points;
  };
}
