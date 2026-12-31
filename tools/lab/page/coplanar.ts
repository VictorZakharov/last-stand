// Surfaces drawn over each other (page/decorFaces.ts), as plain numbers: no three.js, so its unit tests run in node.
// Two faces of different parts lying in one plane, facing the same way, fight for the same pixels: the depth buffer
// can't tell which is in front, and the one drawn shows in patches that change as the camera moves (from play,
// Kenneth's on the curios: "odd 3d render flicker... overlapping"). A triangle is sampled at its middle and half way
// from it to each corner; a sample lying on another part's triangle (within `gap` of its plane, inside its edges,
// the two facing the same way) is a share of the first's area over the second. Faces back to back (a box on a
// shelf: its foot against the shelf's top) face opposite ways and hide each other, and aren't counted.

/** how near a sample may lie to another's plane to be on it (m), and how alike two faces' ways must be */
export const GAP = 0.0003;
const SAME_WAY = 0.995;
/** the grid the triangles are found by (m), and the most cells one is laid
 * into (a larger one is tried by every sample) */
const CELL = 0.01;
const CELLS_MOST = 4096;

/** Two parts drawn over each other: their ids, the area of the first lying on the second (m²), and where. */
export interface Overlap {
  a: number;
  b: number;
  area: number;
  at: [number, number, number];
}

/** A triangle's corners, its way (unit), its plane's offset and its area. */
interface Face {
  corners: number[];
  normal: number[];
  offset: number;
  area: number;
  part: number;
}

const sub = (a: number[], b: number[]): number[] => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: number[], b: number[]): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: number[], b: number[]): number[] =>
  [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** `triangles` (nine numbers each) as faces, each its part's (`parts`, one a triangle); those of no area left out. */
function facesOf(triangles: ArrayLike<number>, parts: ArrayLike<number>): Face[] {
  const faces: Face[] = [];
  for (let t = 0; t < parts.length; t++) {
    const corners = Array.from({ length: 9 }, (_, i) => triangles[t * 9 + i]);
    const [a, b, c] = [0, 3, 6].map((at) => corners.slice(at, at + 3));
    const n = cross(sub(b, a), sub(c, a));
    const length = Math.hypot(n[0], n[1], n[2]);
    if (length < 1e-12) continue;
    const normal = n.map((v) => v / length);
    faces.push({ corners, normal, offset: dot(normal, a), area: length / 2, part: parts[t] });
  }
  return faces;
}

/** Whether `p` lies within triangle `f`'s edges (as seen along its way). */
function inside(f: Face, p: number[]): boolean {
  const [a, b, c] = [0, 3, 6].map((at) => f.corners.slice(at, at + 3));
  for (const [from, to] of [[a, b], [b, c], [c, a]]) {
    if (dot(cross(sub(to, from), sub(p, from)), f.normal) < -1e-12) return false;
  }
  return true;
}

const keyOf = (x: number, y: number, z: number): string => `${x},${y},${z}`;
const cellOf = (v: number): number => Math.floor(v / CELL);

/**
 * Where faces of different parts lie on each other facing the same way: each pair of parts once, the area of the
 * first lying on the second summed. `triangles` is nine numbers a triangle (its corners), `parts` each one's part.
 */
export function overlapsOf(triangles: ArrayLike<number>, parts: ArrayLike<number>, gap = GAP): Overlap[] {
  const faces = facesOf(triangles, parts);
  const grid = new Map<string, number[]>();
  const everywhere: number[] = [];
  faces.forEach((f, i) => {
    const cells = cellsOf(f, gap);
    if (!cells) {
      everywhere.push(i);
      return;
    }
    for (const key of cells) {
      const list = grid.get(key) ?? [];
      list.push(i);
      grid.set(key, list);
    }
  });
  const found = new Map<string, Overlap>();
  for (const f of faces) {
    for (const p of samplesOf(f)) {
      const near = grid.get(keyOf(cellOf(p[0]), cellOf(p[1]), cellOf(p[2]))) ?? [];
      const under = [...near, ...everywhere].map((j) => faces[j]).find((g) => lies(f, g, p, gap));
      if (!under) continue;
      const key = `${f.part} ${under.part}`;
      const at: [number, number, number] = [p[0], p[1], p[2]];
      const overlap = found.get(key) ?? { a: f.part, b: under.part, area: 0, at };
      overlap.area += f.area / SAMPLES;
      found.set(key, overlap);
    }
  }
  return [...found.values()];
}

/**
 * `overlaps` with each two parts once, whichever lies on the other: the reading with the larger area. A small part's
 * samples all lie on a large one, whose own few miss it, so the pair is often found from the small one's side alone.
 */
export function eachPairOnce(overlaps: readonly Overlap[]): Overlap[] {
  const pairs = new Map<string, Overlap>();
  for (const overlap of overlaps) {
    const key = `${Math.min(overlap.a, overlap.b)} ${Math.max(overlap.a, overlap.b)}`;
    const kept = pairs.get(key);
    if (!kept || kept.area < overlap.area) pairs.set(key, overlap);
  }
  return [...pairs.values()];
}

/** the samples a triangle is read at */
const SAMPLES = 4;

/** A triangle's samples: its middle, and half way from it to each corner. */
function samplesOf(f: Face): number[][] {
  const middle = [0, 1, 2].map((axis) => (f.corners[axis] + f.corners[3 + axis] + f.corners[6 + axis]) / 3);
  const towards = (at: number): number[] => [0, 1, 2].map((axis) => (middle[axis] + f.corners[at + axis]) / 2);
  return [middle, towards(0), towards(3), towards(6)];
}

/** Whether sample `p` of face `f` lies on face `g` of another part, the two facing the same way. */
function lies(f: Face, g: Face, p: number[], gap: number): boolean {
  if (g.part === f.part || dot(g.normal, f.normal) < SAME_WAY) return false;
  return Math.abs(dot(g.normal, p) - g.offset) <= gap && inside(g, p);
}

/** The grid's cells face `f`'s box (grown by `gap`) covers, as keys (none: more than `CELLS_MOST`). */
function cellsOf(f: Face, gap: number): string[] | null {
  const corner = (axis: number): number[] => [f.corners[axis], f.corners[3 + axis], f.corners[6 + axis]];
  const lo = [0, 1, 2].map((axis) => cellOf(Math.min(...corner(axis)) - gap));
  const hi = [0, 1, 2].map((axis) => cellOf(Math.max(...corner(axis)) + gap));
  const span = (hi[0] - lo[0] + 1) * (hi[1] - lo[1] + 1) * (hi[2] - lo[2] + 1);
  if (span > CELLS_MOST) return null;
  const keys: string[] = [];
  for (let x = lo[0]; x <= hi[0]; x++) {
    for (let y = lo[1]; y <= hi[1]; y++) {
      for (let z = lo[2]; z <= hi[2]; z++) keys.push(keyOf(x, y, z));
    }
  }
  return keys;
}
