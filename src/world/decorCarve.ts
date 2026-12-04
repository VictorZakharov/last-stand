// What the curios' finer work is carved with (world/decor/<id>.ts): a smooth noise in a piece's own space, a shape
// pushed by where each corner is (a worn edge, a pitted crust, a hull's sheer), and colours painted into its corners
// (a stone's mottling darker in its hollows, a crystal's violet deepening to its root, a hull's planks), read by
// `decorKit.ts`'s painted materials. Every shape is pushed by its corner's place alone, never its normal, so the corners
// a seam or a hard edge doubles move together and no crack opens.
import { Attribute, Geometry, Vec2, Vec3 } from '../engine/api/index.ts';
import { mergeVertices } from '../engine/api/geometry/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';

const hash = (x: number, y: number, z: number): number => {
  const h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return h - Math.floor(h);
};
const smooth = (t: number): number => t * t * (3 - 2 * t);
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

/** A smooth noise in [0, 1] at (x, y, z), the same each build. */
export function noise(x: number, y: number, z: number): number {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  const fx = smooth(x - ix), fy = smooth(y - iy), fz = smooth(z - iz);
  const plane = (k: number): number => mix(
    mix(hash(ix, iy, iz + k), hash(ix + 1, iy, iz + k), fx),
    mix(hash(ix, iy + 1, iz + k), hash(ix + 1, iy + 1, iz + k), fx), fy);
  return mix(plane(0), plane(1), fz);
}

/** `octaves` of `noise`, each twice as fine and half as strong, in [0, 1]. */
export function fbm(x: number, y: number, z: number, octaves = 4): number {
  let sum = 0, amp = 0.5, f = 1, whole = 0;
  for (let o = 0; o < octaves; o++) {
    sum += amp * noise(x * f, y * f, z * f);
    whole += amp;
    amp *= 0.5;
    f *= 2.07;
  }
  return sum / whole;
}

/** `t` clamped to [0, 1] and eased. */
export const ramp = (a: number, b: number, t: number): number => smooth(Math.min(Math.max((t - a) / (b - a), 0), 1));

/** `geo` made plain: no index, its position and normal alone (what a painted part needs, its corners each its own). */
export function plain(geo: Geometry): Geometry {
  const flat = geo.index ? geo.toNonIndexed() : geo.clone();
  for (const name of Object.keys(flat.attributes)) {
    if (name !== 'position' && name !== 'normal' && name !== 'uv') flat.deleteAttribute(name);
  }
  return flat;
}

/** `geo` with each corner moved to `to(its place)` (the vector is changed in place), its normals made again. */
export function shaped(geo: Geometry, to: (at: Vec3) => void): Geometry {
  const position = geo.attributes.position;
  const at = new Vec3();
  for (let i = 0; i < position.count; i++) {
    at.fromBufferAttribute(position, i);
    to(at);
    position.setXYZ(i, at.x, at.y, at.z);
  }
  geo.computeVertexNormals();
  return geo;
}

/** A colour (linear, 0 to 1 each). */
export type Rgb = readonly [number, number, number];

/** `geo` (made `plain`) with each corner's colour `paint(its place, its normal)`, for a painted material. */
export function painted(geo: Geometry, paint: (at: Vec3, normal: Vec3) => Rgb): Geometry {
  const flat = plain(geo);
  if (!flat.attributes.normal) flat.computeVertexNormals();
  const position = flat.attributes.position, normal = flat.attributes.normal;
  const colours = new Float32Array(position.count * 3);
  const at = new Vec3(), out = new Vec3();
  for (let i = 0; i < position.count; i++) {
    at.fromBufferAttribute(position, i);
    out.fromBufferAttribute(normal, i);
    const [r, g, b] = paint(at, out);
    colours[i * 3] = r;
    colours[i * 3 + 1] = g;
    colours[i * 3 + 2] = b;
  }
  flat.setAttribute('color', new Attribute(colours, 3));
  return flat;
}

/** `geo` painted one colour `rgb` (a part of a painted piece that has one colour alone). */
export const tinted = (geo: Geometry, rgb: Rgb): Geometry => painted(geo, () => rgb);

/** The colour `a` to `b` by `t`. */
export const blend = (a: Rgb, b: Rgb, t: number): Rgb => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

/** The colour `a` times `k`. */
export const shade = (a: Rgb, k: number): Rgb => [a[0] * k, a[1] * k, a[2] * k];

/** A geometry made of `points` (a triangle each three), its normals made. */
export function fromPoints(points: readonly Vec3[]): Geometry {
  const positions = new Float32Array(points.length * 3);
  points.forEach((p, i) => p.toArray(positions, i * 3));
  const geo = new Geometry();
  geo.setAttribute('position', new Attribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

/** `geo` (no index) wound so a closed shape faces out: where its signed volume is negative, every triangle turned. */
export function outward(geo: Geometry): Geometry {
  const p = geo.attributes.position.array as Float32Array;
  let volume = 0;
  for (let t = 0; t < p.length; t += 9) {
    volume += p[t] * (p[t + 4] * p[t + 8] - p[t + 5] * p[t + 7]) - p[t + 1] * (p[t + 3] * p[t + 8] - p[t + 5] * p[t + 6])
      + p[t + 2] * (p[t + 3] * p[t + 7] - p[t + 4] * p[t + 6]);
  }
  if (volume < 0) {
    for (let t = 0; t < p.length; t += 9) {
      for (let c = 0; c < 3; c++) [p[t + 3 + c], p[t + 6 + c]] = [p[t + 6 + c], p[t + 3 + c]];
    }
    geo.computeVertexNormals();
  }
  return geo;
}

/** `geo` with a copy of each triangle turned to face the other way (its colours and other attributes with it), so a
 *  sheet shows from both sides. */
export function bothSides(geo: Geometry): Geometry {
  const flat = geo.index ? geo.toNonIndexed() : geo.clone();
  flat.deleteAttribute('normal');
  const out = new Geometry();
  for (const [name, attribute] of Object.entries(flat.attributes)) {
    const size = attribute.itemSize;
    const p = attribute.array as Float32Array;
    const both = new Float32Array(p.length * 2);
    both.set(p);
    const corner = size, triangle = size * 3;
    for (let t = 0; t < p.length; t += triangle) {
      both.set(p.subarray(t, t + corner), p.length + t);
      both.set(p.subarray(t + corner * 2, t + triangle), p.length + t + corner);
      both.set(p.subarray(t + corner, t + corner * 2), p.length + t + corner * 2);
    }
    out.setAttribute(name, new Attribute(both, size));
  }
  out.computeVertexNormals();
  return out;
}

/** A turned shape whose rings are rounded oblongs, not circles (a box with rounded corners, a plinth): the profile's
 *  [k, y], k the share of the way out to the oblong's edge (`a` across x, `b` along z, m), `n` how square its
 *  corners are (2 a plain oval, higher squarer). */
export function boxLathe(profile: readonly (readonly [number, number])[], sides: number, a: number, b: number, n = 4): Geometry {
  const geo = shapes.lathe(profile.map(([k, y]) => new Vec2(k, y)), sides);
  return shaped(geo, (at) => {
    const k = Math.hypot(at.x, at.z);
    if (k < 1e-9) return;
    const s = at.x / k, c = at.z / k;
    at.x = k * a * Math.sign(s) * Math.abs(s) ** (2 / n);
    at.z = k * b * Math.sign(c) * Math.abs(c) ** (2 / n);
  });
}

/** `geo`'s uv laid flat from its x and y: the box from (x0, y0) `w` by `h` across the picture (a sheet's face and its
 *  edges, which take the picture's colour at its rim). */
export function uvFromXY(geo: Geometry, x0: number, y0: number, w: number, h: number): Geometry {
  const position = geo.attributes.position;
  const uv = new Float32Array(position.count * 2);
  for (let i = 0; i < position.count; i++) {
    uv[i * 2] = (position.getX(i) - x0) / w;
    uv[i * 2 + 1] = (position.getY(i) - y0) / h;
  }
  geo.setAttribute('uv', new Attribute(uv, 2));
  return geo;
}

/** `geo` with the corners that share a place (and a colour) welded, its normals made round across them: a hull or a
 *  crust shades smooth where each face lit apart read as chips. */
export function smoothed(geo: Geometry): Geometry {
  const bare = geo.clone();
  bare.deleteAttribute('normal');
  const welded = mergeVertices(bare);
  welded.computeVertexNormals();
  return welded;
}
