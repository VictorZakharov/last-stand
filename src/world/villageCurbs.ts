// Cached village paving outlines and curb runs (worker-safe: pure plan geometry, zero engine/page imports).
// Shared by `world/village.ts` and `world/villagePrebuild.worker.ts` so `curbLines()` is computed once instead of
// five times during boot and the paving tint map can be baked off the main thread.
import { TERRACE, type Spot } from '../data/village';
import { TAU } from '../util';
import { roadLines, solidAt, SQUARE_R } from './villagePlan';

/** the curbs along the roads' and the square's edges: how wide and how high (m) */
export const CURB = { w: 0.2, h: 0.07 };
/** the square's curb stands this much over the roads' (m) */
export const SQUARE_CURB_LIFT = 0.006;
/** how far north the square's edge goes (m), short of the stair's foot */
const SQUARE_NORTH = TERRACE.stairFoot * -1 - 1.5;
const SQUARE_NORTH_EASE = 0.7;

/** A curb's run: its line along the paving's edge, outward side, closed loop flag, and lift (m). */
export interface CurbRun { line: Spot[]; out: 1 | -1; closed: boolean; lift: number }

function softLeast(v: number, most: number): number {
  const over = (v - most) / SQUARE_NORTH_EASE;
  return most - SQUARE_NORTH_EASE * Math.log1p(Math.exp(-over));
}

let cachedSquare: Spot[] | null = null;
/** The square's edge: round the fountain, wandering in and out, held short of the stair's foot. */
export function squareOutline(): Spot[] {
  if (cachedSquare) return cachedSquare;
  cachedSquare = Array.from({ length: 64 }, (_, k): Spot => {
    const a = (k / 64) * TAU;
    const r = SQUARE_R * (1 + 0.09 * Math.sin(3 * a + 1.1) + 0.05 * Math.sin(5 * a + 2.3) + 0.03 * Math.sin(9 * a));
    return [Math.cos(a) * r, -softLeast(-Math.sin(a) * r, SQUARE_NORTH)];
  });
  return cachedSquare;
}

/** A road's two edges, each point of `line` its width's half out either side: the left (-1) and the right (1). */
export function roadEdges(line: readonly Spot[], width: number): [Spot[], Spot[]] {
  const edges: [Spot[], Spot[]] = [[], []];
  line.forEach(([x, z], i) => {
    const [ax, az] = line[Math.max(0, i - 1)], [bx, bz] = line[Math.min(line.length - 1, i + 1)];
    const len = Math.hypot(bx - ax, bz - az) || 1, nx = -(bz - az) / len, nz = (bx - ax) / len;
    for (const [k, s] of [[0, -1], [1, 1]] as const) edges[k].push([x + (nx * width * s) / 2, z + (nz * width * s) / 2]);
  });
  return edges;
}

function insidePolygon(points: readonly Spot[], x: number, z: number): boolean {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [xi, zi] = points[i], [xj, zj] = points[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

function uncovered(line: readonly Spot[], closed: boolean, pavings: readonly Spot[][]): Spot[][] {
  const covered = ([x, z]: Spot): boolean => solidAt(x, z) || pavings.some((p) => insidePolygon(p, x, z));
  const crossing = (a: Spot, b: Spot): Spot => {
    let lo = 0, hi = 1;
    const inA = covered(a);
    for (let k = 0; k < 12; k++) {
      const t = (lo + hi) / 2;
      if (covered([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]) === inA) lo = t;
      else hi = t;
    }
    const t = (lo + hi) / 2;
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  };
  const runs: Spot[][] = [];
  let run: Spot[] | null = covered(line[0]) ? null : [line[0]];
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i], inB = covered(b);
    if (run && inB) {
      run.push(crossing(a, b));
      runs.push(run);
      run = null;
    } else if (!run && !inB) run = [crossing(a, b), b];
    else if (run) run.push(b);
  }
  if (run) runs.push(run);
  if (closed && runs.length > 1 && !covered(line[0])) runs[0] = [...runs.pop()!, ...runs[0].slice(1)];
  return runs.filter((r) => r.length > 1);
}

let cachedCurbs: CurbRun[] | null = null;

/** Seed precomputed curb runs from `villagePrebuild.worker.ts` so `curbLines()` skips polygon clipping on the page. */
export function seedCurbLines(runs: CurbRun[]): void {
  if (!cachedCurbs) cachedCurbs = runs;
}

/** Every edge of the paving as a curb's runs, cached once. */
export function curbLines(): CurbRun[] {
  if (cachedCurbs) return cachedCurbs;
  const square = squareOutline();
  const roads = roadLines.map((road) => roadEdges(road.line, road.width));
  const pavings = [square, ...roads.map(([left, right]) => [...left, ...[...right].reverse()])];
  const edges: (Omit<CurbRun, 'closed'> & { own: number; closed: boolean })[] = [
    { line: [...square, square[0]], out: -1, own: 0, closed: true, lift: SQUARE_CURB_LIFT },
  ];
  roads.forEach(([left, right], k) => {
    edges.push({ line: left, out: -1, own: k + 1, closed: false, lift: 0 });
    edges.push({ line: right, out: 1, own: k + 1, closed: false, lift: 0 });
  });
  cachedCurbs = edges.flatMap(({ line, out, own, closed, lift }) => {
    const runs = uncovered(line, closed, pavings.filter((_, i) => i !== own));
    const whole = runs.length === 1 && runs[0].length === line.length;
    return runs.map((run): CurbRun => ({ line: run, out, closed: closed && whole, lift }));
  });
  return cachedCurbs;
}
