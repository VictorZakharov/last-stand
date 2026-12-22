// The long thin shapes of a creature's body (form/bodyForm.ts): a tube through many points (a root, a rib, a vein, a
// cord), and the smooth curve its points are taken along.
import { Box3, Vec3, type Vec3Tuple } from '../../../engine/api/index.ts';
import { clamp } from '../../../util.ts';
import type { Shape } from '../sdf';

/** A span of a tube: from its first point, `way` on to its second, its radius going from `from` by `more`. */
interface Span {
  ax: number; ay: number; az: number;
  wx: number; wy: number; wz: number;
  /** one over the span's length squared */
  over: number;
  from: number;
  more: number;
}

/** A shape grown outwards by `by` m. */
export function grown(shape: Shape, by: number): Shape {
  if (by === 0) return shape;
  return {
    distance: (x, y, z) => shape.distance(x, y, z) - by,
    centre: shape.centre,
    radius: shape.radius + by,
    near: shape.near && ((x, y, z, reach) => {
      const near = shape.near!(x, y, z, reach + by);
      return near && grown(near, by);
    }),
  };
}

/** How far (x, y, z) is from the middle line of `span`, squared. */
function offLine(span: Span, x: number, y: number, z: number): number {
  const px = x - span.ax;
  const py = y - span.ay;
  const pz = z - span.az;
  const t = clamp((px * span.wx + py * span.wy + pz * span.wz) * span.over, 0, 1);
  const dx = px - span.wx * t;
  const dy = py - span.wy * t;
  const dz = pz - span.wz * t;
  return dx * dx + dy * dy + dz * dz;
}

/** The tube of `spans`, held by the sphere of the whole one. */
function tubeOf(spans: Span[], centre: Vec3Tuple, radius: number): Shape {
  return {
    distance: (x, y, z) => {
      let nearest = Infinity;
      for (let i = 0; i < spans.length; i++) {
        const { ax, ay, az, wx, wy, wz, over, from, more } = spans[i];
        const px = x - ax;
        const py = y - ay;
        const pz = z - az;
        const along = (px * wx + py * wy + pz * wz) * over;
        const t = along < 0 ? 0 : along > 1 ? 1 : along;
        const dx = px - wx * t;
        const dy = py - wy * t;
        const dz = pz - wz * t;
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz) - from - more * t;
        if (d < nearest) nearest = d;
      }
      return nearest;
    },
    centre,
    radius,
    // (a root of sixty spans asked of all of them at every point near its sphere was a third of the sculpting's time)
    near: (x, y, z, reach) => {
      const kept = spans.filter((span) => {
        const out = reach + Math.max(span.from, span.from + span.more);
        return out > 0 && offLine(span, x, y, z) <= out * out;
      });
      return kept.length ? tubeOf(kept, centre, radius) : null;
    },
  };
}

/** A tube through `points`, its radius going through `radii` (one a point, or two: the first's to the last's). */
export function strand(points: Vec3Tuple[], radii: number[]): Shape {
  const last = points.length - 1;
  const radiusAt = (i: number): number => (
    radii.length === points.length ? radii[i] : radii[0] + (radii[radii.length - 1] - radii[0]) * (i / last)
  );
  const spans = points.slice(0, last).map((a, i): Span => {
    const b = points[i + 1];
    const [wx, wy, wz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const from = radiusAt(i);
    return {
      ax: a[0], ay: a[1], az: a[2], wx, wy, wz, over: 1 / Math.max(1e-12, wx * wx + wy * wy + wz * wz),
      from, more: radiusAt(i + 1) - from,
    };
  });
  const box = new Box3().setFromPoints(points.map((p) => new Vec3(...p)));
  const centre = box.getCenter(new Vec3());
  const reach = Math.max(...points.map((p, i) => centre.distanceTo(new Vec3(...p)) + radiusAt(i)));
  return tubeOf(spans, centre.toArray(), reach);
}

/** The points of a smooth curve through `points`, `per` to each span (Catmull-Rom). */
export function smoothed(points: Vec3Tuple[], per: number): Vec3Tuple[] {
  const out: Vec3Tuple[] = [];
  const at = (i: number): Vec3Tuple => points[clamp(i, 0, points.length - 1)];
  for (let span = 0; span < points.length - 1; span++) {
    const [a, b, c, d] = [at(span - 1), at(span), at(span + 1), at(span + 2)];
    for (let step = 0; step < per; step++) {
      const t = step / per;
      out.push([0, 1, 2].map((axis) => 0.5 * (2 * b[axis] + (c[axis] - a[axis]) * t
        + (2 * a[axis] - 5 * b[axis] + 4 * c[axis] - d[axis]) * t * t
        + (3 * b[axis] - a[axis] - 3 * c[axis] + d[axis]) * t * t * t)) as Vec3Tuple);
    }
  }
  out.push(points[points.length - 1]);
  return out;
}
