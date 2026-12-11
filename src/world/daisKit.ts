// The central dais's dressing that the battlegrounds share (cryptDais.ts, forestDais.ts): its stones cut as slabs
// with chamfered tops, laid as a kerb round its tiers' edges and in courses round its circle; strokes laid as glowing
// ribbons on a stone's face; the stroke alphabet its circles and stones are carved in; and the circle's glow drawn as
// two pictures, its lit lines and the channels they're cut in.
import { CanvasTexture, Color, floats, Geometry, Material, mergeGeometries, Mesh, Node, Vec2, Vec3 } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { canvasOf, ctx2d, textureFromCanvas } from '../core/textures';
import { mulberry, TAU } from '../util';

/** A stroke of a glyph, from (u, v) to (u, v) in its cell: u across 0 to 1, v up 0 to 1. */
export type Stroke = readonly [number, number, number, number];

/** the branches a glyph's stave may carry, in its cell (each from the stave out, down or across) */
const BRANCHES: Stroke[] = [
  [0.5, 1, 1, 0.75], [0.5, 1, 0, 0.75], [0.5, 0.75, 1, 0.5], [0.5, 0.75, 0, 0.5],
  [0.5, 0.5, 1, 0.25], [0.5, 0.5, 0, 0.25], [0.5, 0.5, 1, 0.75], [0.5, 0.25, 0, 0.5],
  [0.15, 0.6, 0.85, 0.6], [0.5, 1, 0.85, 1], [0.5, 0, 0.15, 0], [0.5, 0.35, 0.95, 0.35],
];

/** A glyph of the dais's own script, `rng`'s: a stave up its middle and one to three branches off it. */
export function glyph(rng: () => number): Stroke[] {
  const strokes: Stroke[] = [[0.5, 0, 0.5, 1]];
  const n = 1 + Math.floor(rng() * 3);
  const left = [...BRANCHES];
  for (let k = 0; k < n; k++) strokes.push(left.splice(Math.floor(rng() * left.length), 1)[0]);
  return strokes;
}

// ---- slabs ----------------------------------------------------------------------------------------------------

/** `outline` (x, z) moved in by `by` along each edge's normal, each corner where its two edges' moved lines meet. */
function inset(outline: readonly Vec2[], by: number): Vec2[] {
  const n = outline.length, ccw = shapes.area(outline) > 0 ? 1 : -1;
  const lines = outline.map((p, i) => {
    const q = outline[(i + 1) % n], d = new Vec2(q.x - p.x, q.y - p.y).normalize();
    // (left of the edge is inside an outline wound counter-clockwise)
    const inward = new Vec2(-d.y * ccw, d.x * ccw);
    return { p: new Vec2(p.x + inward.x * by, p.y + inward.y * by), d, inward };
  });
  return outline.map((p, i) => {
    const a = lines[(i + n - 1) % n], b = lines[i];
    const cross = a.d.x * b.d.y - a.d.y * b.d.x;
    // (edges nearly in line: the corner moved straight in)
    if (Math.abs(cross) < 1e-4) return new Vec2(p.x + b.inward.x * by, p.y + b.inward.y * by);
    const t = ((b.p.x - a.p.x) * b.d.y - (b.p.y - a.p.y) * b.d.x) / cross;
    return new Vec2(a.p.x + a.d.x * t, a.p.y + a.d.y * t);
  });
}

/**
 * A stone cut to `outline` (x, z, a simple ring of points, either way round), its top at `top` with its edges
 * chamfered `chamfer` in and down, its sides down to `top - depth`, open below (it's set into what it lies on). Its
 * top and chamfers are mapped in metres on x and z, its sides along their edge and down, `texel` a metre. Every face
 * is turned out: a triangle wound the other way is turned over, so the outline's winding never matters.
 */
export function slab(outline: readonly Vec2[], top: number, chamfer: number, depth: number, texel: number, look?: SlabLook): Geometry {
  const pos: number[] = [], uv: number[] = [];
  const mid = outline.reduce((s, p) => s.add(p), new Vec2()).multiplyScalar(1 / outline.length);
  // (a slab's own turn, mirror and place on its map: no two slabs show the same bit of it)
  const turn = look?.turn ?? 0, flip = look?.flip ? -1 : 1, [du, dv] = look?.offset ?? [0, 0];
  const remap = (uvs: number[]): number[] => {
    if (!look) return uvs;
    const out: number[] = [];
    for (let i = 0; i < 6; i += 2) {
      const u = uvs[i] * flip, v = uvs[i + 1];
      const [a, b] = turn === 0 ? [u, v] : turn === 1 ? [-v, u] : turn === 2 ? [-u, -v] : [v, -u];
      out.push(a + du, b + dv);
    }
    return out;
  };
  const put = (a: Vec3, b: Vec3, c: Vec3, out: Vec3, uvs0: number[]) => {
    const n = new Vec3().subVectors(b, a).cross(new Vec3().subVectors(c, a));
    const uvs = remap(uvs0);
    const flipped = n.dot(out) < 0, [p, q, r] = flipped ? [a, c, b] : [a, b, c];
    pos.push(p.x, p.y, p.z, q.x, q.y, q.z, r.x, r.y, r.z);
    uv.push(...(flipped ? [uvs[0], uvs[1], uvs[4], uvs[5], uvs[2], uvs[3]] : uvs));
  };
  const onTop = (p: Vec3) => [p.x * texel, p.z * texel];
  const inner = inset(outline, chamfer);
  const lip = top - chamfer, foot = top - depth, up = new Vec3(0, 1, 0);
  const at = (p: Vec2, y: number) => new Vec3(p.x, y, p.y);
  // the top
  for (const [i, j, k] of shapes.triangulate(inner.map((p) => p.clone()), [])) {
    const a = at(inner[i], top), b = at(inner[j], top), c = at(inner[k], top);
    put(a, b, c, up, [...onTop(a), ...onTop(b), ...onTop(c)]);
  }
  // each edge's chamfer and side, turned out from the stone's middle
  let along = 0;
  for (let i = 0; i < outline.length; i++) {
    const j = (i + 1) % outline.length, p = outline[i], q = outline[j];
    const half = new Vec2((p.x + q.x) / 2 - mid.x, (p.y + q.y) / 2 - mid.y);
    const out = new Vec3(half.x, 0, half.y).normalize();
    const slope = out.clone().add(up).normalize();
    const a = at(inner[i], top), b = at(inner[j], top), c = at(q, lip), d = at(p, lip);
    put(a, b, c, slope, [...onTop(a), ...onTop(b), ...onTop(c)]);
    put(a, c, d, slope, [...onTop(a), ...onTop(c), ...onTop(d)]);
    const len = p.distanceTo(q), u0 = along * texel, u1 = (along + len) * texel;
    along += len;
    const e = at(q, foot), f = at(p, foot);
    put(d, c, e, out, [u0, lip * texel, u1, lip * texel, u1, foot * texel]);
    put(d, e, f, out, [u0, lip * texel, u1, foot * texel, u0, foot * texel]);
  }
  const g = new Geometry();
  g.setAttribute('position', floats(pos, 3));
  g.setAttribute('uv', floats(uv, 2));
  g.computeVertexNormals();
  return g;
}

/** an arc of points at radius `r` from angle `a0` to `a1` (rad, x = cos, z = sin), `steps` + 1 of them */
const arc = (r: number, a0: number, a1: number, steps: number): Vec2[] =>
  Array.from({ length: steps + 1 }, (_, k) => {
    const a = a0 + ((a1 - a0) * k) / steps;
    return new Vec2(Math.cos(a) * r, Math.sin(a) * r);
  });

/** A ring's stones, how its courses are laid: the radii between courses (the first the middle stone's), a stone's
 *  length round its course (m, give or take `vary` of it), and the joint between stones (m, as wide at every radius). */
export interface Courses { radii: readonly number[]; length: number; vary: number; joint: number }

/** The outlines of the stones of a round inlay laid in courses round a middle stone (x, z about its middle), each
 *  course's joints staggered from the last's by `rng`. */
export function courseOutlines({ radii, length, vary, joint }: Courses, rng: () => number): Vec2[][] {
  const half = joint / 2;
  const stones: Vec2[][] = [arc(radii[0] - half, 0, TAU, 28).slice(0, 28)];
  for (let c = 0; c + 1 < radii.length; c++) {
    const r0 = radii[c] + half, r1 = radii[c + 1] - half;
    const n = Math.max(3, Math.round((TAU * (r0 + r1)) / 2 / length));
    // the joints' angles: even shares of the ring, each moved by up to `vary` of a share, the course turned at random
    const turn = rng() * TAU, cuts = Array.from({ length: n }, (_, k) => turn + ((k + (rng() - 0.5) * vary) / n) * TAU);
    for (let k = 0; k < n; k++) {
      const a0 = cuts[k], a1 = k + 1 < n ? cuts[k + 1] : cuts[0] + TAU;
      const steps = Math.max(1, Math.ceil(((a1 - a0) * r1) / 0.25));
      stones.push([
        ...arc(r1, a0 + half / r1, a1 - half / r1, steps),
        ...arc(r0, a1 - half / r0, a0 + half / r0, steps),
      ]);
    }
  }
  return stones;
}

/** The outlines of a kerb of stones round a square (x, z about its middle): a band `width` wide in from `half`, a
 *  square stone at each corner, the sides between in stones `length` long give or take `vary` of it, `joint` between
 *  (their outer faces whole, at `half`: they're the tier's sides). */
export function kerbOutlines(half: number, width: number, length: number, vary: number, joint: number, rng: () => number): Vec2[][] {
  const j = joint / 2, inner = half - width, stones: Vec2[][] = [];
  const rect = (x0: number, z0: number, x1: number, z1: number) =>
    [new Vec2(x0, z0), new Vec2(x1, z0), new Vec2(x1, z1), new Vec2(x0, z1)];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    // (its outer faces untrimmed: they're the tier's sides)
    const [x0, x1] = sx > 0 ? [inner + j, half] : [-half, -inner - j];
    const [z0, z1] = sz > 0 ? [inner + j, half] : [-half, -inner - j];
    stones.push(rect(x0, z0, x1, z1));
  }
  for (const [alongX, o] of [[true, 1], [true, -1], [false, 1], [false, -1]] as const) {
    // each side's stones along it, from one corner stone to the next: along x at z = ±(inner to half), or along z
    const n = Math.max(1, Math.round((2 * inner) / length));
    const cuts = [-inner];
    for (let k = 1; k < n; k++) cuts.push(-inner + ((k + (rng() - 0.5) * vary) / n) * 2 * inner);
    cuts.push(inner);
    const [w0, w1] = o > 0 ? [inner + j, half] : [-half, -inner - j];
    for (let k = 0; k < n; k++) {
      const u0 = cuts[k] + j, u1 = cuts[k + 1] - j;
      stones.push(alongX ? rect(u0, w0, u1, w1) : rect(w0, u0, w1, u1));
    }
  }
  return stones;
}

/** Slabs merged by their tint: `geometry` the stones whose tints (their middles', a colour to multiply the material's
 *  by) fall near `tint`, their mean. Each is a mesh of a material of its own colour: the weather of the stone in a
 *  few draws, and in the pipeline every stone of the biome has (a colour in the vertices would be another layout of
 *  them, which no warm-up draws: its pipelines were first asked for as the game was played). */
export interface Tinted { geometry: Geometry; tint: [number, number, number] }

/** `outlines` cut as `slabs` cuts them, then sorted by the tint `looks` gives each at its middle (by how bright and how
 *  green) and merged in `groups` of as many stones, a `Tinted` each. */
export function slabsTinted(
  outlines: readonly Vec2[][], top: (k: number) => number, chamfer: number, depth: number | ((k: number) => number), texel: number,
  looks: (k: number) => SlabLook, groups: number,
): Tinted[] {
  const made = outlines.map((o, k) => {
    const look = looks(k), mid = o.reduce((s, p) => s.add(p), new Vec2()).multiplyScalar(1 / o.length);
    const tint = look.tint(mid.x, mid.y);
    return { tint, key: tint[0] + tint[1] + tint[2] + 3 * (tint[1] - tint[0]), geometry: slab(o, top(k), chamfer, typeof depth === 'number' ? depth : depth(k), texel, look) };
  }).sort((a, b) => a.key - b.key);
  const out: Tinted[] = [];
  for (let g = 0; g < groups; g++) {
    const part = made.slice(Math.floor((g * made.length) / groups), Math.floor(((g + 1) * made.length) / groups));
    if (!part.length) continue;
    const mean = [0, 1, 2].map((c) => part.reduce((s, m) => s + m.tint[c], 0) / part.length) as [number, number, number];
    out.push({ geometry: mergeGeometries(part.map((m) => m.geometry)), tint: mean });
  }
  return out;
}

/** `parts` added to `scene` as meshes called `name`, each in the material `make` gives for `base` (a colour) times its tint. */
export function addTinted(scene: Node, parts: readonly Tinted[], base: number, name: string, make: (color: Color) => Material): void {
  for (const { geometry, tint } of parts) {
    const color = new Color(base);
    color.r *= tint[0]; color.g *= tint[1]; color.b *= tint[2];
    const mesh = new Mesh(geometry, make(color));
    mesh.name = name;
    mesh.receiveShadow = true;
    scene.add(mesh);
  }
}

/** The slabs of `outlines` cut and merged into one geometry. */
export function slabs(outlines: readonly Vec2[][], top: (k: number) => number, chamfer: number, depth: number, texel: number, looks?: (k: number) => SlabLook): Geometry {
  return mergeGeometries(outlines.map((o, k) => slab(o, top(k), chamfer, depth, texel, looks?.(k))));
}

/** A band round the circle (an inlaid strip of metal), from `r0` to `r1`, its top `rise` over `y` and rounded down at
 *  its edges, set `sink` under it. */
export function band(r0: number, r1: number, y: number, rise: number, sink: number, segments = 160): Geometry {
  const e = Math.min(0.012, (r1 - r0) / 4);
  const profile = [
    new Vec2(r1, y - sink), new Vec2(r1, y + rise * 0.4), new Vec2(r1 - e * 0.4, y + rise * 0.85), new Vec2(r1 - e, y + rise),
    new Vec2(r0 + e, y + rise), new Vec2(r0 + e * 0.4, y + rise * 0.85), new Vec2(r0, y + rise * 0.4), new Vec2(r0, y - sink),
  ];
  return shapes.lathe(profile, segments).toNonIndexed();
}

// ---- weathering: no two slabs alike --------------------------------------------------------------------------------

/** How one slab lies on its map and takes its colour: turned by quarter turns, mirrored, moved over the map (so
 *  neighbours show other bits of it, and a tile's blotches never repeat across a floor), and tinted at each corner
 *  by `tint` (x, z, y of the corner: a colour to multiply the map by). */
export interface SlabLook { turn: number; flip: boolean; offset: readonly [number, number]; tint: (x: number, z: number) => number[] }

const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

function hash2(x: number, z: number, s: number): number {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(z | 0, 668265263) ^ Math.imul(s | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** smooth value noise, 0..1 */
export function vnoise(x: number, z: number, seed: number): number {
  const xi = Math.floor(x), zi = Math.floor(z), fx = x - xi, fz = z - zi;
  const sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz);
  return lerp(lerp(hash2(xi, zi, seed), hash2(xi + 1, zi, seed), sx), lerp(hash2(xi, zi + 1, seed), hash2(xi + 1, zi + 1, seed), sx), sz);
}
/** three octaves of it, 0..1 */
export const fbm2 = (x: number, z: number, seed: number) =>
  vnoise(x, z, seed) * 0.55 + vnoise(x * 2.1, z * 2.1, seed + 1) * 0.3 + vnoise(x * 4.3, z * 4.3, seed + 2) * 0.15;

/** What a dais's weather is: its seed, half its side, how green its moss may take it (0..1), how far each slab's own
 *  shade strays (a share), the width (m) of the large blotches of moss, and `straight`: a map with a grain (slate's
 *  strata) turned half turns only, never a quarter, or its grain runs every way. */
export interface Weather { seed: number; half: number; moss: number; value: number; blotch: number; straight?: boolean }

/**
 * A slab's look for each stone (`k`), `rng`'s: its own turn and place on the map, its own shade, and moss laid by a
 * large slow noise (the blotches `blotch` wide), thicker toward the edges and corners than in the middle where feet
 * go, and a little thicker or thinner on each stone; finer speckle over it. The noise is of the world's x and z, so a
 * blotch runs across the joints of stones, and none repeats.
 */
export function weathered(rng: () => number, w: Weather): (k: number) => SlabLook {
  return () => {
    const own = 1 + (rng() - 0.5) * 2 * w.value, warm = (rng() - 0.5) * 0.14, bias = (rng() - 0.5) * 0.4;
    return {
      turn: w.straight ? 2 * Math.floor(rng() * 2) : Math.floor(rng() * 4), flip: rng() < 0.5, offset: [rng() * 7, rng() * 7] as const,
      tint: (x, z) => {
        const n = fbm2(x / w.blotch, z / w.blotch, w.seed);
        const edge = Math.min(1, Math.max(0, (Math.max(Math.abs(x), Math.abs(z)) - (w.half - 3.4)) / 3.4));
        const corner = Math.min(1, Math.hypot(x, z) / (w.half * 1.45));
        const m = smooth(0.4, 0.8, n * 0.8 + edge * 0.3 + corner * 0.2 + bias) * w.moss;
        const fine = 0.94 + 0.12 * vnoise(x * 6, z * 6, w.seed + 9);
        const k = own * fine;
        return [k * (1 + warm) * lerp(1, 0.66, m), k * lerp(1, 1.02, m), k * (1 - warm) * lerp(1, 0.52, m)];
      },
    };
  };
}

/** `outline` with one corner or edge point broken off: its two sides cut back by a few centimetres. */
export function chipped(outline: readonly Vec2[], rng: () => number): Vec2[] {
  const n = outline.length, i = Math.floor(rng() * n), p = outline[i], a = outline[(i + n - 1) % n], b = outline[(i + 1) % n];
  const da = p.distanceTo(a), db = p.distanceTo(b), size = 0.04 + rng() * 0.1;
  const toward = (q: Vec2, d: number, by: number) => new Vec2(p.x + ((q.x - p.x) / d) * by, p.y + ((q.y - p.y) / d) * by);
  const out = [...outline];
  out.splice(i, 1, toward(a, da, Math.min(size, da * 0.3)), toward(b, db, Math.min(size * (0.6 + rng() * 0.8), db * 0.3)));
  return out;
}

/** A four-cornered stone broken in two across a crack, its pieces a hair apart. */
export function cracked(outline: readonly Vec2[], rng: () => number, gap = 0.014): Vec2[][] {
  const e = rng() < 0.5 ? 0 : 1, v = (i: number) => outline[(e + i) % 4];
  const at = (p: Vec2, q: Vec2, t: number) => new Vec2(p.x + (q.x - p.x) * t, p.y + (q.y - p.y) * t);
  const dirA = new Vec2().subVectors(v(1), v(0)).normalize(), dirB = new Vec2().subVectors(v(3), v(2)).normalize();
  const A = at(v(0), v(1), 0.25 + rng() * 0.5), B = at(v(2), v(3), 0.25 + rng() * 0.5);
  const off = (p: Vec2, d: Vec2, s: number) => new Vec2(p.x + d.x * s * gap / 2, p.y + d.y * s * gap / 2);
  return [
    [v(1), v(2), off(B, dirB, -1), off(A, dirA, 1)],
    [v(3), v(0), off(A, dirA, -1), off(B, dirB, 1)],
  ];
}

/** `outlines` with some chipped and some cracked across (`chance` each, of the stones fit for it). */
export function aged(outlines: readonly Vec2[][], rng: () => number, chip: number, crack: number): Vec2[][] {
  const out: Vec2[][] = [];
  for (const o of outlines) {
    const size = o.length === 4 ? Math.min(o[0].distanceTo(o[1]), o[1].distanceTo(o[2])) : 0;
    let pieces = [o];
    if (o.length === 4 && size > 0.35 && rng() < crack) pieces = cracked(o, rng);
    for (const q of pieces) out.push(rng() < chip ? chipped(q, rng) : q);
  }
  return out;
}

/** The loose slabs that pave a square (x, z about its middle, `inner` out to each side) in rows: rows `rows[0]` to
 *  `rows[1]` m across, stones about `length` long give or take `vary` of it, the joints between each its own width
 *  about `joint`; the stones wholly inside `hole`'s circle left out (the inlay lies there), and the rest run under it. */
export function pavingOutlines(inner: number, hole: number, length: number, vary: number, joint: number, rows: readonly [number, number], rng: () => number): Vec2[][] {
  const out: Vec2[][] = [];
  for (let z = -inner; z < inner - 0.2;) {
    const rh = Math.min(rows[0] + rng() * (rows[1] - rows[0]), inner - z);
    const rowEnd = rh < 0.3 ? inner : z + rh;
    for (let x = -inner; x < inner - 0.2;) {
      const len = Math.min(length * (1 - vary / 2 + rng() * vary), inner - x);
      const xEnd = inner - (x + len) < 0.35 ? inner : x + len;
      const j = joint * (0.4 + rng() * 1.2) / 2;
      const rect = [new Vec2(x + j, z + j), new Vec2(xEnd - j, z + j), new Vec2(xEnd - j, rowEnd - j), new Vec2(x + j, rowEnd - j)];
      // (a corner inside the circle is drawn out to it: what lies under the inlay would show through its joints)
      const clipped = rect.map((p) => { const r = Math.hypot(p.x, p.y); return r < hole ? new Vec2(p.x * hole / r, p.y * hole / r) : p; });
      if (rect.some((p) => Math.hypot(p.x, p.y) > hole)) out.push(clipped);
      x = xEnd;
    }
    z = rowEnd;
  }
  return out;
}

// ---- ribbons laid on a face ---------------------------------------------------------------------------------------

/**
 * A ribbon `width` wide along `points` (each lying on a face whose outward normal there is `out`), its faces turned
 * out along `out`: how a glyph's stroke is inlaid in a stone, a little off its face.
 */
export function ribbon(points: readonly Vec3[], out: readonly Vec3[], width: number): Geometry {
  const pos: number[] = [];
  const side = (i: number) => {
    const t = points[Math.min(i + 1, points.length - 1)].clone().sub(points[Math.max(i - 1, 0)]);
    return out[i].clone().cross(t).normalize().multiplyScalar(width / 2);
  };
  // (each end drawn out by half the width, so strokes meeting at a corner close it)
  const ends = points.map((p) => p.clone());
  const n = points.length - 1;
  ends[0].add(points[0].clone().sub(points[1]).normalize().multiplyScalar(width / 2));
  ends[n].add(points[n].clone().sub(points[n - 1]).normalize().multiplyScalar(width / 2));
  for (let i = 0; i < n; i++) {
    const s0 = side(i), s1 = side(i + 1);
    const a = ends[i].clone().add(s0), b = ends[i].clone().sub(s0), c = ends[i + 1].clone().sub(s1), d = ends[i + 1].clone().add(s1);
    for (const [p, q, r] of [[a, b, c], [a, c, d]]) {
      const n3 = new Vec3().subVectors(q, p).cross(new Vec3().subVectors(r, p));
      const o = out[i].clone().add(out[i + 1]);
      if (n3.dot(o) < 0) pos.push(p.x, p.y, p.z, r.x, r.y, r.z, q.x, q.y, q.z);
      else pos.push(p.x, p.y, p.z, q.x, q.y, q.z, r.x, r.y, r.z);
    }
  }
  const g = new Geometry();
  g.setAttribute('position', floats(pos, 3));
  g.setAttribute('uv', floats(pos.length / 3 * 2, 2));
  g.computeVertexNormals();
  return g;
}

// ---- the circle's pictures ----------------------------------------------------------------------------------------

/** What the circle's two pictures are drawn with: a canvas, its context and a metre's size on it (px), its middle the
 *  circle's. */
export interface Draw { g: CanvasRenderingContext2D; px: number; mid: number; rng: () => number }

/**
 * A circle's carving drawn twice by `paint` (its lines, `w` their width in metres): `glow`, the lit lines alone, thin
 * and soft-edged, `span` metres across at `size` px; and `cut`, the channels they're cut in, the same lines drawn wider
 * and darker at half the size (a darkening laid under the glow: the lines then read as cut into the stone round them,
 * not painted over it).
 */
export function circlePictures(span: number, size: number, paint: (d: Draw, w: (m: number) => number) => void, seed = 1): { glow: CanvasTexture; cut: CanvasTexture } {
  // (each picture draws from a stream of the same seed, so the lines it paints wander the same way in both)
  const picture = (px: number, widen: number, blur: number, glow: boolean) => {
    const c = canvasOf(px), g = ctx2d(c), d: Draw = { g, px: px / span, mid: px / 2, rng: mulberry(seed) };
    g.strokeStyle = g.fillStyle = '#fff';
    g.lineCap = g.lineJoin = 'round';
    g.shadowColor = '#fff';
    g.shadowBlur = blur * d.px;
    paint(d, (m) => (m + widen) * d.px);
    g.shadowBlur = 0;
    g.globalAlpha = 1;
    wear(d, span, glow, seed);
    return textureFromCanvas(c);
  };
  return { glow: picture(size, 0, 0.035, true), cut: picture(size / 2, 0.05, 0.02, false) };
}

/** A stroke of the circle drawn by hand: along `points` (px) in stretches, each its own width (±20%) and its own glow
 *  (a stretch weaker than the last, as old carving is: a line never lit evenly all round). */
function stroked(d: Draw, points: readonly (readonly [number, number])[], w: number, closed: boolean): void {
  const { g, rng } = d, n = points.length, per = Math.max(6, Math.round(n / 14));
  let alpha = 0.75 + rng() * 0.25;
  for (let i = 0; i < n - (closed ? 0 : 1); i += per) {
    alpha = Math.min(1, Math.max(0.45, alpha + (rng() - 0.5) * 0.4));
    g.globalAlpha = alpha;
    g.lineWidth = w * (0.82 + rng() * 0.36);
    g.beginPath();
    for (let k = 0; k <= per && i + k < n + (closed ? 1 : 0); k++) {
      const [x, y] = points[(i + k) % n];
      if (k) g.lineTo(x, y); else g.moveTo(x, y);
    }
    g.stroke();
  }
  g.globalAlpha = 1;
}

/** A circle of radius `r` (m) about (cx, cz) (m, from the middle) drawn `w` (px) wide, its radius wandering a few
 *  millimetres (two slow waves of their own) so no ring is a compass's. */
export function circleAt(d: Draw, cx: number, cz: number, r: number, w: number): void {
  const { px, mid, rng } = d, steps = Math.max(48, Math.round(r * 70));
  const k1 = 2 + Math.floor(rng() * 3), k2 = 5 + Math.floor(rng() * 4), p1 = rng() * TAU, p2 = rng() * TAU;
  const a1 = 0.006 + rng() * 0.006, a2 = 0.003 + rng() * 0.003;
  const pts: [number, number][] = [];
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * TAU, rr = r * (1 + a1 * Math.sin(k1 * a + p1) + a2 * Math.sin(k2 * a + p2));
    pts.push([mid + (cx + Math.cos(a) * rr) * px, mid + (cz + Math.sin(a) * rr) * px]);
  }
  stroked(d, pts, w, true);
}

/** A ring of radius `r` (m) drawn `w` (px) wide. */
export function ring(d: Draw, r: number, w: number): void { circleAt(d, 0, 0, r, w); }

/** A closed or open line through points (m, about the middle) drawn `w` (px) wide, by hand as `circleAt`'s. */
export function line(d: Draw, points: readonly [number, number][], w: number, closed = false): void {
  const { px, mid } = d;
  stroked(d, points.map(([x, z]) => [mid + x * px, mid + z * px] as const), w, closed);
}

/** The carving's age, laid over both pictures: in the glow, soft patches where the light is weaker, a few spots worn
 *  out and hairline cracks across (erased); in the cut, the same cracks, dark. `seed` its own. */
function wear({ g, px, mid }: Draw, span: number, glow: boolean, seed: number): void {
  const rng = mulberry(seed + 77), crackRng = mulberry(seed + 78), reach = span / 2 * 0.92;
  const at = (r: () => number = rng): [number, number] => { const a = r() * TAU, d = Math.sqrt(r()) * reach; return [mid + Math.cos(a) * d * px, mid + Math.sin(a) * d * px]; };
  const blots = (count: number, size: number, strength: number) => {
    for (let k = 0; k < count; k++) {
      const [x, y] = at(), r = (size * (0.4 + rng())) * px, grad = g.createRadialGradient(x, y, 0, x, y, r);
      grad.addColorStop(0, `rgba(0,0,0,${strength * (0.4 + rng() * 0.6)})`);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = grad;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
  };
  g.save();
  if (glow) {
    g.globalCompositeOperation = 'destination-out';
    blots(16, 1.1, 0.5);
    blots(26, 0.16, 0.9);
  }
  // hairline cracks, wandering a little, short
  g.globalCompositeOperation = glow ? 'destination-out' : 'source-over';
  g.strokeStyle = '#fff';
  g.lineWidth = Math.max(1, 0.012 * px);
  g.lineCap = 'round';
  for (let k = 0; k < 9; k++) {
    let [x, y] = at(crackRng), a = crackRng() * TAU;
    g.beginPath(); g.moveTo(x, y);
    for (let i = 0; i < 6; i++) { a += (crackRng() - 0.5) * 1.2; x += Math.cos(a) * 0.12 * px; y += Math.sin(a) * 0.12 * px; g.lineTo(x, y); }
    g.stroke();
  }
  g.restore();
}

/** `strokes` drawn in a cell `cell` metres wide and `tall` high, its middle at radius `r` and angle `a`, its up out from
 *  the middle (as round a circle's band). */
export function strokesAt(d: Draw, strokes: readonly Stroke[], r: number, a: number, cell: number, tall: number, w: number): void {
  const { g, px, mid } = d;
  g.save();
  g.globalAlpha = 0.6 + d.rng() * 0.4;
  g.translate(mid + Math.cos(a) * r * px, mid + Math.sin(a) * r * px);
  g.rotate(a + Math.PI / 2);
  g.lineWidth = w;
  g.beginPath();
  for (const [u0, v0, u1, v1] of strokes) {
    g.moveTo((u0 - 0.5) * cell * px, (0.5 - v0) * tall * px);
    g.lineTo((u1 - 0.5) * cell * px, (0.5 - v1) * tall * px);
  }
  g.stroke();
  g.restore();
}

/** A soft round glow, whole in its middle and clear at its edge: light the circle seems to give the floor round it. */
export function softDisc(size = 128): CanvasTexture {
  const c = canvasOf(size), g = ctx2d(c), m = size / 2;
  const grad = g.createRadialGradient(m, m, 0, m, m, m);
  grad.addColorStop(0, 'rgba(255,255,255,0.55)');
  grad.addColorStop(0.55, 'rgba(255,255,255,0.4)');
  grad.addColorStop(0.8, 'rgba(255,255,255,0.12)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return textureFromCanvas(c);
}
