// The hero's own way to a spot he walks to of himself (a place picked on the village's map, an object clicked): the
// shortest way over a grid of where his body can stand, straightened into as few legs as it can be. The foes' fields
// (`navigation.ts`) know only round obstacles and the arena's ring; the village's walls, ledges and cottages are the
// wall's outlines, which the grid takes from the wall's own test of a body (`Wall.keepIn`). Walked straight at a spot
// over the map, he ran into whatever was in the way ("map waypoints dont work, when path is long and curved... it
// just runs into obstacles").
import { G } from '../state';
import type { Obstacle } from '../types';
import { MARGIN, lineClear } from './navigation';

/** how much of a body's radius its first step to the grid keeps clear (it stands nearer things than the grid's margin) */
const STEP_BODY = 0.9;
/** a cell of the grid (m) */
const CELL = 0.5;
/** a cell of a house's room's grid (m): its aisles between a hearth, a chair and tables are a body's width and a little
 *  more, which half-metre cells closed (the library's east shelves had no way to them) */
const ROOM_CELL = 0.25;
/** how far a body may be moved off a cell's middle by the wall's test and still stand there (m) */
const STANDS = 0.01;

/** A grid of where a body of `radius` can stand, for the place's wall and obstacles as they were when it was made. */
interface StandGrid {
  obstacles: Obstacle[];
  standing: string;
  radius: number;
  n: number;
  half: number;
  cell: number;
  open: Uint8Array;
}

let grid: StandGrid | null = null;

/** Whether a walk finds its way (off: straight at the spot, as before it did; the lab's canary). */
export const routing = { on: true };

/** how far a body keeps off what stands in a house's room (m): the village's `MARGIN` sealed the library's scroll
 *  shelf into a corner its tables and desks left no way out of on the grid, a body's width and more between them */
const ROOM_MARGIN = 0.08;

/** Whether a body of `radius` stands at (x, z): clear of every obstacle by its margin, and where the wall leaves it. */
export function stands(x: number, z: number, radius: number): boolean {
  const margin = G.arena.room ? ROOM_MARGIN : MARGIN;
  for (const o of G.arena.obstacles) {
    if (o.h < 0.3 || o.moves) continue;
    if (Math.hypot(x - o.x, z - o.z) < o.r + radius + margin) return false;
  }
  const at = { x, z };
  G.arena.wall.keepIn(at, radius + margin);
  return Math.hypot(at.x - x, at.z - z) < STANDS;
}

/** What of the place's obstacles a body walks round, as a key: the props' revision changes as they're restored after
 *  every run, the village's standing as they were, and made again by it the first walk after each run took 170 ms. */
function standingOf(obstacles: readonly Obstacle[]): string {
  let sum = 0;
  let count = 0;
  for (const o of obstacles) {
    if (o.h < 0.3 || o.moves) continue;
    count++;
    sum += o.x * 3.1 + o.z * 7.7 + o.r * 13.3;
  }
  return `${count}:${sum.toFixed(3)}`;
}

/** A grid being made a few rows at a time (`prepareWalks`): the rows before `row` are done. */
interface GridMaking { grid: StandGrid; row: number }
let making: GridMaking | null = null;

/** Whether `g` is the grid for the place shown now and a body of `radius`. */
function current(g: StandGrid | undefined | null, radius: number): g is StandGrid {
  const obstacles = G.arena.obstacles;
  return !!g && g.obstacles === obstacles && g.standing === standingOf(obstacles) && g.radius === radius;
}

/** A grid for the place shown now and a body of `radius`, its rows still to make. */
function newGrid(radius: number): StandGrid {
  const obstacles = G.arena.obstacles;
  const cell = G.arena.room ? ROOM_CELL : CELL;
  const n = Math.ceil((2 * G.arena.wall.most) / cell) + 2;
  return { obstacles, standing: standingOf(obstacles), radius, n, half: (n * cell) / 2, cell, open: new Uint8Array(n * n) };
}

/** Rows of `making`'s grid made, up to `rows` of them (all if not given); whether it's done. */
function makeRows(m: GridMaking, rows = Infinity): boolean {
  const { n, half, open, radius, cell } = m.grid;
  const end = Math.min(n - 1, Math.max(1, m.row) + rows);
  for (let j = Math.max(1, m.row); j < end; j++) {
    for (let i = 1; i < n - 1; i++) {
      open[j * n + i] = stands((i + 0.5) * cell - half, (j + 0.5) * cell - half, radius) ? 1 : 0;
    }
  }
  m.row = end;
  return end >= n - 1;
}

/** The grid for the place shown now and a body of `radius`, made again when what stands in it changes (what's left of
 *  one being made behind the lobby made now). */
function gridFor(radius: number): StandGrid {
  if (current(grid, radius)) return grid;
  const m = making && current(making.grid, radius) ? making : { grid: newGrid(radius), row: 1 };
  makeRows(m);
  making = null;
  grid = m.grid;
  return grid;
}

const cellAt = (g: StandGrid, v: number): number => Math.min(g.n - 2, Math.max(1, Math.floor((v + g.half) / g.cell)));
const middleOf = (g: StandGrid, i: number): number => (i + 0.5) * g.cell - g.half;

/** The open cells within a few cells of (i, j), nearest first. */
function openNear(g: StandGrid, i: number, j: number): number[] {
  const found: [number, number][] = [];
  for (let dj = -4; dj <= 4; dj++) {
    for (let di = -4; di <= 4; di++) {
      const c = (j + dj) * g.n + (i + di);
      if (c >= 0 && c < g.open.length && g.open[c]) found.push([c, di * di + dj * dj]);
    }
  }
  return found.sort((a, b) => a[1] - b[1]).map(([c]) => c);
}

/** Whether a body of `radius` at (x, z) steps straight to cell `c`'s middle, nothing standing between. */
function stepsTo(g: StandGrid, x: number, z: number, c: number, radius: number): boolean {
  return stepClear(x, z, middleOf(g, c % g.n), middleOf(g, Math.floor(c / g.n)), radius * STEP_BODY);
}

/** Whether a body of `body` m at (x, z) steps straight to (tx, tz), nothing standing between but what it already
 *  stands against and steps away from (the line nearest the thing's middle where it starts). Asked as `lineClear`
 *  asks, a body stood against a bookcase (a shelf book's stand is nearer it than the grid's margin) stepped nowhere:
 *  his walk to the library's next book found no way, went straight at it past the hearth, and stood stuck in a gap
 *  narrower than he is (`lab insights`). */
function stepClear(x: number, z: number, tx: number, tz: number, body: number): boolean {
  const dx = tx - x, dz = tz - z, len2 = dx * dx + dz * dz;
  if (len2 < 1e-9) return true;
  for (const o of G.arena.obstacles) {
    if (o.moves) continue;
    const k = Math.min(1, ((o.x - x) * dx + (o.z - z) * dz) / len2);
    if (k <= 0) continue;
    const px = x + dx * k - o.x, pz = z + dz * k - o.z, r = o.r + body;
    if (px * px + pz * pz < r * r) return false;
  }
  return true;
}

/** The way over open cells from the open cell nearest (x, z) that he steps to straight and that has one to `to`.
 *  A body stood where no cell is open (the grid's margin round a desk or a case) was sent from the nearest open cell
 *  whatever stood between: one on a desk's far side saw the spot, and he walked straight at it, into the desk; and
 *  one in a pocket the margin cuts off (the library's scroll shelf between two tables) found no way on from it. */
function wayFrom(g: StandGrid, x: number, z: number, to: number, radius: number): number[] | null {
  for (const from of openNear(g, cellAt(g, x), cellAt(g, z))) {
    if (!stepsTo(g, x, z, from, radius)) continue;
    if (seesAlong(g, from, to)) return [from, to];
    const cells = shortest(g, from, to);
    if (cells) return cells;
  }
  return null;
}

/** The open cell nearest (i, j) within a few cells, or -1. */
function nearestOpen(g: StandGrid, i: number, j: number): number {
  let best = -1;
  let bestD = Infinity;
  for (let dj = -4; dj <= 4; dj++) {
    for (let di = -4; di <= 4; di++) {
      const c = (j + dj) * g.n + (i + di);
      if (c < 0 || c >= g.open.length || !g.open[c]) continue;
      const d = di * di + dj * dj;
      if (d < bestD) {
        bestD = d;
        best = c;
      }
    }
  }
  return best;
}

/** Whether every cell along the line from cell a to cell b is open (a body walks it straight). */
function seesAlong(g: StandGrid, a: number, b: number): boolean {
  const ax = a % g.n, az = Math.floor(a / g.n), bx = b % g.n, bz = Math.floor(b / g.n);
  const steps = Math.ceil(Math.hypot(bx - ax, bz - az) * 2);
  for (let k = 1; k < steps; k++) {
    const t = k / steps;
    const c = Math.round(az + (bz - az) * t) * g.n + Math.round(ax + (bx - ax) * t);
    if (!g.open[c]) return false;
  }
  return true;
}

/** The cells of the shortest way from cell `from` to cell `to` over the open cells (8 ways, no corner cut), or none. */
function shortest(g: StandGrid, from: number, to: number): number[] | null {
  const cost = new Float32Array(g.open.length).fill(Infinity);
  const came = new Int32Array(g.open.length).fill(-1);
  const queue: number[] = [from];
  cost[from] = 0;
  // (each step's cells across and along: a diagonal steps by both, and both must be open)
  const across = [1, -1, 0, 0, 1, -1, 1, -1];
  const along = [0, 0, 1, -1, 1, 1, -1, -1];
  const tx = to % g.n, tz = Math.floor(to / g.n);
  const guess = (c: number): number => Math.hypot((c % g.n) - tx, Math.floor(c / g.n) - tz);
  while (queue.length) {
    // (the queue's best by cost and guess: a few thousand cells at most, a linear pick is quick enough)
    let at = 0;
    for (let k = 1; k < queue.length; k++) {
      if (cost[queue[k]] + guess(queue[k]) < cost[queue[at]] + guess(queue[at])) at = k;
    }
    const c = queue[at];
    queue[at] = queue[queue.length - 1];
    queue.pop();
    if (c === to) break;
    for (let k = 0; k < 8; k++) {
      const next = c + across[k] + along[k] * g.n;
      if (!g.open[next]) continue;
      if (k >= 4 && (!g.open[c + across[k]] || !g.open[c + along[k] * g.n])) continue;
      const v = cost[c] + (k < 4 ? 1 : Math.SQRT2);
      if (v >= cost[next]) continue;
      if (cost[next] === Infinity) queue.push(next);
      cost[next] = v;
      came[next] = c;
    }
  }
  if (cost[to] === Infinity) return null;
  const cells = [to];
  while (cells[cells.length - 1] !== from) cells.push(came[cells[cells.length - 1]]);
  return cells.reverse();
}

/** the grid's rows made a task behind the lobby (each row about 1 ms on a desktop, the grid some 180 of them: a task each a frame's sliver) */
const ROWS_A_TASK = 2;

/** The grid of the place shown made ahead for a body of `radius`, a few rows a task once the lobby shows: made at a
 *  walk's first call, it held the first map click up 240 ms, and in the boot's task it was 120 to 176 ms of a return's
 *  loading. A walk asked for before it's done makes the rest at once. */
export function prepareWalks(radius: number): void {
  // (asked every frame the village shows: once its grid's made or being made, nothing to do)
  const obstacles = G.arena.obstacles;
  if (grid?.obstacles === obstacles || making?.grid.obstacles === obstacles) return;
  if (current(grid, radius)) return;
  const m: GridMaking = { grid: newGrid(radius), row: 1 };
  making = m;
  const step = (): void => {
    // (a walk took it over, or the place changed: whatever asks next makes its own)
    if (making !== m) return;
    if (!current(m.grid, radius)) {
      making = null;
      return;
    }
    if (makeRows(m, ROWS_A_TASK)) {
      grid = m.grid;
      making = null;
      return;
    }
    setTimeout(step);
  };
  setTimeout(step);
}

/**
 * The way a body of `radius` at (x, z) walks to (tx, tz): the points it heads for in turn, the last the spot itself,
 * each leg one it walks straight; the spot alone where the way is clear or none is found.
 */
export function walkPath(x: number, z: number, tx: number, tz: number, radius: number): [number, number][] {
  if (!routing.on) return [[tx, tz]];
  const g = gridFor(radius);
  const to = nearestOpen(g, cellAt(g, tx), cellAt(g, tz));
  if (to < 0) return [[tx, tz]];
  const cells = wayFrom(g, x, z, to, radius);
  if (!cells) return [[tx, tz]];
  // (from where he stands to the first cell, unless he's in it or sees the spot itself)
  const corners: [number, number][] = [];
  const first = cells[0];
  const inFirst = cellAt(g, x) === first % g.n && cellAt(g, z) === Math.floor(first / g.n);
  if (!inFirst && !lineClear(x, z, tx, tz, radius * STEP_BODY)) {
    corners.push([middleOf(g, first % g.n), middleOf(g, Math.floor(first / g.n))]);
  }
  // (straightened: from each corner on to the furthest cell still seen along open cells)
  let at = 0;
  while (at < cells.length - 1) {
    let next = cells.length - 1;
    while (next > at + 1 && !seesAlong(g, cells[at], cells[next])) next--;
    if (next < cells.length - 1) corners.push([middleOf(g, cells[next] % g.n), middleOf(g, Math.floor(cells[next] / g.n))]);
    at = next;
  }
  corners.push([tx, tz]);
  return corners;
}

/** Whether a body of `radius` at (x, z) has a way to (tx, tz): the grid's open cell nearest it within `last` m, the
 *  walk's straight last step (a spot by a bookcase is nearer it than the grid's margin lets a cell be), and a way over
 *  open cells there. Walked to where none was, he walked straight at it into what stood between (the library's study
 *  sent a hero to a shelf no way reached). */
export function reaches(x: number, z: number, tx: number, tz: number, radius: number, last = 1): boolean {
  const g = gridFor(radius);
  const to = nearestOpen(g, cellAt(g, tx), cellAt(g, tz));
  if (to < 0) return false;
  if (Math.hypot(middleOf(g, to % g.n) - tx, middleOf(g, Math.floor(to / g.n)) - tz) > last) return false;
  return !!wayFrom(g, x, z, to, radius);
}

/** How long the way `walkPath` finds from (x, z) to (tx, tz) is (m). */
export function walkLength(x: number, z: number, tx: number, tz: number, radius: number): number {
  let length = 0;
  let fromX = x;
  let fromZ = z;
  for (const [toX, toZ] of walkPath(x, z, tx, tz, radius)) {
    length += Math.hypot(toX - fromX, toZ - fromZ);
    fromX = toX;
    fromZ = toZ;
  }
  return length;
}
