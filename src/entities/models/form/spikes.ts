// Horns, tusks, fangs, claws, spines and thorns: each a tapering, bending tube coming to a point, many in one geometry,
// its colour going from its root to its tip in its vertex colours, ringed with ridges where it says so.
import { Attribute, CatmullRom3, Geometry, Vec3, type Vec3Tuple } from '../../../engine/api/index.ts';
import type { Tone } from './bodyForm';

export interface Spike {
  /** where it stands and which way it leaves (m) */
  at: Vec3Tuple;
  way: Vec3Tuple;
  long: number;
  /** its radius at its root (m) */
  r: number;
  /** the way it goes instead of straight along `way`: points (m) a smooth curve runs through, `at` and `long` unread but
   *  for its cone's lean */
  path?: Vec3Tuple[];
  /** how far its tip is carried off its way, growing as the square of the distance along it (m) */
  hook?: Vec3Tuple;
  /** and as its cube: a curl that begins late */
  curl?: Vec3Tuple;
  /** the rings round it (0 none), how deep each is cut (a share of its radius) */
  ridges?: number;
  depth?: number;
  sides?: number;
  segments?: number;
  /** how soon it thins: 1 a straight cone, less a horn that keeps its girth and then comes to a point */
  taper?: number;
}

/** Every spike of `list` as one geometry, coloured from `root` to `tip`. */
export function spikes(list: Spike[], root: Tone, tip: Tone): Geometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const colours: number[] = [];
  const index: number[] = [];
  for (const spike of list) lay(spike, root, tip, positions, normals, colours, index);
  const geometry = new Geometry();
  geometry.setAttribute('position', new Attribute(new Float32Array(positions), 3));
  geometry.setAttribute('normal', new Attribute(new Float32Array(normals), 3));
  geometry.setAttribute('color', new Attribute(new Float32Array(colours), 3));
  geometry.setIndex(index);
  return geometry;
}

const _across = new Vec3();
const _up = new Vec3();

function lay(spike: Spike, root: Tone, tip: Tone, positions: number[], normals: number[], colours: number[], index: number[]):
void {
  const { long, r, hook = [0, 0, 0], curl = [0, 0, 0], ridges = 0, depth = 0.16, sides = 5, taper = 0.8 } = spike;
  const segments = spike.segments ?? (ridges ? ridges * 3 : 3);
  const way = new Vec3(...spike.way).normalize();
  const curve = spike.path && new CatmullRom3(spike.path.map((point) => new Vec3(...point)));
  const at = (t: number): Vec3 => curve ? curve.getPoint(t, new Vec3()) : new Vec3(...spike.at).addScaledVector(way, long * t)
    .add(new Vec3(...hook).multiplyScalar(t * t)).add(new Vec3(...curl).multiplyScalar(t * t * t));
  // (a frame carried along it, so its rings never twist)
  _across.set(Math.abs(way.y) < 0.9 ? 0 : 1, Math.abs(way.y) < 0.9 ? 1 : 0, 0);
  const first = positions.length / 3;
  for (let s = 0; s <= segments; s++) {
    const t = s / segments;
    const here = at(t);
    const along = at(Math.min(1, t + 0.02)).sub(at(Math.max(0, t - 0.02))).normalize();
    _across.addScaledVector(along, -_across.dot(along)).normalize();
    _up.crossVectors(along, _across);
    const ring = ridges ? 1 - depth * (1 - (s % 3 === 1 ? 1 : 0)) * (1 - t * 0.6) : 1;
    const radius = r * (1 - t) ** taper * ring;
    for (let k = 0; k < sides; k++) {
      const turn = (k / sides) * Math.PI * 2;
      const [c, n] = [Math.cos(turn), Math.sin(turn)];
      const out = [0, 1, 2].map((axis) => _across.getComponent(axis) * c + _up.getComponent(axis) * n);
      positions.push(here.x + out[0] * radius, here.y + out[1] * radius, here.z + out[2] * radius);
      // (a ridge's sides lean its normal along the spike, so it shades as a ridge)
      // (and the whole leans towards its point, as a cone's side does)
      const cone = Math.min(1, (r / long) * taper * (1 - t * 0.9) ** (taper - 1));
      const lean = cone + (ridges ? (s % 3 === 1 ? 0.0 : s % 3 === 2 ? 0.55 : -0.55) * Math.min(1, depth / 0.1) : 0);
      const normal = new Vec3(out[0] + along.x * lean, out[1] + along.y * lean, out[2] + along.z * lean).normalize();
      normals.push(normal.x, normal.y, normal.z);
      const shade = ridges && s % 3 !== 1 ? 0.62 : 1;
      const pale = t ** 0.8;
      colours.push(...[0, 1, 2].map((axis) => (root[axis] + (tip[axis] - root[axis]) * pale) * shade));
      if (s === 0) continue;
      const [a, b] = [first + (s - 1) * sides + k, first + (s - 1) * sides + ((k + 1) % sides)];
      index.push(a, b, a + sides, b, b + sides, a + sides);
    }
  }
}

/** `list` and its mirror image across the body's middle. */
export const bothSides = (list: Spike[]): Spike[] => list.flatMap((spike) => {
  const across = ([x, y, z]: Vec3Tuple): Vec3Tuple => [-x, y, z];
  return [spike, {
    ...spike, at: across(spike.at), way: across(spike.way),
    ...(spike.hook && { hook: across(spike.hook) }), ...(spike.curl && { curl: across(spike.curl) }),
    ...(spike.path && { path: spike.path.map(across) }),
  }];
});
