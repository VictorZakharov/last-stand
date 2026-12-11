// Whether a point lies inside a closed shape given as its triangles' corners: the parity of a ray's crossings out of
// it. The ray goes a skewed way, so it never runs along an edge or through a corner two triangles share (a shape whose
// creased normals split its points still has every triangle, and those corners are exactly where an axis ray lands).
// Pure, so unit tested (`test/trialsInside.test.mjs`).

/** A shape's triangles: x, y, z of each corner, three corners a triangle. */
export type Triangles = ArrayLike<number>;

/** the ray's way out, skewed off every axis (unit) */
const RAY: readonly [number, number, number] = normalised([0.5377, 0.1823, 0.8233]);

/** `v` at length 1. */
function normalised(v: [number, number, number]): [number, number, number] {
  const len = Math.hypot(v[0], v[1], v[2]);
  return [v[0] / len, v[1] / len, v[2] / len];
}

/** Whether the ray from (x, y, z) along `RAY` crosses the triangle at corners `at` (Möller and Trumbore). */
function crosses(shape: Triangles, at: number, x: number, y: number, z: number): boolean {
  const ax = shape[at], ay = shape[at + 1], az = shape[at + 2];
  const e1x = shape[at + 3] - ax, e1y = shape[at + 4] - ay, e1z = shape[at + 5] - az;
  const e2x = shape[at + 6] - ax, e2y = shape[at + 7] - ay, e2z = shape[at + 8] - az;
  const px = RAY[1] * e2z - RAY[2] * e2y, py = RAY[2] * e2x - RAY[0] * e2z, pz = RAY[0] * e2y - RAY[1] * e2x;
  const det = e1x * px + e1y * py + e1z * pz;
  if (Math.abs(det) < 1e-12) return false;
  const tx = x - ax, ty = y - ay, tz = z - az;
  const u = (tx * px + ty * py + tz * pz) / det;
  if (u < 0 || u > 1) return false;
  const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x;
  const v = (RAY[0] * qx + RAY[1] * qy + RAY[2] * qz) / det;
  if (v < 0 || u + v > 1) return false;
  return (e2x * qx + e2y * qy + e2z * qz) / det > 0;
}

/** Whether (x, y, z) lies inside the closed shape `shape`. */
export function pointInside(shape: Triangles, x: number, y: number, z: number): boolean {
  let inside = false;
  for (let at = 0; at + 8 < shape.length; at += 9) {
    if (crosses(shape, at, x, y, z)) inside = !inside;
  }
  return inside;
}
