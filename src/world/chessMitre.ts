// The bishop's mitre with its cut sawn into it (world/chessPieces.ts). The slit before was a slab the shape of the
// mitre's own section laid a hair proud of it: a line painted round the head, with nothing sunk where a real set's is
// sawn half way through. Here the turned mitre is split where the saw went, and the cut's two faces and its floor stand
// inside it, going dark as they go in. One from either seat, so both players read a bishop by it.
import type { Geometry } from '../engine/api/index.ts';
import { Carved, openAt, waxed, type GrainAt, type Patina, type Turning } from './chessTurning';

type P3 = readonly [number, number, number];
interface Corner { p: P3; n: P3; uv: readonly [number, number]; c: P3 }
/** The saw (mm): the height its middle meets the mitre's axis at, how wide it cuts, how it slopes down across the
 *  front, and how much of the mitre is left standing behind each cut's floor, either side of the middle. */
const SAW = { y: 52.6, wide: 1.75, slope: 0.78, web: 1.5 } as const;

const dot = (a: P3, b: P3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const mix = (a: P3, b: P3, t: number): P3 =>
  [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** `poly` split by the plane `n`·p = `at`: what's past it, and what's short of it. */
function split(poly: readonly Corner[], n: P3, at: number): [Corner[], Corner[]] {
  const past: Corner[] = [], short: Corner[] = [];
  poly.forEach((a, i) => {
    const b = poly[(i + 1) % poly.length], da = dot(a.p, n) - at, db = dot(b.p, n) - at;
    (da >= 0 ? past : short).push(a);
    if (da >= 0 === db >= 0) return;
    const t = da / (da - db);
    const c: Corner = { p: mix(a.p, b.p, t), n: mix(a.n, b.n, t), c: mix(a.c, b.c, t),
      uv: [a.uv[0] + (b.uv[0] - a.uv[0]) * t, a.uv[1] + (b.uv[1] - a.uv[1]) * t] };
    past.push(c);
    short.push(c);
  });
  return [past, short];
}

/** The mitre `turning` (its one cut) turned `sides` round, sawn from the front and from the back. */
export function cutMitre(turning: Turning, sides: number, grain: GrainAt, patina: Patina): Geometry {
  const profile = turning.cuts[0], out = new Carved();
  const radius = (y: number): number => {
    for (let i = 1; i < profile.length; i++) {
      const [r0, y0] = profile[i - 1], [r1, y1] = profile[i];
      if (y <= y1) return r0 + ((r1 - r0) * Math.max(0, y - y0)) / (y1 - y0);
    }
    return 0;
  };
  // the mitre's shell, a strip of quads a pair of points of its profile
  let along = 0;
  const rows = profile.map(([r, y], i) => {
    const [r0, y0] = profile[Math.max(0, i - 1)], [r1, y1] = profile[Math.min(profile.length - 1, i + 1)];
    const l = Math.hypot(r1 - r0, y1 - y0), nr = (y1 - y0) / l, ny = (r0 - r1) / l;
    if (i) along += Math.hypot(r - r0, y - y0);
    return { r, y, nr, ny, v: along / 70 + grain.v, c: waxed(openAt(r, y, nr, ny, [profile]), 0, patina) };
  });
  const corner = (i: number, j: number): Corner => {
    const { r, y, nr, ny, v, c } = rows[j], a = (i / sides) * Math.PI * 2, s = Math.sin(a), k = Math.cos(a);
    return { p: [r * s, y, r * k], n: [nr * s, ny, nr * k], uv: [i / sides + grain.u, v], c };
  };
  let shell: Corner[][] = [];
  for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i < sides; i++) {
    shell.push([corner(i, j), corner(i + 1, j), corner(i + 1, j + 1), corner(i, j + 1)]);
  }
  const l = Math.hypot(1, SAW.slope);
  for (const side of [1, -1] as const) {
    // (along the cut across the front, and up out of it; the back's the same turned half round)
    const across: P3 = [side / l, -SAW.slope / l, 0], up: P3 = [(side * SAW.slope) / l, 1 / l, 0], out3: P3 = [0, 0, side];
    const middle = SAW.y / l, top = middle + SAW.wide / 2, foot = middle - SAW.wide / 2;
    const kept: Corner[][] = [];
    for (const poly of shell) {
      const [over, rest] = split(poly, up, top), [mid, under] = split(rest, up, foot);
      const [, behind] = split(mid, out3, SAW.web);
      for (const piece of [over, under, behind]) if (piece.length > 2) kept.push(piece);
    }
    shell = kept;
    // the cut's upper and lower faces, a fan of strips from its floor out to the mitre's edge, and its floor
    const edge = (h: number, t: number): number => {
      let lo = 0, hi = 14;
      for (let k = 0; k < 22; k++) {
        const z = (lo + hi) / 2, x = across[0] * t, y = h * l + across[1] * t;
        if (Math.hypot(x, z) < radius(y)) lo = z;
        else hi = z;
      }
      return lo;
    };
    const steps = 12, reach = [top, foot].map((h) => {
      // (how far across the cut runs before the mitre's side is nearer than its floor)
      const end = (way: number): number => {
        let lo = 0, hi = 16;
        for (let k = 0; k < 22; k++) {
          const t = (lo + hi) / 2;
          if (edge(h, t * way) > SAW.web) lo = t;
          else hi = t;
        }
        return lo * way;
      };
      return [end(-1), end(1)] as const;
    });
    [top, foot].forEach((h, face) => {
      const n: P3 = face === 0 ? [-up[0], -up[1], 0] : up, [t0, t1] = reach[face];
      const at = (t: number, z: number, open: number): number => {
        const p: P3 = [across[0] * t, h * l + across[1] * t, z * side];
        return out.add(p, n, [t / 70 + grain.u, z / 70 + grain.v], waxed(open, 0, patina));
      };
      for (let i = 0; i < steps; i++) {
        const [a, b] = [i, i + 1].map((k) => t0 + ((t1 - t0) * k) / steps);
        const [za, zb] = [edge(h, a), edge(h, b)].map((z) => Math.max(z, SAW.web));
        const q = [at(a, SAW.web, 0), at(b, SAW.web, 0), at(b, zb, 0.42), at(a, za, 0.42)] as const;
        if (face === 1) out.quad(q[3], q[2], q[1], q[0]);
        else out.quad(q[0], q[1], q[2], q[3]);
      }
    });
    const floor = ([[top, 0], [top, 1], [foot, 1], [foot, 0]] as const).map(([h, k]) => {
      const t = reach[h === top ? 0 : 1][k];
      return out.add([across[0] * t, h * l + across[1] * t, SAW.web * side], out3, [0, 0], waxed(0, 0, patina));
    });
    out.quad(floor[3], floor[2], floor[1], floor[0]);
  }
  for (const poly of shell) {
    const ids = poly.map(({ p, n, uv, c }) => out.add(p, n, uv, c));
    for (let i = 2; i < ids.length; i++) out.index.push(ids[0], ids[i - 1], ids[i]);
  }
  return out.geometry();
}
