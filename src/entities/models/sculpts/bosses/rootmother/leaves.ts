// The leaves of what grows on the Rootmother (m): a broad leaf, a fern's frond, each sheets of a few quads with their
// veins in their colours.
import { Vec3, type Geometry, type Vec3Tuple } from '../../../../../engine/api/index.ts';
import { mixed } from '../../../form/robes';
import { joined } from '../../barkhulk/growth';
import { grid } from './grid';
import { FERN, FERN_RIB, LEAF, LEAF_RIB } from './tones';

/** the half widths down a broad leaf, shares of its length */
const BROAD = [0.03, 0.2, 0.33, 0.37, 0.3, 0.16, 0.0];

/** A broad leaf from `base` to `tip`, its face out along `out`: folded along its midrib, its veins pale. */
export function broadLeaf(base: Vec3, tip: Vec3, out: Vec3, tone: number, wide = 1, sides = 3): Geometry {
  const along = tip.clone().sub(base);
  const long = along.length();
  const across = along.clone().cross(out).normalize().multiplyScalar(-1);
  const face = across.clone().cross(along).normalize();
  if (face.dot(out) < 0) face.negate();
  const rows = BROAD.length - 1;
  return grid(sides * 2, rows, (col, row) => {
    const aside = (col - sides) / sides;
    const t = row / rows;
    const half = BROAD[row] * long * wide;
    // (its middle a groove, its sides swelling, its edges turned back)
    const off = Math.abs(aside);
    const swell = 0.045 * long * (Math.sin(Math.min(1, off * 1.3) * Math.PI * 0.62) - 1.5 * Math.max(0, off - 0.66))
      + 0.05 * long * Math.sin(t * Math.PI);
    const at = base.clone().addScaledVector(along, t).addScaledVector(across, aside * half).addScaledVector(face, swell);
    const vein = Math.max(col === sides ? 1 : 0,
      0.42 * Math.max(0, Math.cos((t * 5 - Math.abs(aside) * 1.6) * Math.PI * 2)) ** 3);
    const shade = 0.55 + 0.8 * t - 0.2 * Math.abs(aside) ** 2;
    return { at, tone: mixed(LEAF[tone].map((share) => share * shade) as Vec3Tuple, LEAF_RIB, vein * 0.8) };
  });
}

/** an ivy leaf's outline, half of it: how far out from its foot each point is (a share of its length) and which way (rad
 *  from its tip's): three points either side of its own, and the notches between */
const IVY: [far: number, turn: number][] = [[1, 0], [0.62, 0.3], [0.8, 0.74], [0.5, 1.02], [0.62, 1.5], [0.36, 2.2], [0.1, 3]];
/** An ivy leaf `long` m from its foot at `base` along `way`, its face out along `out`: pointed, its veins pale. */
export function ivyLeaf(base: Vec3, way: Vec3, out: Vec3, long: number, tone: number): Geometry {
  const across = way.clone().cross(out).normalize();
  const face = across.clone().cross(way).normalize();
  if (face.dot(out) < 0) face.negate();
  const edge = [...IVY, ...IVY.slice(1).reverse().map(([far, turn]): [number, number] => [far, -turn])];
  // (rows: its middle and its edge; columns: round it)
  return grid(edge.length, 1, (col, row) => {
    const [far, turn] = edge[col % edge.length];
    const r = row ? far * long : 0;
    const at = base.clone().addScaledVector(way, long * 0.3 + Math.cos(turn) * r * 0.78 - (row ? long * 0.08 : 0))
      .addScaledVector(across, Math.sin(turn) * r * 0.8)
      .addScaledVector(face, row ? -0.07 * long + (col % 2 ? 0.05 * long : 0) : 0.05 * long);
    const vein = row ? (col % 2 ? 0 : 0.22) : 0.5;
    return { at, tone: mixed(LEAF[tone].map((share) => share * (row ? 0.9 : 0.75)) as Vec3Tuple, LEAF_RIB, vein) };
  });
}

/** A fern's frond `long` m along +y, its face to +z: leaflets in `pairs` either side of a pale rib, each toothed by its
 *  `teeth`, longest a third of the way up. */
export function fern(long: number, pairs: number, teeth: number): Geometry {
  const shade = (t: number, by: number): Vec3Tuple => FERN.map((share) => share * by * (0.75 + 0.5 * t)) as Vec3Tuple;
  const rib = grid(1, 3, (col, row) => (
    { at: new Vec3((col - 0.5) * 0.03 * long * (1.2 - row / 3), (row / 3) * long * 0.98, 0.006 * long), tone: FERN_RIB }
  ));
  const leaflets = Array.from({ length: pairs * 2 }, (_, i) => {
    const side = i % 2 ? 1 : -1;
    const t = (Math.floor(i / 2) + 0.6 + 0.12 * side) / (pairs + 0.4);
    const size = long * 0.42 * Math.sin(Math.PI * (0.16 + 0.84 * t) ** 0.72) ** 0.8 + 0.03 * long;
    const lean = 0.95 - 0.35 * t;
    const along = new Vec3(side * Math.sin(lean), Math.cos(lean), 0);
    const across = new Vec3(Math.cos(lean), -side * Math.sin(lean), 0);
    return grid(2, teeth, (col, row) => {
      const u = row / teeth;
      const notch = row % 2 ? 1 : 0.72;
      const half = (row === teeth ? 0 : 0.13 * size * (1 - 0.4 * u) * notch) * (col - 1);
      const at = new Vec3(0, t * long, 0).addScaledVector(along, u * size).addScaledVector(across, half);
      at.z = 0.12 * size * Math.sin(u * 2.4) - 0.16 * size * u * u - Math.abs(half) * 0.35;
      return { at, tone: col === 1 ? mixed(shade(t, 1.1), FERN_RIB, 0.4 * (1 - u)) : shade(t, 0.55 + 0.45 * u) };
    });
  });
  return joined([rib, ...leaflets]);
}

/** `geometry` along +y bent over to +z by `by` of its length. */
export function arched(geometry: Geometry, long: number, by: number): Geometry {
  const { position } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const t = position.getY(i) / long;
    position.setXYZ(i, position.getX(i), position.getY(i) * (1 - by * 0.35 * t * t), position.getZ(i) + by * long * t * t);
  }
  geometry.computeVertexNormals();
  return geometry;
}
