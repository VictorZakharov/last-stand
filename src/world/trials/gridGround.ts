// How far inside rock a point is, read off a grid of points as the rock is drawn from it: the triangles between its
// nodes, two a cell split from its (i + 1, j) corner to its (i, j + 1) corner as `grid` and `tower` in cavern.ts split
// them. Read off the smooth shape the nodes are made from, a crystal's foot rooted 15 cm in stood out of the facets
// (Kenneth's round 17, "Some crystals appear to be floating still"): on the walls and roof a facet is metres across
// and cuts far inside the shape's bumps. The crystals are rooted by it (`Ground` in crystals.ts).
import { Vec3 } from '../../engine/api/index.ts';
import type { Ground } from './crystals';

/** A grid surface: its nodes, the cell a point is likely in, and the way into the rock from a point. */
export interface GridSurface {
  /** the grid's cells across and up */
  cols: number;
  rows: number;
  /** whether its last column meets its first (a ring round), its columns read round */
  wraps: boolean;
  /** node (i, j)'s place, into `out` */
  node(i: number, j: number, out: Vec3): void;
  /** where `p` is likely to be in the grid (cells, fractional) */
  cellOf(p: Vec3): [number, number];
  /** the way into the rock at `p` (unit), into `out` */
  into(p: Vec3, out: Vec3): Vec3;
}

/** how many cells round the likely one a point's surface is looked for (pushes move nodes off their cell's place) */
const LOOK = 2;

/**
 * `surface` as a `Ground`: how far `p` is past its triangles along the way into the rock there (m; out of it, less
 * than 0), the nearest of them along that line; `beyond` where the line meets none (past the grid's edge).
 */
export function gridGround(surface: GridSurface, beyond: Ground = () => -1): Ground {
  const nodes = new Map<number, Vec3>(), into = new Vec3();
  const nodeAt = (i: number, j: number): Vec3 => {
    const ii = surface.wraps ? ((i % surface.cols) + surface.cols) % surface.cols : i, key = j * (surface.cols + 1) + ii;
    let made = nodes.get(key);
    if (!made) {
      made = new Vec3();
      surface.node(ii, j, made);
      nodes.set(key, made);
    }
    return made;
  };
  const met = new Vec3();
  // (whether the point the line meets, `t` back from `p`, lies among the cells round `p`'s: the line goes on through a
  // tower's axis, and under its broken top, past its rim on that side, it met the far side's skin, 1.9 m off)
  const near = (p: Vec3, t: number): boolean => {
    met.copy(p).addScaledVector(into, -t);
    const [pi, pj] = surface.cellOf(p), [mi, mj] = surface.cellOf(met);
    const across = Math.abs(mi - pi), round = surface.wraps ? Math.min(across, surface.cols - across) : across;
    return round <= LOOK + 1 && Math.abs(mj - pj) <= LOOK + 1;
  };
  return (p) => {
    surface.into(p, into);
    const [ci, cj] = surface.cellOf(p);
    let best: number | null = null;
    for (let j = Math.floor(cj) - LOOK; j <= Math.floor(cj) + LOOK; j++) {
      if (j < 0 || j >= surface.rows) continue;
      for (let i = Math.floor(ci) - LOOK; i <= Math.floor(ci) + LOOK; i++) {
        if (!surface.wraps && (i < 0 || i >= surface.cols)) continue;
        const a = nodeAt(i, j), b = nodeAt(i + 1, j), c = nodeAt(i, j + 1), d = nodeAt(i + 1, j + 1);
        for (const t of [alongTo(p, into, a, c, b), alongTo(p, into, b, c, d)]) {
          if (t === null || (best !== null && Math.abs(t) >= Math.abs(best)) || !near(p, t)) continue;
          best = t;
        }
      }
    }
    return best ?? beyond(p);
  };
}

/** How far `p` is past triangle (a, b, c) along `into` (m: `p` is that triangle's point plus `into` times it), if
 *  the line through `p` along `into` meets it (Möller and Trumbore, either way along the line). */
function alongTo(p: Vec3, into: Vec3, a: Vec3, b: Vec3, c: Vec3): number | null {
  const e1x = b.x - a.x, e1y = b.y - a.y, e1z = b.z - a.z, e2x = c.x - a.x, e2y = c.y - a.y, e2z = c.z - a.z;
  // (the line goes from p back out of the rock: along -into)
  const dx = -into.x, dy = -into.y, dz = -into.z;
  const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x;
  const det = e1x * px + e1y * py + e1z * pz;
  if (Math.abs(det) < 1e-12) return null;
  const tx = p.x - a.x, ty = p.y - a.y, tz = p.z - a.z;
  const u = (tx * px + ty * py + tz * pz) / det;
  if (u < -1e-6 || u > 1 + 1e-6) return null;
  const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x;
  const v = (dx * qx + dy * qy + dz * qz) / det;
  if (v < -1e-6 || u + v > 1 + 1e-6) return null;
  return (e2x * qx + e2y * qy + e2z * qz) / det;
}
