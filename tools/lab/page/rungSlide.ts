// `lab ladder`'s slide: how far a merged slot's painted map slides over it on each rung of the ladder of detail
// (src/entities/models/heroLadder.ts). At each kept triangle's middle, the map's place it interpolates is held to the
// whole surface's at the nearest point on its triangles: a rung that keeps the surface and its map places keeps the
// paint where it lay. Weighted by its shape alone, a fifth of the warrior's face slid more than 2% of its map from
// 1 cm (its eyes and brows moved, a beard grew); with its normals, colours and map places weighted, a twentieth.
import { Vec3, type Geometry, type Mesh } from './sceneApi.ts';

/** A painted slot's slide on one rung: the median (`mean`) and the most, in shares of its map. */
export interface Slide {
  piece: string;
  rung: number;
  mean: number;
  most: number;
  /** the share of its read triangles slid past `SLID` */
  slid: number;
}

/** a slide past this (a share of the map) is a triangle painted from the wrong part of it */
const SLID = 0.02;

/** the triangles read a piece, at most: every so many kept, so a large piece costs what a small one does */
const TRIANGLES_READ = 300;

/** A piece as a line names it: its mesh's name, or its parent's and its material's, and its points. */
function pieceName(mesh: Mesh, geometry: Geometry): string {
  const material = mesh.material as { name?: string; type?: string } | undefined;
  const parent = (mesh as { parent?: { name?: string } | null }).parent?.name ?? '';
  const name = mesh.name || `${parent}/${material?.name || material?.type || 'material'}`;
  return `${name} (${geometry.attributes.position.count} points)`;
}

/** Where on triangle `a, b, c` lies nearest `p`: its weights on the three corners (Ericson's closest point). */
function nearestOnTriangle(p: Vec3, a: Vec3, b: Vec3, c: Vec3): [number, number, number] {
  const ab = b.clone().sub(a);
  const ac = c.clone().sub(a);
  const ap = p.clone().sub(a);
  const d1 = ab.dot(ap);
  const d2 = ac.dot(ap);
  if (d1 <= 0 && d2 <= 0) return [1, 0, 0];
  const bp = p.clone().sub(b);
  const d3 = ab.dot(bp);
  const d4 = ac.dot(bp);
  if (d3 >= 0 && d4 <= d3) return [0, 1, 0];
  const vc = d1 * d4 - d3 * d2;
  if (vc <= 0 && d1 >= 0 && d3 <= 0) {
    const v = d1 / (d1 - d3);
    return [1 - v, v, 0];
  }
  const cp = p.clone().sub(c);
  const d5 = ab.dot(cp);
  const d6 = ac.dot(cp);
  if (d6 >= 0 && d5 <= d6) return [0, 0, 1];
  const vb = d5 * d2 - d1 * d6;
  if (vb <= 0 && d2 >= 0 && d6 <= 0) {
    const w = d2 / (d2 - d6);
    return [1 - w, 0, w];
  }
  const va = d3 * d6 - d5 * d4;
  if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) {
    const w = (d4 - d3) / (d4 - d3 + (d5 - d6));
    return [0, 1 - w, w];
  }
  const denominator = 1 / (va + vb + vc);
  const v = vb * denominator;
  const w = vc * denominator;
  return [1 - v - w, v, w];
}

/** A point of `geometry`, as a vector. */
function pointOf(geometry: Geometry, point: number): Vec3 {
  const position = geometry.attributes.position;
  return new Vec3(position.getX(point), position.getY(point), position.getZ(point));
}

/** The map's place on `geometry`'s whole surface nearest `p`: on its nearest triangle, by the corners' weights. */
function wholeMapAt(geometry: Geometry, triangles: Vec3[][], p: Vec3): [number, number] {
  const index = geometry.index!.array;
  const uv = geometry.attributes.uv;
  let best = 0;
  let bestWeights: [number, number, number] = [1, 0, 0];
  let bestSquared = Infinity;
  for (let triangle = 0; triangle < triangles.length; triangle++) {
    const [a, b, c] = triangles[triangle];
    const weights = nearestOnTriangle(p, a, b, c);
    const near = a.clone().multiplyScalar(weights[0])
      .addScaledVector(b, weights[1])
      .addScaledVector(c, weights[2]);
    const squared = near.distanceToSquared(p);
    if (squared < bestSquared) {
      bestSquared = squared;
      best = triangle;
      bestWeights = weights;
    }
  }
  const corners = [index[best * 3], index[best * 3 + 1], index[best * 3 + 2]];
  const at = (read: (point: number) => number): number =>
    read(corners[0]) * bestWeights[0] + read(corners[1]) * bestWeights[1] + read(corners[2]) * bestWeights[2];
  return [at((point) => uv.getX(point)), at((point) => uv.getY(point))];
}

/** How far `geometry`'s map slides under `index`: at each read triangle's middle, against the whole surface's. */
function slideOf(geometry: Geometry, index: ArrayLike<number>): { mean: number; most: number; slid: number } {
  const uv = geometry.attributes.uv;
  const whole = geometry.index!.array;
  const triangles: Vec3[][] = [];
  for (let at = 0; at < whole.length; at += 3) {
    triangles.push([pointOf(geometry, whole[at]), pointOf(geometry, whole[at + 1]), pointOf(geometry, whole[at + 2])]);
  }
  const count = index.length / 3;
  const step = Math.max(1, Math.floor(count / TRIANGLES_READ));
  const slides: number[] = [];
  for (let triangle = 0; triangle < count; triangle += step) {
    const corners = [index[triangle * 3], index[triangle * 3 + 1], index[triangle * 3 + 2]];
    const middle = (read: (point: number) => number): number =>
      (read(corners[0]) + read(corners[1]) + read(corners[2])) / 3;
    const p = pointOf(geometry, corners[0]).add(pointOf(geometry, corners[1])).add(pointOf(geometry, corners[2]))
      .multiplyScalar(1 / 3);
    const [u, v] = wholeMapAt(geometry, triangles, p);
    slides.push(Math.hypot(middle((point) => uv.getX(point)) - u, middle((point) => uv.getY(point)) - v));
  }
  const slid = slides.filter((slide) => slide > SLID).length / Math.max(1, slides.length);
  return { mean: medianOf(slides), most: Math.max(0, ...slides), slid };
}

/** The middle value of `values` (a seam's few wrapped triangles leave it alone, where they move a mean). */
function medianOf(values: number[]): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((one, other) => one - other);
  return sorted[Math.floor(sorted.length / 2)];
}

/** A merged slot's slide as drawn on a rung: `whole` its geometry at rung 0, `drawn` its geometry now, which shares
 *  its points (`heroAsOne.ts`); null where it isn't painted or isn't on a rung of its own. */
export function drawnSlide(mesh: Mesh, whole: Geometry, drawn: Geometry, rung: number): Slide | null {
  const material = mesh.material as { map?: unknown; alphaTest?: number } | undefined;
  if (!material?.map || material.alphaTest || drawn === whole || !drawn.index || !whole.attributes.uv) return null;
  return { piece: `drawn ${pieceName(mesh, whole)}`, rung, ...slideOf(whole, drawn.index.array) };
}
