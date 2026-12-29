// How the Ember & Oak's small things are shaped: a skin drawn over any curved form, coloured point by point, so a whole
// boot, a petal or a ham is one mesh of its own and every one of them shares three materials (matt, satin, glazed) and
// is drawn with the others. Its colours carry the wear and the shade a flat-dyed ball or box had none of.
import { Attribute, Color, Geometry, type LitMaterial, Mesh, type Node, Vec3 } from '../engine/api/index.ts';
import type { Mats } from './rooms';

export type Point = readonly [number, number, number];
/** A colour as light, 0..1 a channel. */
export type Tone = readonly [number, number, number];

const _colour = new Color(), tones = new Map<string, Tone>();
/** `hex`'s colour as a skin takes it. */
export function tone(hex: string): Tone {
  let known = tones.get(hex);
  if (!known) {
    _colour.set(hex);
    tones.set(hex, known = [_colour.r, _colour.g, _colour.b]);
  }
  return known;
}
export const blend = (a: Tone, b: Tone, t: number): Tone => {
  const k = Math.max(0, Math.min(1, t));
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
};
export const shade = (a: Tone, by: number): Tone => [a[0] * by, a[1] * by, a[2] * by];
export const between = (from: number, to: number, v: number): number => {
  const t = Math.max(0, Math.min(1, (v - from) / (to - from)));
  return t * t * (3 - 2 * t);
};
/** A cheap ripple of noise over a surface, -1..1. */
export const mottle = (x: number, y: number, z: number): number =>
  (Math.sin(x * 1.7 + 2.1 * Math.sin(y * 1.3)) + Math.sin(y * 2.3 + 1.7 * Math.sin(z * 1.9)) + Math.sin(z * 2.9 + 1.3 * Math.sin(x * 2.2))) / 3;

/** The materials the small things share: wool, bark and leaves; leather, skin and wood; glaze and fruit. */
export interface Paints { matt: LitMaterial; satin: LitMaterial; glaze: LitMaterial }
const made = new WeakMap<Mats, Paints>();
export function paintsOf(M: Mats): Paints {
  let paints = made.get(M);
  if (!paints) {
    const one = (roughness: number): LitMaterial => {
      const m = M.wax.clone();
      m.color.set('#ffffff');
      m.vertexColors = true;
      m.roughness = roughness;
      return m;
    };
    made.set(M, paints = { matt: one(0.92), satin: one(0.6), glaze: one(0.28) });
  }
  return paints;
}

/** A skin over `at(u, v)`, each 0..1, in `nu` by `nv` patches, coloured by `colour`; `closed` where v's end meets its start
 *  (its seam smooth); `both` its back drawn too (a leaf, a petal). It faces the way u crossed with v points, or the other
 *  way `flipped`: a skin the wrong way out is seen through to its far side (`npm run lab -- roomsketch tavern` names any). */
export function skin(nu: number, nv: number, at: (u: number, v: number) => Point, colour: (u: number, v: number) => Tone,
  { closed = false, both = false, flipped = false } = {}): Geometry {
  const wide = nv + 1, count = (nu + 1) * wide, sides = both ? 2 : 1;
  const position = new Float32Array(count * 3 * sides), colours = new Float32Array(count * 3 * sides), uv = new Float32Array(count * 2 * sides);
  const index: number[] = [];
  for (let i = 0, k = 0; i <= nu; i++) for (let j = 0; j <= nv; j++, k++) {
    const u = i / nu, v = j / nv, p = at(u, closed && j === nv ? 0 : v), c = colour(u, closed && j === nv ? 0 : v);
    position.set(p, k * 3);
    colours.set(c, k * 3);
    uv.set([v, u], k * 2);
    if (i >= nu || j >= nv) continue;
    if (flipped) index.push(k, k + 1, k + wide, k + 1, k + wide + 1, k + wide);
    else index.push(k, k + wide, k + 1, k + 1, k + wide, k + wide + 1);
  }
  const normals = normalsOf(position, index, count, closed ? wide : 0);
  if (both) {
    const half = index.length;
    for (const all of [position, colours]) all.copyWithin(count * 3, 0, count * 3);
    uv.copyWithin(count * 2, 0, count * 2);
    for (let k = 0; k < half; k += 3) index.push(index[k] + count, index[k + 2] + count, index[k + 1] + count);
  }
  const normal = new Float32Array(count * 3 * sides);
  normal.set(normals);
  if (both) for (let k = 0; k < count * 3; k++) normal[count * 3 + k] = -normals[k];
  const geometry = new Geometry();
  geometry.setAttribute('position', new Attribute(position, 3));
  geometry.setAttribute('normal', new Attribute(normal, 3));
  geometry.setAttribute('uv', new Attribute(uv, 2));
  geometry.setAttribute('color', new Attribute(colours, 3));
  geometry.setIndex(index);
  return geometry;
}

/** The normals of a grid of points, its rows' last point smoothed with their first where they meet (`seam` a row's
 *  points, 0 where they don't), and every point of a row drawn to one point given that row's own mean. */
function normalsOf(position: Float32Array, index: readonly number[], count: number, seam: number): Float32Array {
  const out = new Float32Array(count * 3), a = new Vec3(), b = new Vec3(), c = new Vec3();
  for (let k = 0; k < index.length; k += 3) {
    const [i, j, l] = [index[k] * 3, index[k + 1] * 3, index[k + 2] * 3];
    a.fromArray(position, i);
    b.fromArray(position, j).sub(a);
    c.fromArray(position, l).sub(a);
    b.cross(c);
    for (const n of [i, j, l]) {
      out[n] += b.x;
      out[n + 1] += b.y;
      out[n + 2] += b.z;
    }
  }
  if (seam) for (let k = 0; k < count; k += seam) {
    for (let n = 0; n < 3; n++) {
      const [p, q] = [k * 3 + n, (k + seam - 1) * 3 + n];
      out[p] = out[q] = out[p] + out[q];
    }
    // (a pole: the whole row one point)
    let gathered = true;
    for (let j = 1; j < seam && gathered; j++) for (let n = 0; n < 3; n++) gathered &&= Math.abs(position[(k + j) * 3 + n] - position[k * 3 + n]) < 1e-6;
    if (!gathered) continue;
    a.set(0, 0, 0);
    for (let j = 0; j < seam; j++) a.add(b.fromArray(out, (k + j) * 3));
    for (let j = 0; j < seam; j++) a.toArray(out, (k + j) * 3);
  }
  for (let k = 0; k < count; k++) {
    a.fromArray(out, k * 3).normalize();
    a.toArray(out, k * 3);
  }
  return out;
}

/** A skin stood in `g` at (x, y, z). */
export function stand(g: Node, geometry: Geometry, m: LitMaterial, x = 0, y = 0, z = 0, casts = true): Mesh {
  const mesh = new Mesh(geometry, m);
  mesh.position.set(x, y, z);
  mesh.castShadow = casts;
  mesh.receiveShadow = true;
  g.add(mesh);
  return mesh;
}

/** A shape turned about the upright through `outline`'s points ([out, up], foot to top), its points `out` by `lobe` of the
 *  way round and coloured by height and turn. */
export function thrown(outline: readonly (readonly [number, number])[], sides: number, colour: (up: number, turn: number, k: number) => Tone,
  lobe: (turn: number, k: number) => number = () => 1): Geometry {
  const n = outline.length - 1;
  return skin(n, sides, (u, v) => {
    const k = Math.round(u * n), [out, up] = outline[k], a = v * Math.PI * 2, r = out * lobe(v * Math.PI * 2, k);
    return [Math.cos(a) * r, up, Math.sin(a) * r];
  }, (u, v) => colour(outline[Math.round(u * n)][1], v * Math.PI * 2, Math.round(u * n)), { closed: true });
}

/** A round cord, stem or twig along `points`, `r` thick at each, coloured along it. */
export function cord(points: readonly Point[], r: number | ((u: number) => number), colour: Tone | ((u: number) => Tone), sides = 6, per = 3): Geometry {
  const at = (u: number): Vec3 => {
    // (a smooth line through them: Catmull and Rom's)
    const n = points.length - 1, s = Math.min(n - 1e-6, u * n), k = Math.floor(s), t = s - k;
    const p = [k - 1, k, k + 1, k + 2].map((j) => points[Math.max(0, Math.min(n, j))]);
    const part = (c: number): number => 0.5 * (2 * p[1][c] + (p[2][c] - p[0][c]) * t + (2 * p[0][c] - 5 * p[1][c] + 4 * p[2][c] - p[3][c]) * t * t
      + (3 * p[1][c] - p[0][c] - 3 * p[2][c] + p[3][c]) * t * t * t);
    return new Vec3(part(0), part(1), part(2));
  };
  const steps = (points.length - 1) * per, rings: { c: Vec3; a: Vec3; b: Vec3 }[] = [];
  let side = new Vec3(1, 0.013, 0.02);
  for (let k = 0; k <= steps; k++) {
    const u = k / steps, way = at(Math.min(1, u + 0.01)).sub(at(Math.max(0, u - 0.01))).normalize();
    if (Math.abs(side.dot(way)) > 0.95) side = new Vec3(0, 0.02, 1);
    const a = side.clone().addScaledVector(way, -side.dot(way)).normalize(), b = way.clone().cross(a);
    rings.push({ c: at(u), a, b });
    side = a;
  }
  return skin(steps, sides, (u, v) => {
    const { c, a, b } = rings[Math.round(u * steps)], thick = typeof r === 'number' ? r : r(u), t = -v * Math.PI * 2;
    const [ca, cb] = [Math.cos(t) * thick, Math.sin(t) * thick];
    return [c.x + a.x * ca + b.x * cb, c.y + a.y * ca + b.y * cb, c.z + a.z * ca + b.z * cb];
  }, (u) => (typeof colour === 'function' ? colour(u) : colour), { closed: true });
}
