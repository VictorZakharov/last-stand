// `lab village`'s walkways (`walkwaysWide`): what's built in the village stands far enough from what's beside it to
// walk between them as a street, never a squeeze (from the owner, of the Homestead's wing against the cottage west of
// it: "lets fix clumped up houses too", "be able to walk around all those houses normally + some extra (not too thin
// walkways)"). Read from the plan alone, as the builder lays it: each cottage's walls (a wing and the house it's built
// onto one building), the terrace with its stair and the hall on it, and the training yard's fence, each against each
// other and against the palisade. `canary` lays the second cottage on the first, which must be found.
import { COTTAGE, palisadePolygon } from '../../../src/world/villagePlan';
import { COTTAGES, HALL, TERRACE, YARD, yardToWorld, type Cottage } from '../../../src/data/village';
import type { LightsChecked } from './villageLights';

/** the least walkway between two things built (m, wall to wall: four men abreast), and between one and the
 *  palisade's logs */
export const WALKWAY = 3;
/** Clearance reserved beside fences along village walkways. */
export const FENCE_ROOM = 2.5;

/** a point of the plan (m: x, z) */
type Point = readonly [number, number];
/** something built, its outline as it stands on the ground, and its name */
interface Built { name: string; outline: Point[] }

/** The corners of a box round (x, z), `hx` by `hz` m either side, turned `turn` rad about y as a cottage faces. */
function box(x: number, z: number, hx: number, hz: number, turn: number): Point[] {
  const across: Point = [Math.cos(turn), -Math.sin(turn)];
  const ahead: Point = [Math.sin(turn), Math.cos(turn)];
  const corner = (u: number, v: number): Point =>
    [x + across[0] * hx * u + ahead[0] * hz * v, z + across[1] * hx * u + ahead[1] * hz * v];
  return [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)];
}

/** A cottage's walls on the ground (its eaves overhead block no one). */
function cottageWalls(c: Cottage): Point[] {
  return box(c.x, c.z, (COTTAGE.w / 2) * c.size, (COTTAGE.d / 2) * c.size, c.facing);
}

/** An axis-aligned box from (x0, z0) to (x1, z1). */
function span(x0: number, z0: number, x1: number, z1: number): Point[] {
  return [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
}

/** What's built in the village, from `cottages` (a wing merged into the house it's built onto). */
export function builtOf(cottages: readonly Cottage[]): Built[] {
  const built: Built[] = [];
  cottages.forEach((c, index) => {
    if (c.wingOf !== undefined) return;
    const wings = cottages.filter((wing) => wing.wingOf === index);
    const outline = [c, ...wings].flatMap(cottageWalls);
    built.push({ name: wings.length ? `cottage ${index} and its wing` : `cottage ${index}`, outline: hull(outline) });
  });
  const x = TERRACE.x;
  built.push({ name: 'the terrace', outline: span(x - TERRACE.half, TERRACE.back, x + TERRACE.half, TERRACE.front) });
  built.push({
    name: "the terrace's stair",
    outline: span(x - TERRACE.stairHalf, TERRACE.front, x + TERRACE.stairHalf, TERRACE.stairFoot),
  });
  built.push({ name: 'the hall', outline: span(x - HALL.half, HALL.wall, x + HALL.half, TERRACE.back) });
  const yard = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => yardToWorld(u * YARD.halfX, v * YARD.halfZ));
  built.push({ name: 'the training yard', outline: yard });
  return built;
}

/** The convex hull of `points` (a house and its wing as one outline). */
function hull(points: Point[]): Point[] {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: Point, a: Point, b: Point): number => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (list: Point[]): Point[] => {
    const out: Point[] = [];
    for (const p of list) {
      while (out.length >= 2 && cross(out[out.length - 2], out[out.length - 1], p) <= 0) out.pop();
      out.push(p);
    }
    out.pop();
    return out;
  };
  return [...half(sorted), ...half([...sorted].reverse())];
}

/** How far point `p` is from the segment from `a` to `b`. */
function toSegment(p: Point, a: Point, b: Point): number {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const along = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(p[0] - a[0] - dx * along, p[1] - a[1] - dz * along);
}

/** Whether `p` lies inside the closed outline `ring` (an even-odd count). */
function inside(p: Point, ring: readonly Point[]): boolean {
  let within = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, zi] = ring[i];
    const [xj, zj] = ring[j];
    if (zi > p[1] !== zj > p[1] && p[0] < ((xj - xi) * (p[1] - zi)) / (zj - zi) + xi) within = !within;
  }
  return within;
}

/** The edges of a closed outline. */
const edgesOf = (ring: readonly Point[]): [Point, Point][] => ring.map((p, i) => [p, ring[(i + 1) % ring.length]]);

/** The gap between two outlines (m), 0 where one reaches into the other. */
export function gapBetween(a: readonly Point[], b: readonly Point[]): number {
  if (a.some((p) => inside(p, b)) || b.some((p) => inside(p, a))) return 0;
  let least = Infinity;
  for (const [p, q] of edgesOf(b)) for (const corner of a) least = Math.min(least, toSegment(corner, p, q));
  for (const [p, q] of edgesOf(a)) for (const corner of b) least = Math.min(least, toSegment(corner, p, q));
  return least;
}

/** The gap between an outline and the palisade's line (m), 0 where it reaches past it. */
function gapToFence(outline: readonly Point[], fence: readonly Point[]): number {
  if (outline.some((p) => !inside(p, fence))) return 0;
  let least = Infinity;
  for (const [p, q] of edgesOf(fence)) for (const corner of outline) least = Math.min(least, toSegment(corner, p, q));
  return least;
}

/** A gap read: between what, how wide (m), and the least it may be. */
interface Gap { between: string; wide: number; least: number }

/** Every gap under twice its least, between things built and to the palisade, the narrowest first. */
export function narrowGaps(built: readonly Built[], fence: readonly Point[]): Gap[] {
  const gaps: Gap[] = [];
  for (let i = 0; i < built.length; i++) {
    for (let j = i + 1; j < built.length; j++) {
      const wide = gapBetween(built[i].outline, built[j].outline);
      // (the terrace, its stair and the hall stand on each other: one thing)
      if (built[i].name.startsWith('the terrace') && /terrace|hall/.test(built[j].name)) continue;
      if (built[i].name === 'the hall' || built[j].name === 'the hall') {
        if (/terrace/.test(built[i].name + built[j].name)) continue;
      }
      gaps.push({ between: `${built[i].name} and ${built[j].name}`, wide, least: WALKWAY });
    }
    gaps.push({
      between: `${built[i].name} and the palisade`,
      wide: gapToFence(built[i].outline, fence),
      least: FENCE_ROOM,
    });
  }
  return gaps.filter((gap) => gap.wide < gap.least * 2).sort((a, b) => a.wide / a.least - b.wide / b.least);
}

/** The cottages with the second laid on the first (the canary's). */
function clumped(): Cottage[] {
  const [first, second, ...rest] = COTTAGES;
  return [first, { ...second, x: first.x + 1, z: first.z }, ...rest];
}

/** Every walkway between what's built, and to the palisade, as wide as a street at least. */
export function walkwaysWide(canary: boolean): LightsChecked {
  const fence = palisadePolygon(120).map(([x, z]): Point => [x, z]);
  const gaps = narrowGaps(builtOf(canary ? clumped() : COTTAGES), fence);
  const narrow = gaps.filter((gap) => gap.wide < gap.least);
  const lines = gaps.map((gap) => `walkway between ${gap.between}: ${gap.wide.toFixed(2)} m (at least ${gap.least})`);
  if (canary) return { lines, problems: [], caught: narrow.length > 0, moments: [] };
  const problems = narrow.map((gap) => `walkway between ${gap.between} is ${gap.wide.toFixed(2)} m, `
    + `under ${gap.least} m`);
  return { lines, problems, caught: null, moments: [] };
}
