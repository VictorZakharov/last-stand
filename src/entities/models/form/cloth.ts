// Cloth hung on a creature (the Hollow Husk's shroud and loincloth, a witch's robes): one sheet laid out by a rule, torn
// into tongues at its hem with holes worn through, its folds shaded in its vertex colours, skinned to the joints that
// sway it.
import { Attribute, Geometry, mergeGeometries, Vec3 } from '../../../engine/api/index.ts';
import { clamp, mulberry } from '../../../util';
import { noise3 } from '../shapes';
import type { Tone } from './bodyForm';

/** The material colour that lifts the herringbone's own back to white (its mean, undone), so a cloth's shade is its
 *  sculpt's. */
export const WOOL: [number, number, number] = [4.9, 6.1, 7.7];

/** 0 before `from`, 1 past `to`, eased between. */
export const smooth = (from: number, to: number, x: number): number => {
  const t = clamp((x - from) / (to - from), 0, 1);
  return t * t * (3 - 2 * t);
};

/** A sheet of cloth as it's laid: where each of its points is, how worn it is there, and which joints it hangs on. */
export interface Sheet {
  cols: number;
  rows: number;
  /** a point of it: `u` across and `v` down, 0 to 1, into `out` (m) */
  at: (u: number, v: number, out: Vec3) => void;
  /** how far down each thread runs before it's torn off, a share of the sheet's */
  hem: (u: number) => number;
  /** whether it's worn through at a point */
  hole: (u: number, v: number) => boolean;
  /** the joints a point hangs on, four at most, as [joint, share] */
  hung: (u: number, v: number) => [number, number][];
  /** its size (m), for its weave */
  size: [number, number];
  /** its colour there (white where none is said), under its folds' shade */
  tone?: (u: number, v: number) => Tone;
  /** round a body, its last column on its first: shaded as one cloth across the join */
  closed?: boolean;
  /** how large its wearer is against a man, for how dark its folds' depth is read */
  large?: number;
}

/** A sheet's geometry fixed to one joint, laid in that joint's space. */
export function still(sheet: Omit<Sheet, 'hung'>): Geometry {
  const geometry = woven({ ...sheet, hung: () => [[0, 1]] });
  geometry.deleteAttribute('skinIndex');
  geometry.deleteAttribute('skinWeight');
  return geometry;
}

/** `sheet` as a geometry skinned to its joints, two-sided, its folds' hollows dark. */
export function woven(sheet: Sheet): Geometry {
  const { cols, rows } = sheet;
  const count = (cols + 1) * (rows + 1);
  const positions = new Float32Array(count * 3);
  const uvs = new Float32Array(count * 2);
  const colours = new Float32Array(count * 3);
  const bones = new Float32Array(count * 4);
  const shares = new Float32Array(count * 4);
  const point = new Vec3();
  for (let c = 0; c <= cols; c++) {
    const u = c / cols;
    const hem = sheet.hem(u);
    for (let r = 0; r <= rows; r++) {
      const i = c * (rows + 1) + r;
      const v = (r / rows) * hem;
      sheet.at(u, v, point);
      point.toArray(positions, i * 3);
      uvs[i * 2] = u * sheet.size[0];
      uvs[i * 2 + 1] = v * sheet.size[1];
      sheet.hung(u, v).forEach(([joint, share], k) => {
        bones[i * 4 + k] = joint;
        shares[i * 4 + k] = share;
      });
    }
  }
  const index: number[] = [];
  for (let c = 0; c < cols; c++) {
    for (let r = 0; r < rows; r++) {
      const middle = [(c + 0.5) / cols, ((r + 0.5) / rows) * sheet.hem((c + 0.5) / cols)];
      if (sheet.hole(middle[0], middle[1])) continue;
      const a = c * (rows + 1) + r;
      const b = a + rows + 1;
      index.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const geometry = new Geometry();
  geometry.setAttribute('position', new Attribute(positions, 3));
  geometry.setAttribute('uv', new Attribute(uvs, 2));
  geometry.setAttribute('color', new Attribute(colours, 3));
  geometry.setAttribute('skinIndex', new Attribute(bones, 4));
  geometry.setAttribute('skinWeight', new Attribute(shares, 4));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  if (sheet.closed) sewn(geometry, cols, rows);
  shadeFolds(geometry, sheet);
  return geometry;
}

/** A frayed edge: each of `threads` threads round it ends by itself, up to `deep` (a share of the sheet's length) short. */
export function frayed(seed: number, threads: number, deep: number): (u: number) => number {
  const rng = mulberry(seed);
  const short = Array.from({ length: threads + 1 }, (_, i) => deep * (i % 2 ? 0.55 + 0.45 * rng() : 0.3 * rng()));
  short[threads] = short[0];
  return (u) => short[Math.round(u * threads)];
}

/** Yarn hanging off a sheet's torn hem: `count` threads along it, each up to `long` m, `wide` at its root and drawn to a
 *  point, skinned as the hem it hangs from. */
export interface Fringe { count: number; long: number; wide: number; seed: number; tone: Tone }

export function fringe({ at, hem, hung }: Pick<Sheet, 'at' | 'hem' | 'hung'>, { count, long, wide, seed, tone }: Fringe): Geometry {
  const rng = mulberry(seed);
  const [positions, colours, bones, shares]: number[][] = [[], [], [], []];
  const [root, over, beside, down, tip] = [new Vec3(), new Vec3(), new Vec3(), new Vec3(), new Vec3()];
  for (let i = 0; i < count; i++) {
    const u = clamp((i + 0.2 + rng() * 0.6) / count, 0.002, 0.998);
    const v = hem(u);
    at(u, v - 0.012, root);
    at(u, v - 0.07, over);
    at(Math.min(1, u + 0.004), v - 0.012, beside);
    beside.sub(root).normalize().multiplyScalar(wide * (0.35 + 0.3 * rng()));
    down.copy(root).sub(over).normalize().multiplyScalar(0.6);
    down.y -= 0.4;
    tip.copy(root).addScaledVector(down, long * (0.45 + 0.55 * rng())).addScaledVector(beside, (rng() - 0.5) * 5);
    const light = 0.6 + 0.8 * rng();
    const [joints, weights] = [[0, 0, 0, 0], [0, 0, 0, 0]];
    hung(u, v).forEach(([joint, share], k) => { [joints[k], weights[k]] = [joint, share]; });
    for (const [corner, shade] of [[root.clone().sub(beside), 0.7], [root.clone().add(beside), 0.7], [tip, 1.3]] as [Vec3, number][]) {
      positions.push(...corner.toArray());
      colours.push(...tone.map((value) => value * light * shade));
      bones.push(...joints);
      shares.push(...weights);
    }
  }
  const geometry = new Geometry();
  geometry.setAttribute('position', new Attribute(Float32Array.from(positions), 3));
  geometry.setAttribute('uv', new Attribute(new Float32Array((positions.length / 3) * 2), 2));
  geometry.setAttribute('color', new Attribute(Float32Array.from(colours), 3));
  geometry.setAttribute('skinIndex', new Attribute(Float32Array.from(bones), 4));
  geometry.setAttribute('skinWeight', new Attribute(Float32Array.from(shares), 4));
  geometry.computeVertexNormals();
  return geometry;
}

/** `sheet` woven, with yarn hanging off its hem. */
export const fringed = (sheet: Sheet, yarn: Fringe): Geometry => mergeGeometries([woven(sheet).toNonIndexed(), fringe(sheet, yarn)])!;

/** The normals of the first column and the last, which lie in one place, made one. */
function sewn(geometry: Geometry, cols: number, rows: number): void {
  const normal = geometry.attributes.normal;
  const [first, last] = [new Vec3(), new Vec3()];
  for (let r = 0; r <= rows; r++) {
    const other = cols * (rows + 1) + r;
    first.fromBufferAttribute(normal, r).add(last.fromBufferAttribute(normal, other)).normalize();
    normal.setXYZ(r, first.x, first.y, first.z);
    normal.setXYZ(other, first.x, first.y, first.z);
  }
}

/** The sheet's colours: a point lower than its neighbours along the row, by its normal, lies in a fold and is dark;
 *  the hem is dirtier than the shoulders. */
function shadeFolds(geometry: Geometry, { cols, rows, hem, tone, large = 1 }: Sheet | Omit<Sheet, 'hung'>): void {
  const position = geometry.attributes.position;
  const normal = geometry.attributes.normal;
  const colour = geometry.attributes.color;
  const [here, left, right, out] = [new Vec3(), new Vec3(), new Vec3(), new Vec3()];
  for (let c = 0; c <= cols; c++) {
    for (let r = 0; r <= rows; r++) {
      const i = c * (rows + 1) + r;
      here.fromBufferAttribute(position, i);
      left.fromBufferAttribute(position, Math.max(0, c - 1) * (rows + 1) + r);
      right.fromBufferAttribute(position, Math.min(cols, c + 1) * (rows + 1) + r);
      out.fromBufferAttribute(normal, i);
      const sunk = left.add(right).multiplyScalar(0.5).sub(here).dot(out);
      const shade = 1.35 * clamp(0.86 - (sunk * 42) / large, 0.3, 1.2) * (1 - 0.3 * (r / rows));
      const [red, green, blue] = tone?.(c / cols, (r / rows) * hem(c / cols)) ?? [1, 0.98, 0.95];
      colour.setXYZ(i, shade * red, shade * green, shade * blue);
    }
  }
}

/** A hem torn into tongues: how far down each thread runs (a share), about `worn` shorter at the deepest tears. */
export function tornHem(seed: number, tongues: number, worn: number): (u: number) => number {
  const rng = mulberry(seed);
  const deep = Array.from({ length: tongues + 2 }, () => rng());
  const frays = noise3(seed + 5);
  return (u) => {
    const at = u * tongues;
    const i = Math.floor(at);
    // (a tongue comes to a ragged point in its middle, its tears either side running up)
    const across = Math.abs(at - i - 0.5) * 2;
    const long = deep[i] * 0.55 + deep[i + 1] * 0.45;
    return 1 - worn * (0.1 + 0.55 * long) - worn * 0.22 * across ** 4 - (frays(u * 61, 3, 1) - 0.5) * worn * 0.75;
  };
}
