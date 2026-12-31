// The keeper's ways about the tavern as his planner draws them, for `lab tavern`: from six of his places to each of the
// others, the shortest and round either side of the straight line, each clear of every stool and table; and wherever
// something stands between two places (no way along the straight line) with the floor open on both sides of it, planned
// round the one side and round the other (from play: "vary his route, sometimes
// clockwise and sometimes counter-clockwise", Kenneth's round 9).
import type { Point } from '../../../src/world/tavernNav';
import type { TavernKeeper } from '../../../src/world/tavernKeeper';
import type { Seat } from '../../../src/world/seats';
import { BAR_STOOL_X, BAR_STOOLS, PLACES, TABLES } from '../../../src/data/tavern';
import type { Found } from './keeperKit';

/** how near any stool's or table's edge a planned way's middle may come (m) */
export const PLANNED_CLEAR = 0.2;
/** his ways this long or longer (m, straight: tavernKeeper.ts `WAY_ROUND.from`) are sent round one side or the other,
 *  each way's middle this far off the straight line on its own side at the most (m) */
export const ROUND_FROM = 2.5, ROUND_OFF = 0.15;
/** The least of his long ways the room's furniture leaves open on both sides of what stands between. The three pairs of
 *  places, there and back, from the long table past the chess and party tables: a stool or a table that shut one
 *  would leave him one way for good. Every other long way lies across the bar, which the wall closes at its far end, or
 *  has nothing in it to go round. (It was 30% of all of them until #1689: 18 of the 24 have a side shut or nothing to
 *  go round, so 6 is all a planner could do, and the seventh that once passed was a way 20 cm off the line on a side
 *  the wall shuts.) */
export const OPEN_BOTH_LEAST = 6;
/** the places a way is planned between: his places about the room */
const STARTS: readonly (keyof typeof PLACES)[] = ['tap', 'hearth', 'smallTable', 'longTable', 'broom', 'poker'];
/** the floor searched for a way on one side: its cells (m), and how near a place he may stand in what's shut (m: he
 *  works up against the bar and the tables) */
const CELL = 0.05, AT_PLACE = 0.3;

/** A piece of furniture as a circle on the floor (room m). */
export interface Circle { x: number; z: number; r: number; name: string }

/** How far off the straight line from `a` to `b` a point lies (m): + its right as he faces along it, the side
 *  `TavernNav.path` calls 1. */
function offLine(a: Point, b: Point, p: Point): number {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  return ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) / length;
}

/** Whether two ways from `a` to `b` go round opposite sides of the straight line, each at least `ROUND_OFF` off it. */
function roundsBoth(a: Point, b: Point, { left, right }: LongWay['planned']): boolean {
  const most = (way: readonly Point[], side: number) => Math.max(0, ...way.map((p) => offLine(a, b, p) * side));
  return most(right, 1) >= ROUND_OFF && most(left, -1) >= ROUND_OFF;
}

/** Whether the floor has any way at all from `a` to `b` keeping to `side` of the straight line (1 its right, -1 its
 *  left; 0 along it, on neither): every cell more than `ROUND_OFF` off it elsewhere walled off, the rest searched cell
 *  by cell, however long the way. */
function openRound(fits: (x: number, z: number) => boolean, a: Point, b: Point, side: number): boolean {
  const walled = (off: number) => (side ? off * side < -ROUND_OFF : Math.abs(off) > ROUND_OFF);
  const cellOf = (p: Point): [number, number] => [Math.round(p[0] / CELL), Math.round(p[1] / CELL)];
  const near = (x: number, z: number, p: Point) => Math.hypot(x - p[0], z - p[1]) < AT_PLACE;
  const start = cellOf(a), goal = cellOf(b);
  const seen = new Set([start.join()]);
  const queue = [start];
  while (queue.length) {
    const [cx, cz] = queue.pop()!;
    if (Math.hypot(cx - goal[0], cz - goal[1]) < 2) return true;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const next: [number, number] = [cx + dx, cz + dz], x = next[0] * CELL, z = next[1] * CELL;
      if (seen.has(next.join()) || walled(offLine(a, b, [x, z]))) continue;
      if (!fits(x, z) && !near(x, z, a) && !near(x, z, b)) continue;
      seen.add(next.join());
      queue.push(next);
    }
  }
  return false;
}

/** the stools (the room's seats and the bar's) and the tables, as circles: his own floor's, no lodger's upstairs */
export function furniture(seats: readonly Seat[]): Circle[] {
  const out: Circle[] = [];
  for (const seat of seats) {
    if (seat.circles.some((c) => c.aloft)) continue;
    for (const { x, z, r } of seat.circles) out.push({ x, z, r, name: `a seat at ${x.toFixed(1)}, ${z.toFixed(1)}` });
  }
  for (const z of BAR_STOOLS) out.push({ x: BAR_STOOL_X, z, r: 0.17, name: `the bar stool at ${z}` });
  for (const [name, t] of Object.entries(TABLES)) out.push({ x: t.x, z: t.z, r: t.reach + 0.12, name: `the ${name}` });
  return out;
}

/** The least room a way leaves (m), and where. */
interface Clearance { least: number; at: string }

/** The nearest a way comes to the furniture (m), its first and last `AT_PLACE` left out (he stands at a table to wipe
 *  it), and where. */
function clearanceOf(circles: readonly Circle[], from: Point, to: Point, way: readonly Point[]): Clearance {
  let least = Infinity, at = '', prev = from;
  for (const p of way) {
    const steps = Math.max(1, Math.ceil(Math.hypot(p[0] - prev[0], p[1] - prev[1]) / CELL));
    for (let k = 0; k <= steps; k++) {
      const x = prev[0] + ((p[0] - prev[0]) * k) / steps, z = prev[1] + ((p[1] - prev[1]) * k) / steps;
      if (Math.hypot(x - from[0], z - from[1]) < AT_PLACE || Math.hypot(x - to[0], z - to[1]) < AT_PLACE) continue;
      for (const c of circles) {
        const clear = Math.hypot(x - c.x, z - c.z) - c.r;
        if (clear < least) {
          least = clear;
          at = `${c.name} at ${x.toFixed(2)}, ${z.toFixed(2)}`;
        }
      }
    }
    prev = p;
  }
  return { least, at };
}

/** One of his long ways: its ends, what the floor lets him do (`through`, along the straight line; `left`, `right`,
 *  round either side of it), and the ways planned round each side. */
export interface LongWay {
  from: string;
  to: string;
  a: Point;
  b: Point;
  through: boolean;
  left: boolean;
  right: boolean;
  planned: { left: Point[]; right: Point[] };
}

/** Whether something stands between a way's ends with the floor open on both sides of it. */
export const openBoth = (way: LongWay): boolean => !way.through && way.left && way.right;

/** Whether he fits at a cell of the floor, each asked once: his ways' searches ask over a million times. */
function fitsByCell(tv: TavernKeeper): (x: number, z: number) => boolean {
  const known = new Map<number, boolean>();
  return (x, z) => {
    const key = Math.round(x / CELL) * 10000 + Math.round(z / CELL);
    let fits = known.get(key);
    if (fits === undefined) known.set(key, fits = tv.fits(x, z));
    return fits;
  };
}

/** Every way of his `ROUND_FROM` or longer, from each of his places to each other. */
export function longWays(tv: TavernKeeper): LongWay[] {
  const out: LongWay[] = [], fits = fitsByCell(tv);
  for (const from of STARTS) {
    for (const to of STARTS) {
      const a: Point = [PLACES[from].x, PLACES[from].z], b: Point = [PLACES[to].x, PLACES[to].z];
      if (Math.hypot(b[0] - a[0], b[1] - a[1]) < ROUND_FROM) continue;
      out.push({
        from,
        to,
        a,
        b,
        through: openRound(fits, a, b, 0),
        left: openRound(fits, a, b, -1),
        right: openRound(fits, a, b, 1),
        planned: { left: tv.way(a, b, -1), right: tv.way(a, b, 1) },
      });
    }
  }
  return out;
}

/** His ways about the room, planned from each of his places to each other, the shortest and round each side (nothing
 *  stepped): each there, clear of every stool and table, and round both sides wherever the floor allows it. */
export function plannedWays(tv: TavernKeeper, seats: readonly Seat[]): Found {
  const circles = furniture(seats), lines: string[] = [], problems: string[] = [];
  let worst = Infinity, worstAt = '', ways = 0;
  const long = longWays(tv), open = long.filter(openBoth);
  const oneSided = open.filter((way) => !roundsBoth(way.a, way.b, way.planned));
  for (const from of STARTS) {
    for (const to of STARTS) {
      if (from === to) continue;
      const a: Point = [PLACES[from].x, PLACES[from].z], b: Point = [PLACES[to].x, PLACES[to].z];
      for (const side of [0, 1, -1]) {
        const way = tv.way(a, b, side);
        const said = `${from} to ${to}${side ? ` round its ${side > 0 ? 'right' : 'left'}` : ''}`;
        if (!way.length) {
          problems.push(`no way planned from ${said}`);
          continue;
        }
        ways++;
        const { least, at } = clearanceOf(circles, a, b, way);
        if (least < worst) {
          worst = least;
          worstAt = `${said}, ${at}`;
        }
      }
    }
  }
  lines.push(
    `his ways planned: ${ways} of ${STARTS.length * (STARTS.length - 1) * 3} (each the shortest, round its left ` +
      `and round its right), their middles at least ${worst.toFixed(2)} m from a stool's or table's edge (${
        worstAt
      }); ` +
      `of the ${long.length} of ${ROUND_FROM} m or more, ${
        open.length
      } have something between and the floor open both ` +
      `sides of it, ${open.length - oneSided.length} of them planned round both`
  );
  if (worst < PLANNED_CLEAR) {
    problems.push(`a way planned passes ${worst.toFixed(2)} m from ${worstAt} (at least ${PLANNED_CLEAR})`);
  }
  if (oneSided.length) {
    const named = oneSided.map((way) => `${way.from} to ${way.to}`).join(', ');
    problems.push(`gait: planned round one side alone with the floor open on both: ${named}`);
  }
  if (open.length < OPEN_BOTH_LEAST) {
    problems.push(`gait: only ${open.length} of his ${long.length} long ways have the floor open both sides of what `
      + `stands between (at least ${OPEN_BOTH_LEAST})`);
  }
  return { lines, problems };
}
