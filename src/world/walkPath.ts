// The hero's own way to a spot he walks to of himself (a place picked on the village's map, an object clicked): the
// shortest way over a grid of where his body can stand, straightened into as few legs as it can be. The foes' fields
// (`navigation.ts`) know only round obstacles and the arena's ring; the village's walls, ledges and cottages are the
// wall's outlines, which the grid takes from the wall's own test of a body (`Wall.keepIn`). Walked straight at a spot
// over the map, he ran into whatever was in the way ("map waypoints dont work, when path is long and curved... it
// just runs into obstacles"). Where the place has two floors (Your House's loft over its room, `Relief.upper`), a grid
// a floor, each with what stands on it, and a way from one to the other goes by the stair: to its foot on the floor
// he's on, up or down it, and on from its other end over the other floor's grid.
import { G } from '../state';
import type { Obstacle } from '../types';
import { MARGIN } from './navigation';
import { aloftAt, onStorey, standsAloft, upperFloor } from './ground';

/** a cell of the grid (m), and of a small place's (a house's room, the wall no further than `SMALL` m from its
 *  middle): at half a metre a cell, a gap a body passes with the margin to spare (1.4 m between two pieces of furniture)
 *  was closed where no cell's middle fell in it, and a click into Your House's back corner walked him into the table */
const CELL = 0.5;
const SMALL = { most: 10, cell: 0.25 };
/** how far a body may be moved off a cell's middle by the wall's test and still stand there (m) */
const STANDS = 0.01;

/** A grid of where a body of `radius` can stand, for the place's wall and obstacles as they were when it was made. */
interface StandGrid {
  obstacles: Obstacle[];
  standing: string;
  radius: number;
  /** its cell's side (m) */
  cell: number;
  /** the floor of two it's for (`Relief.upper`): its upper, or its lower (or the place's one) */
  up: boolean;
  n: number;
  half: number;
  open: Uint8Array;
}

/** the grids made, the place's lower floor's (or its one) and its upper's */
const grids: { down: StandGrid | null; up: StandGrid | null } = { down: null, up: null };

/** Whether a walk finds its way (off: straight at the spot, as before it did; the lab's canary). */
export const routing = { on: true };

/** Whether a body of `radius` stands at (x, z): clear of every obstacle by its margin, and where the wall leaves it;
 *  on the upper floor of two (`up`) or the lower, the one bodies stand on now unless it's said. */
export function stands(x: number, z: number, radius: number, up = standsAloft()): boolean {
  return onStorey(up, () => standsHere(x, z, radius, up));
}

function standsHere(x: number, z: number, radius: number, up: boolean): boolean {
  for (const o of G.arena.obstacles) {
    if (o.h < 0.3 || (o.aloft !== undefined && o.aloft !== up)) continue;
    if (Math.hypot(x - o.x, z - o.z) < o.r + radius + MARGIN) return false;
  }
  const at = { x, z };
  G.arena.wall.keepIn(at, radius + MARGIN);
  return Math.hypot(at.x - x, at.z - z) < STANDS;
}

/** What of the place's obstacles a body walks round, as a key: the props' revision changes as they're restored after
 *  every run, the village's standing as they were, and made again by it the first walk after each run took 170 ms. */
function standingOf(obstacles: readonly Obstacle[]): string {
  let sum = 0;
  let count = 0;
  for (const o of obstacles) {
    if (o.h < 0.3) continue;
    count++;
    sum += o.x * 3.1 + o.z * 7.7 + o.r * 13.3;
  }
  return `${count}:${sum.toFixed(3)}`;
}

/** A grid being made a few rows at a time (`prepareWalks`): the rows before `row` are done. */
interface GridMaking { grid: StandGrid; row: number }
let making: GridMaking | null = null;

/** Whether `g` is the grid for the place shown now, a body of `radius` and its floor `up`. */
function current(g: StandGrid | undefined | null, radius: number, up: boolean): g is StandGrid {
  const obstacles = G.arena.obstacles;
  return !!g && g.obstacles === obstacles && g.standing === standingOf(obstacles) && g.radius === radius && g.up === up;
}

/** A grid for the place shown now, a body of `radius` and its floor `up`, its rows still to make. */
function newGrid(radius: number, up: boolean): StandGrid {
  const obstacles = G.arena.obstacles;
  const most = G.arena.wall.most, cell = most < SMALL.most ? SMALL.cell : CELL, n = Math.ceil((2 * most) / cell) + 2;
  return { obstacles, standing: standingOf(obstacles), radius, cell, up, n, half: (n * cell) / 2, open: new Uint8Array(n * n) };
}

/** Rows of `making`'s grid made, up to `rows` of them (all if not given); whether it's done. */
function makeRows(m: GridMaking, rows = Infinity): boolean {
  const { n, half, open, radius, up, cell } = m.grid;
  const end = Math.min(n - 1, Math.max(1, m.row) + rows);
  onStorey(up, () => {
    for (let j = Math.max(1, m.row); j < end; j++) {
      for (let i = 1; i < n - 1; i++) {
        open[j * n + i] = standsHere((i + 0.5) * cell - half, (j + 0.5) * cell - half, radius, up) ? 1 : 0;
      }
    }
  });
  m.row = end;
  return end >= n - 1;
}

/** The grid for the place shown now, a body of `radius` and its floor `up`, made again when what stands in it changes
 *  (what's left of one being made behind the lobby made now). */
function gridFor(radius: number, up = false): StandGrid {
  const key = up ? 'up' : 'down', made = grids[key];
  if (current(made, radius, up)) return made;
  const m = making && current(making.grid, radius, up) ? making : { grid: newGrid(radius, up), row: 1 };
  makeRows(m);
  if (making === m) making = null;
  grids[key] = m.grid;
  return m.grid;
}

const cellAt = (g: StandGrid, v: number): number => Math.min(g.n - 2, Math.max(1, Math.floor((v + g.half) / g.cell)));
const middleOf = (g: StandGrid, i: number): number => (i + 0.5) * g.cell - g.half;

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
  const obstacles = G.arena.obstacles, up = standsAloft(), key = up ? 'up' : 'down';
  if (grids[key]?.obstacles === obstacles || making?.grid.obstacles === obstacles) return;
  if (current(grids[key], radius, up)) return;
  const m: GridMaking = { grid: newGrid(radius, up), row: 1 };
  making = m;
  const step = (): void => {
    // (a walk took it over, or the place changed: whatever asks next makes its own)
    if (making !== m) return;
    if (!current(m.grid, radius, up)) {
      making = null;
      return;
    }
    if (makeRows(m, ROWS_A_TASK)) {
      grids[key] = m.grid;
      making = null;
      return;
    }
    setTimeout(step);
  };
  setTimeout(step);
}

/**
 * The way a body of `radius` at (x, z) walks to (tx, tz): the points it heads for in turn, the last the spot itself,
 * each leg one it walks straight; the spot alone where the way is clear or none is found. `toFloor`: the height of
 * the floor the spot is on, where the place has two (a spot up in the loft, from the room under it): a way from one
 * floor to the other goes by the stair.
 */
export function walkPath(x: number, z: number, tx: number, tz: number, radius: number, toFloor = 0): [number, number][] {
  if (!routing.on) return [[tx, tz]];
  const storey = upperFloor(), up = standsAloft(), toUp = aloftAt(toFloor);
  if (!storey || up === toUp) return wayOver(x, z, tx, tz, radius, up);
  // (to the stair's end on this floor, along it to its other, and on over that floor's grid)
  const stair = up ? [...storey.stair].reverse() : storey.stair, [ax, az] = stair[0], [bx, bz] = stair[stair.length - 1];
  return [...wayOver(x, z, ax, az, radius, up), ...stair.slice(1).map(([sx, sz]): [number, number] => [sx, sz]),
    ...wayOver(bx, bz, tx, tz, radius, toUp)];
}

/** The way over floor `up`'s grid alone from (x, z) to (tx, tz) (`walkPath`'s). */
function wayOver(x: number, z: number, tx: number, tz: number, radius: number, up: boolean): [number, number][] {
  const g = gridFor(radius, up);
  const from = nearestOpen(g, cellAt(g, x), cellAt(g, z));
  const to = nearestOpen(g, cellAt(g, tx), cellAt(g, tz));
  if (from < 0 || to < 0 || seesAlong(g, from, to)) return [[tx, tz]];
  const cells = shortest(g, from, to);
  if (!cells) return [[tx, tz]];
  // (straightened: from each corner on to the furthest cell still seen along open cells)
  const corners: [number, number][] = [];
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

/** How long the way `walkPath` finds from (x, z) to (tx, tz) is (m), the spot on a floor `toFloor` high. */
export function walkLength(x: number, z: number, tx: number, tz: number, radius: number, toFloor = 0): number {
  let length = 0;
  let fromX = x;
  let fromZ = z;
  for (const [toX, toZ] of walkPath(x, z, tx, tz, radius, toFloor)) {
    length += Math.hypot(toX - fromX, toZ - fromZ);
    fromX = toX;
    fromZ = toZ;
  }
  return length;
}
