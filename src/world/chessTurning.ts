// The chess pieces' turning (world/chessPieces.ts): a profile of lines, beads and sweeps in millimetres, cut on a
// lathe. A corner between two cuts stays a corner (each cut has its own normals), so a fillet catches the light as a
// crisp line and a bead as a round one: under one smoothed normal all the way up, every moulding ran into the next and
// the set read as poured plastic. The wood round each point also shades it. The engine has no ambient occlusion, so a
// collar's underside and the cove over a foot were as bright as the stem beside them: each point's share of open sky is
// worked out from the profile once, and laid into its colour with the wax and dust an old set gathers in the same places.
import { floats, Geometry } from '../engine/api/index.ts';

/** A point of a profile: (radius, height), mm. */
export type Mm = readonly [number, number];
/** where in the grain a piece is turned from: its uvs moved by these */
export interface GrainAt { u: number; v: number }
/** a wood's colour in its hollows and along its worn edges, as shares of its own (`chessWood`'s tone) */
export interface Patina { hollow: readonly [number, number, number]; edge: number }

/** how long a tile of the grain is up a piece (mm): round it, a tile is a turn, its 48 fine lines a millimetre or so
 *  apart on a foot, as boxwood's and ebony's close grain is */
const GRAIN = 70;
/** how far off (mm) what stands round a point still shades it, and how many ways it looks */
const OPEN = { reach: 15, ways: 11, most: 1.42 } as const;

/** A profile cut by cut. Each cut starts where the last ended, with normals of its own. */
export class Turning {
  readonly cuts: Mm[][] = [];
  private at: Mm;

  constructor(r: number, y: number) { this.at = [r, y]; }

  private cut(points: Mm[]): this {
    this.cuts.push([this.at, ...points]);
    this.at = points[points.length - 1];
    return this;
  }

  /** Straight to (r, y). */
  to(r: number, y: number): this { return this.cut([[r, y]]); }

  /** A bead to (r, y): half a round standing `out` from the straight line there (a cove: under 0). */
  bead(r: number, y: number, out: number, steps = 5): this {
    const [r0, y0] = this.at, dr = r - r0, dy = y - y0, l = Math.hypot(dr, dy);
    const points = Array.from({ length: steps }, (_, i): Mm => {
      const t = ((i + 1) / steps) * Math.PI, along = (1 - Math.cos(t)) / 2, off = Math.sin(t) * out;
      return [r0 + dr * along + (dy / l) * off, y0 + dy * along - (dr / l) * off];
    });
    return this.cut(points);
  }

  /** A sweep to (r, y) drawn toward `a` and then `b` (a cubic). */
  sweep(a: Mm, b: Mm, r: number, y: number, steps = 8): this {
    const from = this.at;
    return this.cut(Array.from({ length: steps }, (_, i): Mm => {
      const t = (i + 1) / steps, s = 1 - t;
      const mix = (k: 0 | 1, end: number): number =>
        s ** 3 * from[k] + 3 * s * s * t * a[k] + 3 * s * t * t * b[k] + t ** 3 * end;
      return [mix(0, r), mix(1, y)];
    }));
  }

  /** Part of a ball `R` round about a middle `y` up, from where it's `r` out at its underside to its crown (or to
   *  `end` degrees up it). */
  ball(y: number, R: number, end = 90, steps = 9): this {
    const start = -Math.acos(Math.min(1, this.at[0] / R)), last = (end * Math.PI) / 180;
    return this.cut(Array.from({ length: steps }, (_, i): Mm => {
      const a = start + ((last - start) * (i + 1)) / steps;
      return [Math.max(0, R * Math.cos(a)), y + R * Math.sin(a)];
    }));
  }
}

interface Station { r: number; y: number; nr: number; ny: number; along: number; open: number }

/** Each cut's points with their normals (out of the wood) and how far up the profile they lie. */
function stationsOf(cuts: readonly (readonly Mm[])[]): Station[][] {
  let along = 0;
  return cuts.map((points) => points.map(([r, y], i) => {
    if (i) along += Math.hypot(r - points[i - 1][0], y - points[i - 1][1]);
    let nr = 0, ny = 0;
    for (const [a, b] of [[i - 1, i], [i, i + 1]]) {
      if (a < 0 || b >= points.length) continue;
      const dr = points[b][0] - points[a][0], dy = points[b][1] - points[a][1], l = Math.hypot(dr, dy) || 1;
      nr += dy / l;
      ny -= dr / l;
    }
    const l = Math.hypot(nr, ny) || 1;
    return { r, y, nr: nr / l, ny: ny / l, along, open: 1 };
  }));
}

/** How much of what's round (r, y) is open, 0 to 1, looking out along (nr, ny) past `walls`. The board under a piece
 *  shades its foot as the wood does. */
export function openAt(r: number, y: number, nr: number, ny: number, walls: readonly (readonly Mm[])[]): number {
  let shade = 0, whole = 0;
  for (let k = 0; k < OPEN.ways; k++) {
    const a = ((k + 0.5) / OPEN.ways - 0.5) * Math.PI * 0.94, c = Math.cos(a), s = Math.sin(a);
    const dr = nr * c - ny * s, dy = ny * c + nr * s;
    let hit: number = OPEN.reach;
    if (dy < -1e-3) hit = Math.min(hit, -(y + 0.4) / dy);
    for (const wall of walls) for (let i = 1; i < wall.length; i++) {
      const [r0, y0] = wall[i - 1], er = wall[i][0] - r0, ey = wall[i][1] - y0;
      const den = dr * ey - dy * er;
      if (Math.abs(den) < 1e-9) continue;
      const t = ((r0 - r) * ey - (y0 - y) * er) / den, u = ((r0 - r) * dy - (y0 - y) * dr) / den;
      if (t > 0.12 && t < hit && u >= 0 && u <= 1) hit = t;
    }
    whole += c;
    shade += c * (1 - Math.max(0, hit) / OPEN.reach) ** 1.6;
  }
  return Math.max(0, 1 - (OPEN.most * shade) / whole);
}

/** The colour of a point `open` to its surroundings (0 to 1), `edge` (0 to 1) along a worn edge. */
export function waxed(open: number, edge: number, patina: Patina): [number, number, number] {
  const t = open * open * (3 - 2 * open), light = 1 + patina.edge * edge;
  return patina.hollow.map((h) => (h + (1 - h) * t) * light) as [number, number, number];
}

/** A geometry built up vertex by vertex with the colours the pieces' materials ask for. */
export class Carved {
  readonly pos: number[] = [];
  readonly nor: number[] = [];
  readonly uvs: number[] = [];
  readonly col: number[] = [];
  readonly index: number[] = [];

  /** A vertex (mm, its normal, its uv and colour): its index. */
  add(p: readonly number[], n: readonly number[], uv: readonly [number, number], c: readonly number[]): number {
    this.pos.push(p[0] / 1000, p[1] / 1000, p[2] / 1000);
    this.nor.push(n[0], n[1], n[2]);
    this.uvs.push(uv[0], uv[1]);
    this.col.push(c[0], c[1], c[2]);
    return this.pos.length / 3 - 1;
  }

  /** A quad's corners in order, anticlockwise seen from outside. */
  quad(a: number, b: number, c: number, d: number): void { this.index.push(a, b, c, a, c, d); }

  geometry(): Geometry {
    const geo = new Geometry();
    geo.setAttribute('position', floats(this.pos, 3));
    geo.setAttribute('normal', floats(this.nor, 3));
    geo.setAttribute('uv', floats(this.uvs, 2));
    geo.setAttribute('color', floats(this.col, 3));
    geo.setIndex(this.index);
    return geo;
  }
}

/** `turning` swept round, `sides` round it, its grain running up it from `grain`. `walls`: what else shades it (a
 *  turning set over it). */
export function turnedWood(turning: Turning, sides: number, grain: GrainAt, patina: Patina,
  walls: readonly (readonly Mm[])[] = []): Geometry {
  const out = new Carved(), all = [...turning.cuts, ...walls], cuts = stationsOf(turning.cuts);
  cuts.forEach((cut, j) => {
    // A short cut between two others is an arris: hands have rubbed it paler.
    const long = cut[cut.length - 1].along - cut[0].along, worn = Math.max(0, 1 - long / 1.1);
    const first = out.pos.length / 3;
    for (const s of cut) {
      s.open = openAt(s.r, s.y, s.nr, s.ny, all);
      const c = waxed(s.open, j && j < cuts.length - 1 ? worn * s.open : 0, patina);
      for (let i = 0; i <= sides; i++) {
        const a = (i / sides) * Math.PI * 2, sin = Math.sin(a), cos = Math.cos(a);
        out.add([s.r * sin, s.y, s.r * cos], [s.nr * sin, s.ny, s.nr * cos],
          [i / sides + grain.u, s.along / GRAIN + grain.v], c);
      }
    }
    for (let k = 0; k + 1 < cut.length; k++) for (let i = 0; i < sides; i++) {
      const a = first + k * (sides + 1) + i, b = a + sides + 1;
      if (cut[k].r > 0) out.index.push(a, a + 1, b + 1);
      if (cut[k + 1].r > 0) out.index.push(a, b + 1, b);
    }
  });
  return out.geometry();
}
