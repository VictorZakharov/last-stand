// The central dais's dressing that the battlegrounds share (cryptDais.ts, forestDais.ts): its stones cut as slabs
// with chamfered tops, laid as a kerb round its tiers' edges and in courses round its circle; strokes laid as glowing
// ribbons on a stone's face; the stroke alphabet its circles and stones are carved in; and the circle's glow drawn as
// two pictures, its lit lines and the channels they're cut in.
import { CanvasTexture, floats, Geometry, mergeGeometries, Vec2, Vec3 } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { canvasOf, ctx2d, textureFromCanvas } from '../core/textures';
import { TAU } from '../util';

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

/** A tally of the forest's script: `n` (1 to 5) strokes across a stem line (u 0 to 1 along it), on one side of it, the
 *  other, through it or slanting through it (`kind` 0 to 3), the stem itself not drawn. */
export function tally(n: number, kind: number): Stroke[] {
  const strokes: Stroke[] = [];
  for (let k = 0; k < n; k++) {
    const u = n === 1 ? 0.5 : 0.15 + (0.7 * k) / (n - 1);
    if (kind === 0) strokes.push([u, 0.5, u, 1]);
    else if (kind === 1) strokes.push([u, 0, u, 0.5]);
    else if (kind === 2) strokes.push([u, 0.1, u, 0.9]);
    else strokes.push([u - 0.12, 0.1, u + 0.12, 0.9]);
  }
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
export function slab(outline: readonly Vec2[], top: number, chamfer: number, depth: number, texel: number): Geometry {
  const pos: number[] = [], uv: number[] = [];
  const mid = outline.reduce((s, p) => s.add(p), new Vec2()).multiplyScalar(1 / outline.length);
  const put = (a: Vec3, b: Vec3, c: Vec3, out: Vec3, uvs: number[]) => {
    const n = new Vec3().subVectors(b, a).cross(new Vec3().subVectors(c, a));
    if (n.dot(out) < 0) {
      pos.push(a.x, a.y, a.z, c.x, c.y, c.z, b.x, b.y, b.z);
      uv.push(uvs[0], uvs[1], uvs[4], uvs[5], uvs[2], uvs[3]);
    } else {
      pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
      uv.push(...uvs);
    }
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

/** The slabs of `outlines` cut and merged into one geometry. */
export function slabs(outlines: readonly Vec2[][], top: (k: number) => number, chamfer: number, depth: number, texel: number): Geometry {
  return mergeGeometries(outlines.map((o, k) => slab(o, top(k), chamfer, depth, texel)));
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
export interface Draw { g: CanvasRenderingContext2D; px: number; mid: number }

/**
 * A circle's carving drawn twice by `paint` (its lines, `w` their width in metres): `glow`, the lit lines alone, thin
 * and soft-edged, `span` metres across at `size` px; and `cut`, the channels they're cut in, the same lines drawn wider
 * and darker at half the size (a darkening laid under the glow: the lines then read as cut into the stone round them,
 * not painted over it).
 */
export function circlePictures(span: number, size: number, paint: (d: Draw, w: (m: number) => number) => void): { glow: CanvasTexture; cut: CanvasTexture } {
  const picture = (px: number, widen: number, blur: number) => {
    const c = canvasOf(px), g = ctx2d(c), d: Draw = { g, px: px / span, mid: px / 2 };
    g.strokeStyle = g.fillStyle = '#fff';
    g.lineCap = g.lineJoin = 'round';
    g.shadowColor = '#fff';
    g.shadowBlur = blur * d.px;
    paint(d, (m) => (m + widen) * d.px);
    return textureFromCanvas(c);
  };
  return { glow: picture(size, 0, 0.035), cut: picture(size / 2, 0.05, 0.02) };
}

/** A ring of radius `r` (m) drawn `w` (px) wide. */
export function ring({ g, px, mid }: Draw, r: number, w: number): void {
  g.lineWidth = w;
  g.beginPath(); g.arc(mid, mid, r * px, 0, TAU); g.stroke();
}

/** A closed or open line through points (m, about the middle) drawn `w` (px) wide. */
export function line({ g, px, mid }: Draw, points: readonly [number, number][], w: number, closed = false): void {
  g.lineWidth = w;
  g.beginPath();
  points.forEach(([x, z], k) => (k ? g.lineTo(mid + x * px, mid + z * px) : g.moveTo(mid + x * px, mid + z * px)));
  if (closed) g.closePath();
  g.stroke();
}

/** `strokes` drawn in a cell `cell` metres wide and `tall` high, its middle at radius `r` and angle `a`, its up out from
 *  the middle (as round a circle's band). */
export function strokesAt(d: Draw, strokes: readonly Stroke[], r: number, a: number, cell: number, tall: number, w: number): void {
  const { g, px, mid } = d;
  g.save();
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
