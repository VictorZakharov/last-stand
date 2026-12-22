// Stitching on a cloth (the Ossuary Reliquary's trims): little marks of thread in a row along any line of it, each a
// flat ribbon a hair off the cloth. The marks are angular signs of no alphabet, sewn in short stitches with the cloth
// showing between. (Waves, ticks and dots, each in one unbroken line, read as a heart's trace on a screen.)
import { floats, Geometry, Vec3 } from '../../../engine/api/index.ts';
import type { Tone } from './bodyForm';
import { litAt } from './eyes';
import type { Lie } from './robes';

/** A mark's threads, each a line of points: along the row, and across it (shares of its height). */
type Mark = [number, number][][];
const DIAMOND: Mark = [[[-0.42, 0], [0, 0.5], [0.42, 0], [0, -0.5], [-0.42, 0]], [[-0.1, 0], [0.1, 0]]];
const GLASS: Mark = [[[-0.36, -0.46], [0.36, 0.46]], [[-0.36, 0.46], [0.36, -0.46]], [[-0.36, -0.46], [-0.36, 0.46]],
  [[0.36, -0.46], [0.36, 0.46]]];
const PEAKS: Mark = [[[-0.4, -0.46], [0, -0.02], [0.4, -0.46]], [[-0.4, 0.02], [0, 0.46], [0.4, 0.02]]];
const GATE: Mark = [[[-0.32, -0.46], [-0.32, 0.46]], [[0.32, -0.46], [0.32, 0.46]], [[-0.32, 0.12], [0, -0.16], [0.32, 0.12]]];
const ROW: Mark[] = [DIAMOND, PEAKS, GLASS, DIAMOND, GATE];
/** the longest a stitch is (a share of a mark's height), and the gap between two (a share of a stitch) */
const STITCH = { long: 0.5, gap: 0.16 };

/** `line` in stitches: each a start and an end. */
const sewn = (line: [number, number][]): [number, number][][] => line.slice(1).flatMap((end, i) => {
  const from = line[i];
  const count = Math.ceil(Math.hypot(end[0] - from[0], end[1] - from[1]) / STITCH.long);
  const at = (share: number): [number, number] => [0, 1].map(
    (axis) => from[axis] + (end[axis] - from[axis]) * share
  ) as [number, number];
  return Array.from({ length: count }, (_, k) => (
    [at((k + STITCH.gap / 2) / count), at((k + 1 - STITCH.gap / 2) / count)]
  ));
});
const SEWN = ROW.map((mark) => mark.flatMap(sewn));

export interface Stitches {
  /** the row's own line, `t` from 0 to 1 along it, and a point to one side of it: [u, v] of the cloth */
  along: (t: number) => [number, number];
  inward: (t: number) => [number, number];
  /** how high a mark is, how far off the cloth it lies, half its thread's width (m) */
  high: number;
  lift: number;
  thread: number;
  count: number;
  tone: Tone;
  /** where the cloth's middle is (x, z), which the marks face away from */
  middle?: [number, number];
  /** the joints a point of it hangs on, where the cloth is skinned */
  hung?: (u: number, v: number) => [number, number][];
}

/** The row sewn on the cloth of `lie`, in a material whose glow is read off the ramp (form/eyes.ts): lit whole. */
export function stitched(
  lie: Lie, { along, inward, high, lift, thread, count, tone, middle = [0, 0], hung }: Stitches
): Geometry {
  const [positions, normals, bones, shares, index]: number[][] = [[], [], [], [], []];
  const [here, side, next, across, way, out, from, to, wide] = Array.from({ length: 9 }, () => new Vec3());
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count;
    const step = 0.35 / count;
    lie(...along(t - step), here);
    lie(...along(t + step), next);
    way.subVectors(next, here).normalize();
    lie(...along(t), here);
    lie(...inward(t), side);
    across.subVectors(side, here);
    across.addScaledVector(way, -across.dot(way)).normalize();
    out.crossVectors(way, across).normalize();
    if (out.x * (here.x - middle[0]) + out.z * (here.z - middle[1]) < 0) out.negate();
    const on = hung?.(...along(t));
    const place = ([x, y]: [number, number], at: Vec3): Vec3 => (
      at.copy(here).addScaledVector(way, x * high).addScaledVector(across, y * high).addScaledVector(out, lift)
    );
    for (const [start, end] of SEWN[i % SEWN.length]) {
      place(start, from);
      place(end, to);
      wide.subVectors(to, from).normalize().cross(out).multiplyScalar(thread);
      const first = positions.length / 3;
      for (const [at, by] of [[from, 1], [from, -1], [to, 1], [to, -1]] as const) {
        positions.push(at.x + wide.x * by, at.y + wide.y * by, at.z + wide.z * by);
        normals.push(...out.toArray());
        for (let joint = 0; joint < 4; joint++) {
          bones.push(on?.[joint]?.[0] ?? 0);
          shares.push(on?.[joint]?.[1] ?? 0);
        }
      }
      index.push(first, first + 2, first + 1, first + 1, first + 2, first + 3);
    }
  }
  const points = positions.length / 3;
  const geometry = new Geometry();
  geometry.setAttribute('position', floats(positions, 3));
  geometry.setAttribute('normal', floats(normals, 3));
  geometry.setAttribute('color', floats(Array.from({ length: points }, () => tone).flat(), 3));
  geometry.setAttribute('uv', floats(Array.from({ length: points }, () => [0, litAt(1)]).flat(), 2));
  if (hung) {
    geometry.setAttribute('skinIndex', floats(bones, 4));
    geometry.setAttribute('skinWeight', floats(shares, 4));
  }
  geometry.setIndex(index);
  return geometry;
}
