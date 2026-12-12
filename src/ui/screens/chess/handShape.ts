// The Ghost's hand as one smooth shape (Kenneth, of the hand made of balls and tubes: "the hand is really the last thing
// here that I aint happy about"): its palm, wrist, thumb and fingers each a distance to its surface (a rounded box, cones
// rounded at their ends), blended into one another where they meet as flesh is, and the one surface where that distance
// is nothing found on a grid (surface nets: a vertex in each cell the surface passes through, a face across each edge it
// crosses) and lit by its slope. No joint shows as a part of its own: the knuckles are where a finger bends, no more.
// Made lying palm down along +z from the wrist (the origin), its back up (+y); each vertex knows the finger it's on, if
// any, and how far along it, so the fingers can curl as one with the rest (./ghostHand.ts).
import { Attribute, Geometry } from '../../../engine/api/index.ts';

type V3 = readonly [number, number, number];

/** a finger: its knuckle, how it fans out (rad, about +y) and droops at the knuckle (rad), its bones' lengths, how round
 *  at the root, and how it curls down at each joint at rest (an open hand reaching to take hold, its fingers curved) */
interface Finger { at: V3; yaw: number; droop: number; lens: readonly number[]; r: number; curls: readonly number[] }

/** index to little across +x to -x, the thumb last from the palm's side under the index finger */
export const FINGERS: readonly Finger[] = [
  { at: [0.024, 0.001, 0.061], yaw: 0.14, droop: 0, lens: [0.041, 0.025, 0.02], r: 0.0082, curls: [0.22, 0.3, 0.22] },
  { at: [0.0075, 0.0015, 0.064], yaw: 0.03, droop: 0, lens: [0.045, 0.028, 0.021], r: 0.0085, curls: [0.2, 0.3, 0.22] },
  { at: [-0.009, 0.001, 0.062], yaw: -0.08, droop: 0, lens: [0.042, 0.026, 0.02], r: 0.0081, curls: [0.22, 0.32, 0.22] },
  { at: [-0.024, 0, 0.056], yaw: -0.22, droop: 0.04, lens: [0.033, 0.021, 0.018], r: 0.0071, curls: [0.26, 0.34, 0.24] },
  { at: [0.03, -0.006, 0.016], yaw: 0.78, droop: 0.32, lens: [0.032, 0.026, 0.021], r: 0.0094, curls: [0.12, 0.22, 0.18] },
];

/** how far the parts blend into each other (m): the palm into the wrist and the thumb's pad, the fingers into the palm */
const BLEND = { body: 0.012, fingers: 0.0075 } as const;

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);

/** the smaller of two distances, blended over `k` (the joins rounded off) */
function smin(a: number, b: number, k: number): number {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}

/** distance from (x, y, z) to a cone rounded at its ends, `ra` round at `a` to `rb` at `b` */
function cone(x: number, y: number, z: number, a: V3, b: V3, ra: number, rb: number): number {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2];
  const qx = x - a[0], qy = y - a[1], qz = z - a[2];
  const h = clamp01((qx * bx + qy * by + qz * bz) / (bx * bx + by * by + bz * bz));
  return Math.hypot(qx - bx * h, qy - by * h, qz - bz * h) - (ra + (rb - ra) * h);
}

/** A finger's joints from its knuckle, bent as it rests. */
export function jointsOf(f: Finger): V3[] {
  const joints: V3[] = [f.at];
  let pitch = f.droop;
  const sy = Math.sin(f.yaw), cy = Math.cos(f.yaw);
  f.lens.forEach((len, i) => {
    pitch += f.curls[i];
    const p = joints[i];
    const fwd = Math.cos(pitch) * len;
    joints.push([p[0] + sy * fwd, p[1] - Math.sin(pitch) * len, p[2] + cy * fwd]);
  });
  return joints;
}

/** how much thicker the fingers are than their `r` (a ghost's hand reads better a little full) */
const THICK = 1.14;

/** each finger's bones: from joint to joint, how round at each end (tapering to its tip) */
const BONES = FINGERS.map((f) => {
  const j = jointsOf(f);
  return j.slice(1).map((b, i) => ({ a: j[i], b, ra: f.r * THICK * (1 - i * 0.12), rb: f.r * THICK * (1 - (i + 1) * 0.12) }));
});

/** distance to the palm, the wrist and the thumb's pad together */
function bodyAt(x: number, y: number, z: number): number {
  // (the palm: a rounded slab narrowing toward the wrist, a little thicker along its middle)
  const narrow = 0.8 + 0.2 * clamp01(z / 0.055);
  const px = Math.abs(x / narrow) - 0.022, py = Math.abs(y - 0.0005) - 0.002 * (1 - 0.5 * Math.abs(x) / 0.03),
    pz = Math.abs(z - 0.033) - 0.021;
  const palm = Math.hypot(Math.max(px, 0), Math.max(py, 0), Math.max(pz, 0)) + Math.min(Math.max(px, py, pz), 0) - 0.0105;
  // (the wrist, a little wider than it's thick, and the thumb's pad)
  const wrist = cone(x, y / 0.72, z, [0, 0.001, 0.008], [0, 0.003, -0.045], 0.019, 0.016);
  const pad = cone(x, y, z, [0.017, -0.003, 0.012], [0.028, -0.005, 0.024], 0.011, 0.009);
  return smin(smin(palm, wrist, BLEND.body), pad, BLEND.body);
}

/** distance to finger `i` */
function fingerAt(i: number, x: number, y: number, z: number): number {
  let d = Infinity;
  for (const s of BONES[i]) d = Math.min(d, cone(x, y, z, s.a, s.b, s.ra, s.rb));
  return d;
}

/** distance to the hand's surface (inside, less than nothing) */
export function handDistance(x: number, y: number, z: number): number {
  let fingers = Infinity;
  for (let i = 0; i < FINGERS.length; i++) fingers = Math.min(fingers, fingerAt(i, x, y, z));
  return smin(bodyAt(x, y, z), fingers, BLEND.fingers);
}

/** The hand made: its geometry (positions and normals), and for each vertex the finger it's on (-1: the palm, wrist
 *  or pad) and how much it bends with that finger at its knuckle (0 at the knuckle, 1 a little along). */
export interface HandShape { geometry: Geometry; finger: Int8Array; bend: Float32Array; tips: V3 }

/** The hand found on a grid `cell` apart (m). */
export function handShape(cell = 0.0028): HandShape {
  const lo = [-0.05, -0.05, -0.05], hi = [0.075, 0.02, 0.17];
  const nx = Math.ceil((hi[0] - lo[0]) / cell) + 1, ny = Math.ceil((hi[1] - lo[1]) / cell) + 1,
    nz = Math.ceil((hi[2] - lo[2]) / cell) + 1;
  const at = (i: number, j: number, k: number): number => i + nx * (j + ny * k);
  const d = new Float32Array(nx * ny * nz);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    d[at(i, j, k)] = handDistance(lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell);
  }
  // (a vertex in each cell the surface passes through: where it crosses the cell's edges, averaged)
  const cellAt = (i: number, j: number, k: number): number => i + (nx - 1) * (j + (ny - 1) * k);
  const vertOf = new Int32Array((nx - 1) * (ny - 1) * (nz - 1)).fill(-1);
  const pos: number[] = [];
  const corner = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]];
  const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const v = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let inside = 0;
    for (let c = 0; c < 8; c++) {
      v[c] = d[at(i + corner[c][0], j + corner[c][1], k + corner[c][2])];
      if (v[c] < 0) inside++;
    }
    if (inside === 0 || inside === 8) continue;
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (const [a, b] of edges) {
      if ((v[a] < 0) === (v[b] < 0)) continue;
      const t = v[a] / (v[a] - v[b]);
      sx += corner[a][0] + (corner[b][0] - corner[a][0]) * t;
      sy += corner[a][1] + (corner[b][1] - corner[a][1]) * t;
      sz += corner[a][2] + (corner[b][2] - corner[a][2]) * t;
      n++;
    }
    vertOf[cellAt(i, j, k)] = pos.length / 3;
    pos.push(lo[0] + (i + sx / n) * cell, lo[1] + (j + sy / n) * cell, lo[2] + (k + sz / n) * cell);
  }
  // (a face across each grid edge the surface crosses, from the four cells round it, wound to face out)
  const index: number[] = [];
  const quad = (a: number, b: number, c: number, e: number, out: V3): void => {
    if (a < 0 || b < 0 || c < 0 || e < 0) return;
    const ux = pos[c * 3] - pos[a * 3], uy = pos[c * 3 + 1] - pos[a * 3 + 1], uz = pos[c * 3 + 2] - pos[a * 3 + 2];
    const wx = pos[e * 3] - pos[b * 3], wy = pos[e * 3 + 1] - pos[b * 3 + 1], wz = pos[e * 3 + 2] - pos[b * 3 + 2];
    const facing = (uy * wz - uz * wy) * out[0] + (uz * wx - ux * wz) * out[1] + (ux * wy - uy * wx) * out[2];
    if (facing >= 0) index.push(a, b, c, a, c, e);
    else index.push(a, c, b, a, e, c);
  };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const here = d[at(i, j, k)] < 0;
    if (i < nx - 1 && here !== d[at(i + 1, j, k)] < 0) {
      quad(vertOf[cellAt(i, j - 1, k - 1)], vertOf[cellAt(i, j, k - 1)], vertOf[cellAt(i, j, k)],
        vertOf[cellAt(i, j - 1, k)], [here ? 1 : -1, 0, 0]);
    }
    if (j < ny - 1 && here !== d[at(i, j + 1, k)] < 0) {
      quad(vertOf[cellAt(i - 1, j, k - 1)], vertOf[cellAt(i, j, k - 1)], vertOf[cellAt(i, j, k)],
        vertOf[cellAt(i - 1, j, k)], [0, here ? 1 : -1, 0]);
    }
    if (k < nz - 1 && here !== d[at(i, j, k + 1)] < 0) {
      quad(vertOf[cellAt(i - 1, j - 1, k)], vertOf[cellAt(i, j - 1, k)], vertOf[cellAt(i, j, k)],
        vertOf[cellAt(i - 1, j, k)], [0, 0, here ? 1 : -1]);
    }
  }
  // (each vertex's slope from the distance round it; the finger it's on and how much it bends with it)
  const count = pos.length / 3, nor = new Float32Array(count * 3);
  const finger = new Int8Array(count).fill(-1), bend = new Float32Array(count);
  const e = cell * 0.5;
  for (let q = 0; q < count; q++) {
    const x = pos[q * 3], y = pos[q * 3 + 1], z = pos[q * 3 + 2];
    const gx = handDistance(x + e, y, z) - handDistance(x - e, y, z);
    const gy = handDistance(x, y + e, z) - handDistance(x, y - e, z);
    const gz = handDistance(x, y, z + e) - handDistance(x, y, z - e);
    const gl = Math.hypot(gx, gy, gz) || 1;
    nor[q * 3] = gx / gl; nor[q * 3 + 1] = gy / gl; nor[q * 3 + 2] = gz / gl;
    let best = bodyAt(x, y, z), which = -1;
    for (let f = 0; f < FINGERS.length; f++) {
      const fd = fingerAt(f, x, y, z);
      if (fd < best) { best = fd; which = f; }
    }
    if (which < 0) continue;
    // (how far past the knuckle, along the finger's first bone)
    const s = BONES[which][0];
    const bx = s.b[0] - s.a[0], by = s.b[1] - s.a[1], bz = s.b[2] - s.a[2];
    const along = ((x - s.a[0]) * bx + (y - s.a[1]) * by + (z - s.a[2]) * bz) / Math.hypot(bx, by, bz);
    const w = clamp01(along / (FINGERS[which].lens[0] * 0.45));
    finger[q] = which;
    bend[q] = w * w * (3 - 2 * w);
  }
  const geometry = new Geometry();
  geometry.setAttribute('position', new Attribute(new Float32Array(pos), 3));
  geometry.setAttribute('normal', new Attribute(nor, 3));
  geometry.setIndex(index);
  // (where the four fingers' tips are, together)
  const tip = [0, 0, 0];
  for (let f = 0; f < 4; f++) {
    const j = jointsOf(FINGERS[f]);
    for (let a = 0; a < 3; a++) tip[a] += j[j.length - 1][a] / 4;
  }
  return { geometry, finger, bend, tips: [tip[0], tip[1], tip[2]] };
}
