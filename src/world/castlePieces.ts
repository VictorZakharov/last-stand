// The castle's stones (data/houses/castle.ts), made in code from seeds as the room is first built: each kind one dense
// mesh, placed thousands of times (world/castleLayout.ts) and drawn by Bulwark's virtual geometry
// (engine/clustered.ts), which draws each placed stone at the level of detail its pixels ask for. A dressed stone is
// a box with its arrises barely rounded, its shape as a mason leaves it seen from walking distance (out/refs): its
// face a few millimetres off flat, its arrises crisp but for flat chunks broken out of them, a corner in three
// spalled, every kind its own from its seed; its millimetres (the drag's lines, pits, grain) are its maps'
// (world/castleMaps.ts), not triangles. Its triangles go where they're seen: rows 5 mm by 8 mm on its faces, a stone
// buried in a wall left without a back and its top, bottom and ends fine only in the few centimetres behind its face
// that a joint shows. A boulder is a block broken out of its bed: a rounded box split along a few planes, its beds'
// ledges along its sides, weathered. Each is one welded mesh: its corners shared along every seam, so its normals run
// smooth across them and the simplifier leaves no crack. Made in a worker (world/castleStones.worker.ts), with its
// levels.

/** A stone's size (m: across, high, deep), its arrises' rounding (m) and its seed. */
export interface StoneKind {
  size: [number, number, number];
  round: number;
  seed: number;
  /** buried in a wall but for its face: no back, its top, bottom and ends fine only behind its face */
  open?: boolean;
  /** laid flat and walked on (a paving slab): rubbed smooth, no tool's lines, no broken arrises */
  plain?: boolean;
  /** its rows across the tool's lines and along them where not `ROWS`' (m): a stone seen from no nearer than a
   *  few metres */
  rows?: { across: number; along: number };
  /** a boulder: broken and weathered, not dressed, its cells along each side */
  boulder?: { cells: number };
  /** a column's drum: the box bent round an upright axis, its length the way round (2 pi its depth), its depth from
   *  the axis out to its face, its top and bottom fine only behind its face */
  drum?: boolean;
  /** a cushion capital: its lower half drawn round, at its foot a circle of this radius (m; its length its depth) */
  cushion?: number;
}

/** a dressed stone's rows: across the tool's lines and along them (m), and the band behind its face a joint shows */
const ROWS = { across: 0.005, along: 0.008, band: 0.03, bandStep: 0.005 };

/** A hash of three integers and a seed to [0, 1). */
function hash(x: number, y: number, z: number, seed: number): number {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647) ^ Math.imul(seed, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const smooth = (t: number): number => t * t * (3 - 2 * t);

/** Value noise in three dimensions, in [-1, 1]. */
function noise(x: number, y: number, z: number, seed: number): number {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  const fx = smooth(x - ix), fy = smooth(y - iy), fz = smooth(z - iz);
  const at = (dx: number, dy: number, dz: number): number => hash(ix + dx, iy + dy, iz + dz, seed);
  const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
  const x00 = lerp(at(0, 0, 0), at(1, 0, 0), fx), x10 = lerp(at(0, 1, 0), at(1, 1, 0), fx);
  const x01 = lerp(at(0, 0, 1), at(1, 0, 1), fx), x11 = lerp(at(0, 1, 1), at(1, 1, 1), fx);
  return lerp(lerp(x00, x10, fy), lerp(x01, x11, fy), fz) * 2 - 1;
}

/** Noise summed over `octaves`, each twice as fine and half as deep. */
function layered(x: number, y: number, z: number, seed: number, octaves: number): number {
  let sum = 0, depth = 0.5, scale = 1;
  for (let o = 0; o < octaves; o++) {
    sum += noise(x * scale, y * scale, z * scale, seed + o * 31) * depth;
    depth /= 2;
    scale *= 2;
  }
  return sum;
}

/** A boulder's surface at `p` (m) where the rock split: moved onto each of a few planes it lies beyond, so each
 *  break is flat and meets the next at a sharp edge. */
function split(kind: StoneKind, p: number[]): number[] {
  const s = kind.seed, at = p.slice();
  for (let pass = 0; pass < 2; pass++) {
    for (let plane = 0; plane < 9; plane++) {
      const a = hash(plane, s, 1, 3) * Math.PI * 2, b = Math.acos(hash(plane, s, 2, 5) * 1.6 - 0.8);
      const d = [Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a)];
      const reach = Math.abs(d[0]) * kind.size[0] / 2 + Math.abs(d[1]) * kind.size[1] / 2
        + Math.abs(d[2]) * kind.size[2] / 2;
      const beyond = at[0] * d[0] + at[1] * d[1] + at[2] * d[2] - reach * (0.35 + hash(plane, s, 4, 9) * 0.35);
      if (beyond > 0) for (let axis = 0; axis < 3; axis++) at[axis] -= d[axis] * beyond;
    }
  }
  return at;
}

/** How far a stone's surface at `p` (its rest place, m) sinks below the rounded box it's made from (m). */
function dressing(kind: StoneKind, p: number[], normal: number[], edge: number, second: number): number {
  const s = kind.seed;
  const [x, y, z] = p;
  if (kind.boulder) {
    // (weathered once split (`split`): its beds' ledges along its sides, low lumps, then pits and grain)
    // (beds of uneven thickness, their lines wandering)
    const bed = (y + noise(x * 1.5, 0, z * 1.5, s + 3) * 0.2) / 0.38 + noise(0, y * 2, 0, s + 5) * 0.8;
    const ledge = Math.abs(normal[1]) < 0.6
      ? (bed - Math.floor(bed)) ** 3 * 0.014 * (0.5 + noise(x * 3, y, z * 3, s + 6)) : 0;
    return ledge + layered(x * 1.3, y * 1.3, z * 1.3, s, 3) * 0.03 + layered(x * 9, y * 9, z * 9, s + 7, 3) * 0.015
      + Math.abs(noise(x * 30, y * 30, z * 30, s + 11)) * 0.006;
  }
  // (what a mason leaves that's centimetres, seen from walking distance; the millimetres, the drag's lines, pits and
  // grain, are the maps': world/castleMaps.ts)
  // (the face's lie: a few millimetres off flat, broadly, as a face dressed by hand is; its arrises crisp)
  const lie = (layered(x * 2.2, y * 2.2, z * 2.2, s + 7, 3) + 0.5) * (kind.plain ? 0.0015 : 0.004);
  // (the arrises broken: a flat chunk out of one stretch in five, 2 to 6 cm into the face, coming to a point at both
  // ends of its stretch)
  const chunk = 0.13, wobble = noise(x * 9, y * 9, z * 9, s + 11) * 0.02;
  const [bx, by, bz] = [x + wobble, y - wobble, z + wobble].map((c) => Math.floor(c / chunk));
  const taper = Math.min(...[x + wobble, y - wobble, z + wobble]
    .map((c) => Math.sin(Math.PI * (c / chunk - Math.floor(c / chunk)))));
  const width = hash(bx, by, bz, s + 9) < 0.2 && !kind.plain
    ? (0.02 + hash(bx, by, bz, s + 10) * 0.04) * Math.sqrt(Math.max(0, taper)) : 0;
  const chips = edge < width ? (width - edge) * (0.45 + hash(bx, by, bz, s + 12) * 0.3) : 0;
  // (the corners knocked off: a flat spall across one in three, 2 to 6 cm)
  const corner = [x, y, z].reduce((sum, c, axis) => sum + (c > 0 ? 1 << axis : 0), 0);
  const reach = hash(corner, s, 31, 7) < 0.3 && !kind.plain && !kind.drum ? 0.02 + hash(corner, s, 32, 7) * 0.04 : 0;
  const off = reach ? (edge + second) / reach : 2;
  const bite = off < 1 ? (1 - off) * reach * 0.4 : 0;
  return lie + Math.max(chips, bite);
}

/** A stone's mesh: three floats a corner of each, three indices a triangle. */
export interface StoneMesh { positions: Float32Array; normals: Float32Array; index: Uint32Array }

/** The kind's mesh, welded, its normals each corner's faces' summed by their areas. */
export function stoneMesh(kind: StoneKind): StoneMesh {
  const [sx, sy, sz] = kind.size;
  const half = [sx / 2, sy / 2, sz / 2];
  // (a drum's ends meet each other round its axis: no rounding there)
  const inner = half.map((h, axis) => (kind.drum && axis === 0 ? h : Math.max(h - kind.round, 0)));
  // (each axis's rows, shared by every face it runs along, so faces meet corner to corner: a boulder's even, a
  // dressed stone's 6 mm along its length, 2 mm up its height and, buried, along its depth fine only behind its face)
  const even = (h: number, count: number): number[] =>
    Array.from({ length: count + 1 }, (_, i) => -h + 2 * h * i / count);
  const step = (h: number, size: number, keep: number): number[] => {
    const rows = even(h, Math.max(2, Math.round(2 * h / size)));
    // (the rounding's turn kept in the rows: where the arris begins)
    return [...new Set([...rows, -keep, keep].map((v) => Math.round(v * 1e6) / 1e6))].sort((a, b) => a - b);
  };
  const { across, along } = kind.rows ?? ROWS;
  const rows = kind.boulder
    ? half.map((h) => even(h, kind.boulder!.cells))
    : [step(half[0], along, inner[0]), step(half[1], across, inner[1]), kind.open || kind.drum
      ? [-half[2], -half[2] / 3, half[2] / 3, ...even(ROWS.band / 2, Math.round(ROWS.band / ROWS.bandStep))
        .map((v) => half[2] - ROWS.band / 2 + v)]
      : step(half[2], along, inner[2])];
  const faces: { axis: number; sign: number }[] = [];
  for (let axis = 0; axis < 3; axis++) for (const sign of [1, -1]) {
    const hidden = (kind.open || kind.drum) && axis === 2 && sign < 0;
    if (!hidden && !(kind.drum && axis === 0)) faces.push({ axis, sign });
  }
  const positions: number[] = [], index: number[] = [];
  const welded = new Map<string, number>();
  const corner = (p: number[]): number => {
    // (a drum's two ends one seam round its axis)
    if (kind.drum && p[0] > half[0] - 1e-9) p = [-half[0], p[1], p[2]];
    const key = `${Math.round(p[0] * 1e5)},${Math.round(p[1] * 1e5)},${Math.round(p[2] * 1e5)}`;
    let at = welded.get(key);
    if (at === undefined) {
      at = positions.length / 3;
      welded.set(key, at);
      positions.push(p[0], p[1], p[2]);
    }
    return at;
  };
  for (const { axis, sign } of faces) {
    const u = (axis + 1) % 3, v = (axis + 2) % 3;
    const nu = rows[u].length - 1, nv = rows[v].length - 1;
    const grid: number[] = [];
    for (let j = 0; j <= nv; j++) {
      for (let i = 0; i <= nu; i++) {
        const q = [0, 0, 0];
        q[axis] = sign * half[axis];
        q[u] = rows[u][i];
        q[v] = rows[v][j];
        grid.push(corner(q));
      }
    }
    for (let j = 0; j < nv; j++) {
      for (let i = 0; i < nu; i++) {
        const b = grid[j * (nu + 1) + i], c = grid[j * (nu + 1) + i + 1];
        const d = grid[(j + 1) * (nu + 1) + i], e = grid[(j + 1) * (nu + 1) + i + 1];
        if (sign > 0) index.push(b, c, e, b, e, d);
        else index.push(b, e, c, b, d, e);
      }
    }
  }
  // --- each corner moved onto the rounded box, then sunk by its dressing ---
  const count = positions.length / 3;
  for (let k = 0; k < count; k++) {
    const p = [positions[k * 3], positions[k * 3 + 1], positions[k * 3 + 2]];
    const core = p.map((c, a) => Math.min(Math.max(c, -inner[a]), inner[a]));
    const out = p.map((c, a) => c - core[a]);
    const length = Math.hypot(out[0], out[1], out[2]);
    const n = length > 1e-9 ? out.map((c) => c / length) : [0, 0, 0];
    const rounded = core.map((c, a) => c + n[a] * kind.round);
    const surface = kind.boulder ? split(kind, rounded) : rounded;
    // (how far from the nearest edge, along the face: the box's sides less the point's reach)
    // (and from the next, toward the corner)
    const [edge, second] = kind.boulder ? [1, 1] : [0, 1, 2].map((a) =>
      Math.abs(n[a]) > 0.7 || (kind.drum && a === 0) ? Infinity : half[a] - Math.abs(surface[a])).sort((a, b) => a - b);
    const sink = dressing(kind, surface, n, edge, second);
    for (let a = 0; a < 3; a++) positions[k * 3 + a] = surface[a] - n[a] * sink;
    if (kind.drum) {
      // (bent round the axis: along its length the way round, its depth out from the axis)
      const angle = positions[k * 3] / half[0] * Math.PI, out = positions[k * 3 + 2] + half[2];
      positions[k * 3] = Math.sin(angle) * out;
      positions[k * 3 + 2] = Math.cos(angle) * out;
    }
    if (kind.cushion) {
      // (from its square at the top to the shaft's circle at its foot, rounding down as a cushion does)
      const x = positions[k * 3], z = positions[k * 3 + 2], length = Math.hypot(x, z);
      const square = Math.max(Math.abs(x), Math.abs(z)), down = (half[1] - positions[k * 3 + 1]) / (2 * half[1]);
      if (length > 1e-6) {
        const round = kind.cushion * square / half[0], w = Math.min(Math.max(down, 0), 1) ** 2;
        const scale = (length + (round - length) * w) / length;
        positions[k * 3] = x * scale;
        positions[k * 3 + 2] = z * scale;
      }
    }
  }
  const normals = new Float32Array(positions.length);
  for (let t = 0; t < index.length; t += 3) {
    const [a, b, c] = [index[t] * 3, index[t + 1] * 3, index[t + 2] * 3];
    const u = [0, 1, 2].map((k) => positions[b + k] - positions[a + k]);
    const v = [0, 1, 2].map((k) => positions[c + k] - positions[a + k]);
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    for (const corner of [a, b, c]) for (let k = 0; k < 3; k++) normals[corner + k] += n[k];
  }
  for (let k = 0; k < normals.length; k += 3) {
    const length = Math.hypot(normals[k], normals[k + 1], normals[k + 2]) || 1;
    normals[k] /= length; normals[k + 1] /= length; normals[k + 2] /= length;
  }
  return { positions: new Float32Array(positions), normals, index: new Uint32Array(index) };
}
