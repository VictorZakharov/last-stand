// Surfaces lying on each other, as plain numbers (its unit tests run in Node): two triangles in one plane facing the
// same way fight for the same pixels, and which one shows changes as the camera moves. The area two of them share is
// clipped exactly, so a small face on a wall of two triangles counts as surely as one on a small face, and one face's
// own two triangles, which share an edge alone, count for nothing.

/** nearer than this (m) the depth buffer can't be trusted to tell two faces apart */
export const FIGHTS = 0.0008;
/** less than this in all (m²) is too little to be seen */
export const SEEN_AREA = 0.0004;

/** a wall's thickness and more (m): how far off a way out of one is looked for */
const WALL = 2.5;
/** two faces this near one another (m) are met at once */
const TOUCHING = 1e-4;

type Point = [number, number, number];

/** Two parts sharing a plane: which, how much of it (m²), and a point of it. */
export interface Shared {
  one: number;
  other: number;
  area: number;
  at: Point;
  /** the way the plane faces */
  way: Point;
}

/** Triangles, nine numbers each, and the part each is of. */
export interface Faces {
  corners: Float32Array;
  parts: Int32Array;
}

/** The faces' planes: their ways and how far along them each lies. */
interface Planes {
  normals: Float32Array;
  offsets: Float32Array;
}

function planesOf({ corners, parts }: Faces): Planes {
  const normals = new Float32Array(parts.length * 3);
  const offsets = new Float32Array(parts.length);
  for (let face = 0; face < parts.length; face++) {
    const k = face * 9;
    const ux = corners[k + 3] - corners[k], uy = corners[k + 4] - corners[k + 1], uz = corners[k + 5] - corners[k + 2];
    const vx = corners[k + 6] - corners[k], vy = corners[k + 7] - corners[k + 1], vz = corners[k + 8] - corners[k + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const length = Math.hypot(nx, ny, nz);
    if (length < 1e-9) continue;
    normals.set([nx / length, ny / length, nz / length], face * 3);
    offsets[face] = (nx * corners[k] + ny * corners[k + 1] + nz * corners[k + 2]) / length;
  }
  return { normals, offsets };
}

/** The faces that look one way, each way's in the order their planes lie. */
function byWay({ normals, offsets }: Planes): number[][] {
  const ways = new Map<string, number[]>();
  for (let face = 0; face < offsets.length; face++) {
    const [x, y, z] = [normals[face * 3], normals[face * 3 + 1], normals[face * 3 + 2]];
    if (!x && !y && !z) continue;
    const key = `${Math.round(x * 200)},${Math.round(y * 200)},${Math.round(z * 200)}`;
    const list = ways.get(key);
    if (list) list.push(face);
    else ways.set(key, [face]);
  }
  for (const list of ways.values()) list.sort((a, b) => offsets[a] - offsets[b]);
  return [...ways.values()];
}

type Flat = [number, number][];

/** A face's corners on the two axes across `axis`, anticlockwise. */
function flattened(corners: Float32Array, face: number, axis: number): Flat {
  const [u, v] = [(axis + 1) % 3, (axis + 2) % 3];
  const flat: Flat = [0, 3, 6].map((k) => [corners[face * 9 + k + u], corners[face * 9 + k + v]]);
  return areaOf(flat) < 0 ? flat.reverse() : flat;
}

function areaOf(flat: Flat): number {
  let twice = 0;
  flat.forEach(([x, y], k) => {
    const [nextX, nextY] = flat[(k + 1) % flat.length];
    twice += x * nextY - nextX * y;
  });
  return twice / 2;
}

/** What of `one` lies within `other`, both convex and anticlockwise (Sutherland and Hodgman's clip). */
function clipped(one: Flat, other: Flat): Flat {
  let left = one;
  for (let k = 0; k < other.length && left.length; k++) {
    const [ax, ay] = other[k];
    const [bx, by] = other[(k + 1) % other.length];
    const side = ([x, y]: [number, number]): number => (bx - ax) * (y - ay) - (by - ay) * (x - ax);
    const next: Flat = [];
    left.forEach((from, j) => {
      const to = left[(j + 1) % left.length];
      const [begins, ends] = [side(from), side(to)];
      if (begins >= 0) next.push(from);
      if (begins * ends < 0) {
        const share = begins / (begins - ends);
        next.push([from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share]);
      }
    });
    left = next;
  }
  return left;
}

/** Whether two faces' boxes meet. */
function near(corners: Float32Array, one: number, other: number): boolean {
  for (let axis = 0; axis < 3; axis++) {
    const [a, b, c] = [corners[one * 9 + axis], corners[one * 9 + 3 + axis], corners[one * 9 + 6 + axis]];
    const [d, e, f] = [corners[other * 9 + axis], corners[other * 9 + 3 + axis], corners[other * 9 + 6 + axis]];
    if (Math.max(a, b, c) < Math.min(d, e, f) - FIGHTS || Math.min(a, b, c) > Math.max(d, e, f) + FIGHTS) return false;
  }
  return true;
}

/** the cells the faces are looked up in (m), and the most of them one face is told in: a larger is looked at always */
const CELL = 1;
const CELLS_MOST = 3000;

/** The faces by the cells their boxes touch, so a ray looks only at those it passes. */
interface Cells {
  by: Map<number, number[]>;
  always: number[];
  least: Point;
  most: Point;
  seen: Int32Array;
  casts: number;
}

/** the cell at (i, j, k) as one number */
const cellKey = (i: number, j: number, k: number): number => ((i + 512) * 1024 + j + 512) * 1024 + k + 512;
const cellOf = (value: number): number => Math.max(-512, Math.min(511, Math.floor(value / CELL)));

function cellsOf(corners: Float32Array): Cells {
  const count = corners.length / 9;
  const by = new Map<number, number[]>();
  const always: number[] = [];
  const [least, most]: [Point, Point] = [[Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity]];
  for (let face = 0; face < count; face++) {
    const bounds = [0, 1, 2].map((axis) => {
      const values = [0, 3, 6].map((k) => corners[face * 9 + k + axis]);
      const [low, high] = [Math.min(...values), Math.max(...values)];
      least[axis] = Math.min(least[axis], low);
      most[axis] = Math.max(most[axis], high);
      return [cellOf(low - 1e-3), cellOf(high + 1e-3)];
    });
    const [[x0, x1], [y0, y1], [z0, z1]] = bounds;
    if ((x1 - x0 + 1) * (y1 - y0 + 1) * (z1 - z0 + 1) > CELLS_MOST) {
      always.push(face);
      continue;
    }
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) {
      const key = cellKey(x, y, z);
      const list = by.get(key);
      if (list) list.push(face);
      else by.set(key, [face]);
    }
  }
  return { by, always, least, most, seen: new Int32Array(count), casts: 0 };
}

/** Every face whose cells a ray from `from` going `way` passes within `reach`, each once. */
function* passed(cells: Cells, from: Point, way: Point, reach: number): Generator<number, void, undefined> {
  const { by, always, least, most, seen } = cells;
  const cast = ++cells.casts;
  yield* always;
  const at = from.map(cellOf) as Point;
  const step = way.map(Math.sign) as Point;
  const across = way.map((part) => (part ? CELL / Math.abs(part) : Infinity)) as Point;
  const next = way.map((part, k) =>
    (part ? ((part > 0 ? (at[k] + 1) * CELL - from[k] : from[k] - at[k] * CELL) / Math.abs(part)) : Infinity)) as Point;
  for (let far = 0; far <= reach;) {
    for (const face of by.get(cellKey(at[0], at[1], at[2])) ?? []) {
      if (seen[face] === cast) continue;
      seen[face] = cast;
      yield face;
    }
    const axis = next[0] <= next[1] && next[0] <= next[2] ? 0 : next[1] <= next[2] ? 1 : 2;
    far = next[axis];
    next[axis] += across[axis];
    at[axis] += step[axis];
    if (at[axis] < cellOf(least[axis]) - 1 || at[axis] > cellOf(most[axis]) + 1) return;
  }
}

const cellsKept = new WeakMap<Faces, Cells>();

/** The part a point is inside of, where nothing is seen, or -1: on its way out, within `reach` (m), it leaves
 *  more than it has entered. (By the first thing met alone, a wall's stump inside a tower's foot made the foot's inside
 *  look open.) */
function buried(faces: Faces, planes: Planes, from: Point, way: Point, reach = Infinity): number {
  const { corners, parts } = faces;
  const { normals, offsets } = planes;
  const cells = cellsKept.get(faces) ?? cellsOf(corners);
  cellsKept.set(faces, cells);
  const met: { far: number; leaves: number; part: number }[] = [];
  for (const face of passed(cells, from, way, reach)) {
    const k = face * 3;
    const along = normals[k] * way[0] + normals[k + 1] * way[1] + normals[k + 2] * way[2];
    if (Math.abs(along) < 1e-4) continue;
    const off = offsets[face] - (normals[k] * from[0] + normals[k + 1] * from[1] + normals[k + 2] * from[2]);
    const far = off / along;
    if (far <= 0 || far > reach) continue;
    const at: Point = [from[0] + way[0] * far, from[1] + way[1] * far, from[2] + way[2] * far];
    if (!holds(corners, normals, face, at)) continue;
    met.push({ far: Math.round(far / TOUCHING), leaves: Math.sign(along), part: parts[face] });
  }
  // (a box standing on the ground: its foot, left, and the ground, entered, lie at one distance)
  met.sort((one, other) => one.far - other.far || other.leaves - one.leaves || one.part - other.part);
  let left = 0;
  for (let k = 0; k < met.length; k++) {
    // (a ray through the line two of a part's triangles share meets both)
    const last = met[k - 1];
    if (k && met[k].far === last.far && met[k].leaves === last.leaves && met[k].part === last.part) continue;
    left += met[k].leaves;
    if (left > 0) return met[k].part;
  }
  return -1;
}

const planesKept = new WeakMap<Faces, Planes>();

/** The part of `faces` that `point` is inside of (what it meets first going `way` is met from behind), or -1. */
export function insideSolid(faces: Faces, point: Point, way: Point): number {
  const planes = planesKept.get(faces) ?? planesOf(faces);
  planesKept.set(faces, planes);
  return buried(faces, planes, point, way, WALL);
}

/** Whether `point`, on a face's plane, lies within its edges. */
function holds(corners: Float32Array, normals: Float32Array, face: number, point: Point): boolean {
  const [nx, ny, nz] = [normals[face * 3], normals[face * 3 + 1], normals[face * 3 + 2]];
  for (let k = 0; k < 9; k += 3) {
    const a = face * 9 + k;
    const b = face * 9 + ((k + 3) % 9);
    const ex = corners[b] - corners[a], ey = corners[b + 1] - corners[a + 1], ez = corners[b + 2] - corners[a + 2];
    const px = point[0] - corners[a], py = point[1] - corners[a + 1], pz = point[2] - corners[a + 2];
    const turn = (ey * pz - ez * py) * nx + (ez * px - ex * pz) * ny + (ex * py - ey * px) * nz;
    // (a little past an edge still counts: a point on the line between a wall's two triangles is on one of them)
    if (turn < -1e-5 * Math.hypot(ex, ey, ez)) return false;
  }
  return true;
}

/** Every two parts of `faces` that share a plane where it's seen, the largest first. */
export function sharedPlanes(faces: Faces): Shared[] {
  const { corners, parts } = faces;
  const planes = planesOf(faces);
  const found = new Map<string, Shared>();
  const pair = (one: number, other: number): void => {
    if (!near(corners, one, other)) return;
    const normal: Point = [0, 1, 2].map((k) => planes.normals[one * 3 + k]) as Point;
    const axis = [0, 1, 2].reduce((most, k) => (Math.abs(normal[k]) > Math.abs(normal[most]) ? k : most), 0);
    const both = clipped(flattened(corners, one, axis), flattened(corners, other, axis));
    if (both.length < 3) return;
    const area = Math.abs(areaOf(both) / normal[axis]);
    if (area < 1e-6) return;
    const middle = [0, 1].map((k) => both.reduce((sum, at) => sum + at[k], 0) / both.length);
    // (its middle, and near each of its corners: a face half behind a post is seen beside it)
    const spots = [middle, ...both.map((at) => [0, 1].map((k) => middle[k] + (at[k] - middle[k]) * 0.8))];
    const lifted = spots.map((spot) => {
      const point: Point = [0, 0, 0];
      const [u, v] = [(axis + 1) % 3, (axis + 2) % 3];
      [point[u], point[v]] = spot;
      point[axis] = (planes.offsets[one] - normal[u] * point[u] - normal[v] * point[v]) / normal[axis];
      return point.map((value, k) => value + normal[k] * (FIGHTS * 2)) as Point;
    });
    const seen = lifted.find((point) => buried(faces, planes, point, normal) < 0);
    if (!seen) return;
    const [a, b] = [parts[one], parts[other]].sort((x, y) => x - y);
    const key = `${a} ${b} ${normal.map((n) => Math.round(n * 20))} ${Math.round(planes.offsets[one] * 200)}`;
    const shared = found.get(key) ?? { one: a, other: b, area: 0, at: seen, way: normal };
    shared.area += area;
    found.set(key, shared);
  };
  for (const way of byWay(planes)) {
    for (let k = 0; k < way.length; k++) {
      for (let j = k + 1; j < way.length && planes.offsets[way[j]] - planes.offsets[way[k]] <= FIGHTS; j++) {
        pair(way[k], way[j]);
      }
    }
  }
  return [...found.values()].filter(({ area }) => area >= SEEN_AREA).sort((a, b) => b.area - a.area);
}
