// The chamber's fallen rock (world/houses/trials.ts lays them round the altar and over the island): boulders broken
// off the roof and the walls, each its own shape (squat, tall, slabbed or split), cracked through in dark seams, streaked
// down its sides where water ran, mossed on what faces up and darkened at its foot where it sits in the floor's grit;
// sizes from a fist to a man's height, most small (Kenneth's round 5: the boulders round the dais were plain grey lumps
// alike, "more shape, cracks, moss, streaks, varied sizes"). Coloured in their vertices over the granite's relief,
// box-mapped in metres, so they're merged into one mesh whatever their size.
import { floats, Geometry } from '../../engine/api/index.ts';
import { valueNoise3 } from '../../core/patterns';
import { TAU } from '../../util';
import { boulderGeo, boxUVs } from '../props';

/** the shapes a boulder is squashed to (x, y, z), one picked a boulder */
const SHAPES: readonly (readonly [number, number, number])[] = [[1.3, 0.75, 1], [1, 1.25, 0.9], [1.6, 0.5, 1.1], [1.1, 0.9, 1.2]];
/** the rock's grey (linear), its seams' and its foot's */
const GREY = 0.3, SEAM = 0.07, FOOT = 0.55;

/** A boulder `size` m across its middle, sat on the floor at the origin, turned `turn` about the vertical: its points
 *  and colours alone (box-mapped, its normals made by the merge it goes into). */
export function weatheredBoulder(seed: number, size: number, turn: number, pick: number): Geometry {
  const [sx, sy, sz] = SHAPES[pick % SHAPES.length];
  const g = boulderGeo(seed, 1, size > 0.6 ? 2 : 1).toNonIndexed();
  g.scale(size * sx, size * sy, size * sz).rotateY(turn);
  // (sat in the floor: its foot a fifth of its height under it, so no edge stands off the slabs)
  g.computeBoundingBox();
  const sink = g.boundingBox!.min.y + size * sy * 0.18;
  g.translate(0, -sink, 0);
  const p = g.attributes.position, colour = new Float32Array(p.count * 3), high = size * sy * 1.6;
  for (let i = 0; i < p.count; i += 3) {
    // (each face's own colour: flat as split stone, its facing read from its three points)
    const ax = p.getX(i), ay = p.getY(i), az = p.getZ(i);
    const ux = p.getX(i + 1) - ax, uy = p.getY(i + 1) - ay, uz = p.getZ(i + 1) - az;
    const vx = p.getX(i + 2) - ax, vy = p.getY(i + 2) - ay, vz = p.getZ(i + 2) - az;
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, nl = Math.hypot(nx, ny, nz) || 1;
    const up = ny / nl;
    for (let k = 0; k < 3; k++) {
      const x = p.getX(i + k), y = p.getY(i + k), z = p.getZ(i + k), s = seed * 0.37;
      const blotch = 0.8 + 0.35 * valueNoise3(x * 1.8 + s, y * 1.8, z * 1.8, 901);
      // (streaks down its sides: noise long in y, where water ran)
      const streak = Math.max(0, valueNoise3(x * 6 + s, y * 0.6, z * 6, 902) - 0.55) * 1.8 * (1 - Math.max(0, up));
      // (seams: a thin ridge of noise through it, dark)
      const seam = Math.max(0, 1 - Math.abs(valueNoise3(x * 2.4 + s, y * 2.4, z * 2.4, 903) - 0.5) / 0.03);
      // (moss on what faces up, in patches, more low)
      const moss = Math.max(0, up - 0.35) * Math.max(0, valueNoise3(x * 3 + s, y * 3, z * 3, 904) - 0.4) * 3.2;
      const foot = 1 - (1 - FOOT) * Math.max(0, 1 - (y + sink * 0.2) / (high * 0.25));
      let k0 = GREY * blotch * (1 - 0.45 * streak) * foot;
      k0 = k0 * (1 - seam) + SEAM * seam;
      const m = Math.min(1, moss);
      colour.set([k0 * (1 - 0.5 * m) + 0.04 * m, k0 * (1 - 0.1 * m) + 0.09 * m, k0 * (0.97 - 0.5 * m) + 0.03 * m], (i + k) * 3);
    }
  }
  g.setAttribute('color', floats(colour, 3));
  if (!g.attributes.uv) g.setAttribute('uv', floats(new Float32Array(p.count * 2), 2));
  boxUVs(g);
  g.deleteAttribute('normal');
  return g;
}

/** a boulder's size, drawn: most small, a few large (m) */
export function boulderSize(rng: () => number, least: number, most: number): number {
  return least + (most - least) * rng() ** 2.2;
}

/** a turn about the vertical, drawn */
export const anyTurn = (rng: () => number): number => rng() * TAU;
