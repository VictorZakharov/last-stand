// What the centuries out in the weather did to the ruins behind the hall, laid over them once they're built (Victor on
// #1696: "Too new, was better before"; Kenneth: "ruins look too new, like they were built recently, age them a bit"):
// each stone was weathered on its own (`aged`, orderStone.ts), every one pale and clean to its neighbour, so the whole
// read as cut last year. Here the weather is the place's, one lie of it over all the stones together, read where each
// point stands in the world: a dark crust over the tops and the faces the rain runs down, black streaks under every
// ledge, damp and green up from the ground, moss thick on what faces up, pale lichen in spots, the bronze gone green.
// The caverns below are out of the weather and take none of it. Grass comes up in the paving's joints and at the
// walls' feet (`grassTufts`), and ivy climbs a pier (`ivyOnPier`).
import { type Geometry, type Material, type Mesh, type Node } from '../../engine/api/index.ts';
import { perfClock } from '../../core/perfClock';
import { valueNoise3 } from '../../core/patterns';
import { mulberry, TAU } from '../../util';
import { ivy, soup } from './orderStone';

/** the crust's and the clean stone's shares of the stone's colour, and the greens and the lichen laid on it */
const CRUST = [0.38, 0.39, 0.375] as const, CLEAN = [0.8, 0.79, 0.75] as const;
const GREEN = [0.2, 0.26, 0.1] as const, LICHEN = [0.92, 0.9, 0.7] as const, VERDIGRIS = [0.34, 0.62, 0.5] as const;
/** how far up from the ground its damp climbs (m), how much of it is on the walls sunk under the ground, and how much of the bronze has gone green at the least and the most */
const DAMP = 0.7, SUNK = 0.3, GONE_GREEN = [0.35, 0.95] as const;

const ease = (from: number, to: number, v: number): number => {
  const t = Math.max(0, Math.min(1, (v - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/** One point's colour `c` under the centuries, at (x, y, z) in the world on a face turned `up` (its normal's y). */
function under(c: [number, number, number], x: number, y: number, z: number, up: number): void {
  const c0 = c[0], c1 = c[1], c2 = c[2];
  const most = Math.max(c0, c1, c2, 1e-4), chroma = (most - Math.min(c0, c1, c2)) / most;
  if (chroma > 0.5) {
    // (the bronze gone green in patches; what else has a colour of its own, leaves and the marks' hearts, dulled)
    if (c[0] > c[1] * 1.4) {
      const k = GONE_GREEN[0] + (GONE_GREEN[1] - GONE_GREEN[0]) * ease(0.3, 0.62, valueNoise3(x * 6, y * 6, z * 6, 941));
      for (let i = 0; i < 3; i++) c[i] = (c[i] * 0.62) * (1 - k) + VERDIGRIS[i] * (0.35 + 0.45 * most) * k;
    } else if (c[2] > c[0] * 2) for (let i = 0; i < 3; i++) c[i] *= 0.4;
    return;
  }
  const wide = valueNoise3(x * 0.55, y * 0.55, z * 0.55, 942), near = valueNoise3(x * 2.3, y * 2.3, z * 2.3, 943);
  // (the rain's way down a face: narrow across it, long down it)
  const run = valueNoise3(x * 6.5, y * 0.45, z * 6.5, 944), side = 1 - Math.abs(up);
  const crust = Math.min(1, 0.95 * ease(0.34, 0.72, wide * 0.6 + near * 0.4) + 0.8 * side * ease(0.5, 0.74, run)
    + 0.35 * Math.max(0, up) * near);
  const damp = (y < 0 ? SUNK + (1 - SUNK) * ease(-0.5, 0, y) : ease(DAMP, 0, y)) * (0.35 + 0.65 * near);
  const spots = valueNoise3(x * 8.5, y * 8.5, z * 8.5, 945);
  const lichen = 0.75 * ease(0.66, 0.8, spots) * ease(0.35, 0.6, valueNoise3(x * 1.1, y * 1.1, z * 1.1, 946)) * (1 - damp);
  const moss = Math.min(0.88, ease(0.44, 0.68, valueNoise3(x * 1.7, y * 1.7, z * 1.7, 947) * 0.7 + near * 0.3) * ease(0.2, 0.8, up)
    + 0.6 * damp * ease(0.42, 0.68, near) + 0.3 * side * ease(0.6, 0.78, run * 0.5 + near * 0.5));
  for (let i = 0; i < 3; i++) {
    const stone = c[i] * (CLEAN[i] + (CRUST[i] - CLEAN[i]) * crust) * (1 - 0.35 * damp);
    const spotted = stone + (LICHEN[i] * 0.8 - stone) * lichen;
    c[i] = spotted * (1 - moss) + GREEN[i] * (0.6 + 0.7 * near) * moss;
  }
}

/** Every mesh of `stone` under `root` aged where it stands in ~12 ms slices so boot's "Raising the walls" keeps
 *  painting (478 ms synchronously across 117k ruin vertices). */
export function* centuriesOverSteps(root: Node, stone: Material): Generator<void, void, undefined> {
  root.updateMatrixWorld(true);
  const done = new Set<Geometry>(), c: [number, number, number] = [0, 0, 0];
  const meshes: Mesh[] = [];
  root.traverse((object) => {
    const mesh = object as Mesh;
    if (!mesh.isMesh || mesh.material !== stone || done.has(mesh.geometry)) return;
    done.add(mesh.geometry);
    meshes.push(mesh);
  });
  let sliceBegan = perfClock.now();
  for (const mesh of meshes) {
    const { position, normal, color } = mesh.geometry.attributes;
    if (!color || !normal) continue;
    const pArr = position.array, nArr = normal.array, count = position.count;
    const shades = color.array as Float32Array, size = color.itemSize;
    const m = mesh.matrixWorld.elements;
    const m0 = m[0], m1 = m[1], m2 = m[2];
    const m4 = m[4], m5 = m[5], m6 = m[6];
    const m8 = m[8], m9 = m[9], m10 = m[10];
    const m12 = m[12], m13 = m[13], m14 = m[14];
    for (let i = 0; i < count; i++) {
      const p3 = i * 3;
      const px = pArr[p3], py = pArr[p3 + 1], pz = pArr[p3 + 2];
      const wx = m0 * px + m4 * py + m8 * pz + m12;
      const wy = m1 * px + m5 * py + m9 * pz + m13;
      const wz = m2 * px + m6 * py + m10 * pz + m14;
      const nx = nArr[p3], ny = nArr[p3 + 1], nz = nArr[p3 + 2];
      const tx = m0 * nx + m4 * ny + m8 * nz;
      const ty = m1 * nx + m5 * ny + m9 * nz;
      const tz = m2 * nx + m6 * ny + m10 * nz;
      const nLen = Math.sqrt(tx * tx + ty * ty + tz * tz);
      const up = nLen > 0 ? ty / nLen : 0;
      const base = i * size;
      c[0] = shades[base]; c[1] = shades[base + 1]; c[2] = shades[base + 2];
      under(c, wx, wy, wz, up);
      shades[base] = c[0]; shades[base + 1] = c[1]; shades[base + 2] = c[2];
      if ((i & 1023) === 1023 && perfClock.now() - sliceBegan >= 12) {
        yield;
        sliceBegan = perfClock.now();
      }
    }
    color.needsUpdate = true;
    if (perfClock.now() - sliceBegan >= 12) {
      yield;
      sliceBegan = perfClock.now();
    }
  }
}

/** Every mesh of `stone` under `root` aged where it stands: its colours alone. */
export function centuriesOver(root: Node, stone: Material): void {
  for (const _ of centuriesOverSteps(root, stone)) { /* run synchronously */ }
}

/** Tufts of short grass at `spots` (each its x, its foot's height and its z), some `high` m tall: seen from both
 *  sides, in the stone's own material as the ivy is. */
export function grassTufts(seed: number, spots: readonly (readonly [number, number, number])[], high = 0.13): Geometry {
  const rng = mulberry(seed * 131 + 9), pos: number[] = [], colour: number[] = [];
  for (const [x, y, z] of spots) {
    for (let k = 4 + Math.floor(rng() * 4); k > 0; k--) {
      const a = rng() * TAU, s = Math.sin(a), c = Math.cos(a), off = rng() * 0.05, tall = high * (0.5 + rng() * 0.8), lean = tall * (0.2 + rng() * 0.5);
      const bx = x + s * off, bz = z + c * off, w = 0.008 + rng() * 0.007;
      const foot = [[bx + c * w, y - 0.01, bz - s * w], [bx - c * w, y - 0.01, bz + s * w]], tip = [bx + s * lean, y + tall, bz + c * lean];
      const k2 = 0.8 + rng() * 0.5;
      for (const [p, shade] of [[foot[0], 0.55], [foot[1], 0.55], [tip, 1.15], [foot[1], 0.55], [foot[0], 0.55], [tip, 1.15]] as const) {
        pos.push(p[0], p[1], p[2]);
        colour.push(0.3 * k2 * shade, 0.44 * k2 * shade, 0.12 * k2 * shade);
      }
    }
  }
  return soup(pos, colour);
}

/** Ivy climbing one face of a pier `wide` m wide standing on a base `base.high` m high and `base.out` m proud: rooted
 *  at its foot between `from` and `to` across it (m from its middle), kept to that strip, up to `high` m. The face
 *  looks along +z, `face` m out from the pier's middle. */
export function ivyOnPier(seed: number, pier: { wide: number; face: number; base: { high: number; out: number }; high: number },
  from: number, to: number, strands: number): Geometry {
  return ivy(seed, strands, (_k, rng) => [from + (to - from) * rng(), 0.03 + rng() * pier.high * 0.55], pier.high * 0.75, 1, (x, y) => {
    if (x < from - 0.02 || x > to + 0.02 || Math.abs(x) > pier.wide / 2 - 0.02 || y > pier.high) return null;
    return pier.face + (y < pier.base.high ? pier.base.out : 0) + 0.006;
  });
}
