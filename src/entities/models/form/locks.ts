// Locks: hair, a beard or moss hanging, each lock a ribbon with a ridge along its middle, bulging out as it leaves the
// skin, waving as it falls and thinning to a point, its colour from its root to its tip. Leaflets either side of a stem
// (form/moss.ts) read as leaves pasted on a face; many thin locks over a dark body read as a beard.
import { Attribute, floats, Geometry, Vec3, type Vec3Tuple } from '../../../engine/api/index.ts';
import { mulberry } from '../../../util';
import type { Tone } from './bodyForm';

export interface Lock {
  from: Vec3Tuple;
  to: Vec3Tuple;
  /** the way its face looks */
  out: Vec3Tuple;
  /** its width at its root, how far it bulges out on its way, and how far it waves aside (m) */
  wide: number;
  bulge?: number;
  wave?: number;
  /** how far its end curls aside (m) */
  curl?: number;
  /** a place it falls through half way, and how far round its end hooks (rad, to its left looking at it; less, right) */
  via?: Vec3Tuple;
  hook?: number;
}

export interface LockLook {
  root: Tone;
  tips: Tone[];
  seed: number;
  steps?: number;
  /** waves from end to end */
  waves?: number;
  /** strands side by side in a lock: 1 (4 triangles a step), or 2 with a groove between (8) */
  strands?: 1 | 2;
}

/** Across a lock: where each of its points lies (shares of half its width, aside and out) and its shade. */
const ACROSS = {
  1: [[-1, 0, 0.42], [0, 0.7, 1.15], [1, 0, 0.42]],
  2: [[-1, 0, 0.4], [-0.52, 0.62, 1.16], [0.05, 0.34, 0.6], [0.56, 0.6, 1.04], [1, 0, 0.4]],
} as const;
/** where along a lock its end begins to hook */
const HOOKS = 0.76;

/** Every lock of `list` as one geometry, seen from both sides (a two-sided material). */
export function locks(list: Lock[], { root, tips, seed, steps = 5, waves = 1.4, strands = 1 }: LockLook): Geometry {
  const random = mulberry(seed);
  const [positions, normals, colours, index]: number[][] = [[], [], [], []];
  const [at, next, along, face, aside, normal] = Array.from({ length: 6 }, () => new Vec3());
  for (const lock of list) {
    const [from, to] = [new Vec3(...lock.from), new Vec3(...lock.to)];
    const phase = random() * Math.PI * 2;
    const [bulge, wave] = [lock.bulge ?? 0, lock.wave ?? 0];
    const curl = (lock.curl ?? 0) * (random() < 0.5 ? -1 : 1);
    const tip = tips[Math.floor(random() * tips.length)];
    const light = 0.62 + random() * 0.62;
    const out = new Vec3(...lock.out).normalize();
    const across = to.clone().sub(from).cross(out).normalize();
    // (through `via` half way: the middle of a curve of one bend)
    const bend = lock.via ? new Vec3(...lock.via).sub(at.copy(from).add(to).multiplyScalar(0.5)) : null;
    const lie = (t: number, into: Vec3): Vec3 => {
      into.copy(from).lerp(to, t);
      return bend ? into.addScaledVector(bend, 4 * t * (1 - t)) : into;
    };
    const point = (t: number, into: Vec3): Vec3 => lie(t, into)
      .addScaledVector(out, Math.sin(Math.PI * Math.min(1, t * 1.25)) * bulge + Math.cos(t * waves * 6.3 + phase) * wave * 0.5 * t)
      .addScaledVector(across, Math.sin(t * waves * 6.3 + phase) * wave * t + curl * t ** 4);
    // (its steps closer together towards a hooked end)
    const share = (s: number): number => (lock.hook ? 1 - (1 - s / steps) ** 2.1 : s / steps);
    const way = Array.from({ length: steps + 1 }, (_, s) => point(share(s), new Vec3()));
    for (let s = 1; lock.hook && s <= steps; s++) {
      const past = Math.max(0, (share(s) - HOOKS) / (1 - HOOKS));
      if (!past) continue;
      const step = point(share(s), at).sub(point(share(s - 1), next));
      way[s].copy(way[s - 1]).add(step.applyAxisAngle(out, lock.hook * past).multiplyScalar(1 - past * 0.35));
    }
    for (let s = 0; s <= steps; s++) {
      const t = share(s);
      at.copy(way[s]);
      along.copy(way[Math.min(steps, s + 1)]).sub(way[Math.max(0, s - 1)]).normalize();
      aside.crossVectors(along, out).normalize();
      face.crossVectors(aside, along).normalize();
      const half = lock.wide * 0.5 * (1 - t ** 2.2 * 0.94) * (0.86 + 0.14 * Math.min(1, t * 5));
      const first = positions.length / 3;
      for (const [side, up, lit] of ACROSS[strands]) {
        next.copy(at).addScaledVector(aside, side * half).addScaledVector(face, up * half);
        positions.push(next.x, next.y, next.z);
        normal.copy(face).addScaledVector(aside, side * 0.75);
        normal.y += 0.25;
        normal.normalize();
        normals.push(normal.x, normal.y, normal.z);
        const shade = light * lit;
        colours.push(...[0, 1, 2].map((axis) => (root[axis] + (tip[axis] - root[axis]) * Math.min(1, t * 1.7)) * shade));
      }
      if (!s) continue;
      const row = ACROSS[strands].length;
      for (let k = 0; k < row - 1; k++) {
        const [a, b] = [first - row + k, first - row + k + 1];
        index.push(a, b, a + row, b, b + row, a + row);
      }
    }
  }
  const geometry = new Geometry();
  geometry.setAttribute('position', floats(positions, 3));
  geometry.setAttribute('normal', floats(normals, 3));
  geometry.setAttribute('color', floats(colours, 3));
  geometry.setAttribute('uv', floats(new Float32Array((positions.length / 3) * 2), 2));
  geometry.setIndex(new Attribute(Uint32Array.from(index), 1));
  return geometry;
}
