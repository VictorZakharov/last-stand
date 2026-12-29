// The hero's own way to a spot he walks to of himself (a place picked on the village's map, an object clicked): the
// shortest way over a grid of where his body can stand, straightened into as few legs as it can be. The foes' fields
// (`navigation.ts`) know only round obstacles and the arena's ring; the village's walls, ledges and cottages are the
// wall's outlines, which the grid takes from the wall's own test of a body (`Wall.keepIn`). Walked straight at a spot
// over the map, he ran into whatever was in the way ("map waypoints dont work, when path is long and curved... it
// just runs into obstacles"). Where the place has two floors (Homestead's loft over its room, `Relief.upper`), a grid
// a floor, each with what stands on it, and a way from one to the other goes by the stair: to its foot on the floor
// he's on, up or down it, and on from its other end over the other floor's grid.
import { G } from '../state';
import { perfClock } from '../core/perfClock.ts';
import type { Obstacle } from '../types';
import type { Room } from './rooms';
import { MARGIN, lineClear } from './navigation';
import { aloftAt, groundHeight, onStorey, standsAloft, upperFloor } from './ground';

/** a cell of the grid (m), and of a small place's (a house's room, or a wall no further than `SMALL` m from its
 *  middle; the Homestead's two rooms as one scene reach 11.7 m from theirs): at half a metre a cell, a gap a body passes with the margin to spare (1.4 m between two pieces of furniture)
 *  was closed where no cell's middle fell in it, and a click into Homestead's back corner walked him into the table */
const CELL = 0.5;
const SMALL = { most: 10, cell: 0.25 };
/** A room's second look where that grid finds no way: its cell (m), and how far a body keeps off what stands there (m).
 *  The gap from Odo's crates to the chess chair by them is 13 cm wider than a body, slantwise: no cell's middle fell
 *  in it with `ROOM_MARGIN` to spare, and a player sitting down to Odo's board walked straight at his chair into the
 *  crates and stood there (`lab ui --states chessOdo`). `on` off: no second look (the lab's canary). */
export const CLOSER = { cell: 0.125, margin: 0.02, on: true };
/** how much of a body's radius its first step to the grid keeps clear (it stands nearer things than the grid's
 *  margin) */
const STEP_BODY = 0.9;
/** how far a body may be moved off a cell's middle by the wall's test and still stand there (m) */
const STANDS = 0.01;

/** A grid of where a body of `radius` can stand, for the place's wall and obstacles as they were when it was made. */
interface StandGrid {
  toll?: Float32Array;
  wardWall?: Room['wall'];
  approach?: { from: number; to: number; cells: number[] };
  obstacles: Obstacle[];
  standing: string;
  radius: number;
  /** its cell's side (m), and how far a body keeps off what stands there (m) */
  cell: number;
  margin: number;
  /** the floor of two it's for (`Relief.upper`): its upper, or its lower (or the place's one) */
  up: boolean;
  n: number;
  half: number;
  open: Uint8Array;
}

/** the grids made for each place's obstacle array (lower floor and upper floor), kept across room transitions so
 *  entering a house never evicts the village's ~62k-cell walk grid (69-475 ms spikes in AT6X-8WER, HDCG-Q0M7, 1VD1-R4ZA) */
type PlaceGrids = Record<'down' | 'up' | 'downCloser' | 'upCloser', StandGrid | null>;
const gridsByPlace = new WeakMap<Obstacle[], PlaceGrids>();
function placeGrids(obstacles: Obstacle[]): PlaceGrids {
  let slot = gridsByPlace.get(obstacles);
  if (!slot) {
    slot = { down: null, up: null, downCloser: null, upCloser: null };
    gridsByPlace.set(obstacles, slot);
  }
  return slot;
}

/** what a check may break, to prove it's caught (`lab village --only objectsReached --canary`): a spot with no way
 *  to it as near as it is straight */
export const WAY_CANARY = { straight: false };
/** Whether a walk finds its way (off: straight at the spot, as before it did; the lab's canary). */
export const routing = { on: true };

/** how far a body keeps off what stands in a house's room (m): the village's `MARGIN` sealed the library's scroll
 *  shelf into a corner its tables and desks left no way out of on the grid, a body's width and more between them */
const ROOM_MARGIN = 0.08;

/** Whether a body of `radius` stands at (x, z): clear of every obstacle by its margin, and where the wall leaves it;
 *  on the upper floor of two (`up`) or the lower, the one bodies stand on now unless it's said. */
export function stands(x: number, z: number, radius: number, up = standsAloft()): boolean {
  return onStorey(up, () => standsHere(x, z, radius, up));
}

function standsHere(x: number, z: number, radius: number, up: boolean): boolean {
  const margin = G.arena.room ? ROOM_MARGIN : MARGIN;
  const pad = radius + margin;
  for (const o of G.arena.obstacles) {
    if (o.h < 0.3 || o.moves || (o.aloft !== undefined && o.aloft !== up)) continue;
    const dx = x - o.x, dz = z - o.z, rr = o.r + pad;
    if (dx * dx + dz * dz < rr * rr) return false;
  }
  return G.arena.wall.standsIn(x, z, pad, STANDS);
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

/** A grid being made a slice at a time (`prepareWalks`): rows before `row`, and columns before `col` on `row`, are done. */
interface GridMaking { grid: StandGrid; row: number; col: number }
let making: GridMaking | null = null;

/** Whether `g` is the grid for the place shown now, a body of `radius` and its floor `up`. */
function current(g: StandGrid | undefined | null, radius: number, up: boolean): g is StandGrid {
  const obstacles = G.arena.obstacles;
  return !!g && g.obstacles === obstacles && g.standing === standingOf(obstacles) && g.radius === radius && g.up === up;
}

// A large ward uses the same quarter-metre cells as a cottage. Test its walls
// only where the search goes. Keep the border shut and stamp obstacles first.
const UNTESTED = 3;
const lazyWalls = () => G.arena.room === 'castle' || G.arena.room === 'castleKeep';

/** A grid for the place shown now, a body of `radius` and its floor `up`, its rows still to make (`closer`: a room's
 *  second look, `CLOSER`).
 *  Static obstacle discs are stamped once into `open` as `2` via each obstacle's cell bounding box (~2k cell checks
 *  instead of scanning every obstacle at every cell of the ~62k-cell grid). */
function newGrid(radius: number, up: boolean, closer = false, ward?: Room): StandGrid {
  const { obstacles, wall } = ward ?? G.arena;
  const room = ward ?? G.arena.room;
  const most = wall.most;
  const cell = closer ? CLOSER.cell : room || most < SMALL.most ? SMALL.cell : CELL;
  const margin = closer ? CLOSER.margin : room ? ROOM_MARGIN : MARGIN;
  // (an odd count out of doors, whatever the place's size, so the cells' middles fall on whole and half metres: the
  // hall of heroes' door leaves a body a gap narrower than a cell, at x -1.5, and as the village grew to an even count
  // no middle fell in it and no walk found its way in)
  const across = Math.ceil((2 * most) / cell) + 2, n = room ? across : across | 1;
  const half = (n * cell) / 2;
  const open = new Uint8Array(n * n);
  const lazy = !!ward || lazyWalls();
  const pad = radius + margin;
  if (lazy) {
    for (let j = 1; j < n - 1; j++) open.fill(UNTESTED, j * n + 1, (j + 1) * n - 1);
    wall.clearInterior(open, n, cell, pad, up, UNTESTED);
  }
  for (let o = 0; o < obstacles.length; o++) {
    const ob = obstacles[o];
    if (ob.h < 0.3 || ob.moves || (ob.aloft !== undefined && ob.aloft !== up)) continue;
    const rr = ob.r + pad, rr2 = rr * rr;
    const i0 = Math.max(1, Math.floor((ob.x - rr + half) / cell));
    const i1 = Math.min(n - 2, Math.ceil((ob.x + rr + half) / cell));
    const j0 = Math.max(1, Math.floor((ob.z - rr + half) / cell));
    const j1 = Math.min(n - 2, Math.ceil((ob.z + rr + half) / cell));
    for (let j = j0; j <= j1; j++) {
      const dz = (j + 0.5) * cell - half - ob.z;
      const dz2 = dz * dz;
      if (dz2 >= rr2) continue;
      const row = j * n;
      for (let i = i0; i <= i1; i++) {
        const dx = (i + 0.5) * cell - half - ob.x;
        if (dx * dx + dz2 < rr2) open[row + i] = lazy ? 0 : 2;
      }
    }
  }
  return { wardWall: ward?.wall, obstacles, standing: standingOf(obstacles), radius, cell, margin, up, n, half, open };
}

/** Stamp static obstacles after seating, while the ward's pipelines finish.
 *  gridFor still validates the layout and tests uncertain cells on demand. */
export function prepareWardWalks(ward: Room, radius: number, arch: { x: number; z: number }, door: { x: number; z: number }): void {
  const grid = newGrid(radius, false, false, ward);
  placeGrids(ward.obstacles).down = grid;
  // The arch and keep are fixed. Warm this crossing while pipelines compile,
  // including the wall tests that other walks through the courtyard share.
  // Leave start clearance, smoothing and the final exact point to the live walk.
  const from = cellAt(grid, arch.z) * grid.n + cellAt(grid, arch.x);
  const to = nearestOpen(grid, cellAt(grid, door.x), cellAt(grid, door.z));
  if (to < 0 || !cellOpen(grid, from) || seesAlong(grid, from, to)) return;
  const cells = shortest(grid, from, to);
  if (cells) grid.approach = { from, to, cells };
}

/** Remaining cells of `making`'s grid made (up to `budgetMs` if finite; all if Infinity); whether it's done. */
function makeRows(m: GridMaking, budgetMs = Infinity): boolean {
  const { n, half, open, radius, up, cell, margin } = m.grid;
  const unlimited = !Number.isFinite(budgetMs);
  const began = unlimited ? 0 : perfClock.now();
  const pad = radius + margin;
  const wall = G.arena.wall;
  let done = false;
  onStorey(up, () => {
    let j = Math.max(1, m.row);
    let i = Math.max(1, m.col);
    let checked = 0;
    while (j < n - 1) {
      const idx = j * n + i;
      if (open[idx] === 2) {
        open[idx] = 0;
      } else {
        const cx = (i + 0.5) * cell - half;
        const cz = (j + 0.5) * cell - half;
        open[idx] = wall.standsIn(cx, cz, pad, STANDS) ? 1 : 0;
      }
      i++;
      if (i >= n - 1) { i = 1; j++; }
      if (!unlimited && (++checked & 7) === 0 && perfClock.now() - began >= budgetMs) {
        m.row = j;
        m.col = i;
        return;
      }
    }
    m.row = n - 1;
    m.col = 1;
    done = true;
  });
  return done;
}

/** The grid for the place shown now, a body of `radius` and its floor `up`, made again when what stands in it changes
 *  (what's left of one being made behind the lobby made now). `closer`: a room's second look (`CLOSER`). */
function gridFor(radius: number, up = false, closer = false): StandGrid {
  const slot = placeGrids(G.arena.obstacles);
  const key = up ? (closer ? 'upCloser' : 'up') : closer ? 'downCloser' : 'down';
  const made = slot[key];
  if (current(made, radius, up)) return made;
  const begun = !closer && making && current(making.grid, radius, up);
  const m = begun ? making! : { grid: newGrid(radius, up, closer), row: 1, col: 1 };
  if (!lazyWalls()) makeRows(m);
  if (making === m) making = null;
  slot[key] = m.grid;
  return m.grid;
}

const cellAt = (g: StandGrid, v: number): number => Math.min(g.n - 2, Math.max(1, Math.floor((v + g.half) / g.cell)));
const middleOf = (g: StandGrid, i: number): number => (i + 0.5) * g.cell - g.half;

function cellOpen(g: StandGrid, c: number): boolean {
  if (g.open[c] === UNTESTED) {
    const x = middleOf(g, c % g.n), z = middleOf(g, Math.floor(c / g.n));
    g.open[c] = onStorey(g.up, () => (g.wardWall ?? G.arena.wall).standsIn(x, z, g.radius + g.margin, STANDS)) ? 1 : 0;
  }
  return g.open[c] === 1;
}

/** how many cells round a spot are looked at for an open one: 4, a metre in a room, and as far on its closer grid */
const cellsNear = (g: StandGrid): number => g.cell < SMALL.cell ? Math.round((4 * SMALL.cell) / g.cell) : 4;

/** The open cells within a few cells of (i, j), nearest first. */
function openNear(g: StandGrid, i: number, j: number): number[] {
  const found: [number, number][] = [];
  const near = cellsNear(g);
  for (let dj = -near; dj <= near; dj++) {
    for (let di = -near; di <= near; di++) {
      const c = (j + dj) * g.n + (i + di);
      if (c >= 0 && c < g.open.length && cellOpen(g, c)) found.push([c, di * di + dj * dj]);
    }
  }
  return found.sort((a, b) => a[1] - b[1]).map(([c]) => c);
}

/** Whether a body of `radius` at (x, z) steps straight to cell `c`'s middle, nothing standing between. */
function stepsTo(g: StandGrid, x: number, z: number, c: number, radius: number): boolean {
  return stepClear(x, z, middleOf(g, c % g.n), middleOf(g, Math.floor(c / g.n)), radius * STEP_BODY, g.up);
}

/** Whether a body of `body` m at (x, z) steps straight to (tx, tz), nothing standing between but what it already
 *  stands against and steps away from (the line nearest the thing's middle where it starts). Asked as `lineClear`
 *  asks, a body stood against a bookcase (a shelf book's stand is nearer it than the grid's margin) stepped nowhere:
 *  his walk to the library's next book found no way, went straight at it past the hearth, and stood stuck in a gap
 *  narrower than he is (`lab insights`). */
function stepClear(x: number, z: number, tx: number, tz: number, body: number, up: boolean): boolean {
  const dx = tx - x, dz = tz - z, len2 = dx * dx + dz * dz;
  if (len2 < 1e-9) return true;
  for (const o of G.arena.obstacles) {
    // (the other floor's things aren't in his way, nor one that walks off)
    if (o.moves || (o.aloft !== undefined && o.aloft !== up)) continue;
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
  const tried = failed?.find((one) => one.grid === g && one.x === x && one.z === z);
  if (tried && !tried.reached[to]) return null;
  // (the cells a search that found no way reached: none of them has one either, so a start among them is passed by.
  // Searched again from each of up to 81 cells round him, a spot with no way to it cost 81 searches of the whole
  // part of the floor he stood in)
  let noWay: Uint8Array | null = null;
  for (const from of openNear(g, cellAt(g, x), cellAt(g, z))) {
    if (noWay?.[from]) continue;
    if (!stepsTo(g, x, z, from, radius)) continue;
    if (!g.toll && seesAlong(g, from, to)) return [from, to];
    if (g.approach?.from === from && g.approach.to === to) return g.approach.cells;
    noWay ??= new Uint8Array(g.open.length);
    const cells = shortest(g, from, to, noWay);
    if (cells) return cells;
  }
  if (noWay) failed?.push({ grid: g, x, z, reached: noWay });
  return null;
}

/** While many spots are looked at from one (`standNear`): the cells a search from there that found no way had reached. A spot in
 *  none of them has none either: a click on a yard nothing leads into was a search of the whole ward for each spot round it. */
let failed: { grid: StandGrid; x: number; z: number; reached: Uint8Array }[] | null = null;

/** The open cell nearest (i, j) within a few cells, or -1. */
function nearestOpen(g: StandGrid, i: number, j: number): number {
  if (cellOpen(g, j * g.n + i)) return j * g.n + i;
  let best = -1;
  let bestD = Infinity;
  const near = cellsNear(g);
  for (let dj = -near; dj <= near; dj++) {
    for (let di = -near; di <= near; di++) {
      const c = (j + dj) * g.n + (i + di);
      if (c < 0 || c >= g.open.length || !cellOpen(g, c)) continue;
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
function seesAlong(g: StandGrid, a: number, b: number, checkCorners = false): boolean {
  const ax = a % g.n, az = Math.floor(a / g.n), bx = b % g.n, bz = Math.floor(b / g.n);
  const steps = Math.ceil(Math.hypot(bx - ax, bz - az) * 2);
  let x = ax, z = az;
  for (let k = 1; k <= steps; k++) {
    const t = k / steps;
    const nx = Math.round(ax + (bx - ax) * t), nz = Math.round(az + (bz - az) * t);
    if (!cellOpen(g, nz * g.n + nx)) return false;
    if (checkCorners && nx !== x && nz !== z && (!cellOpen(g, nz * g.n + x) || !cellOpen(g, z * g.n + nx))) return false;
    x = nx;
    z = nz;
  }
  return true;
}

const ACROSS = [1, -1, 0, 0, 1, -1, 1, -1];
const ALONG = [0, 0, 1, -1, 1, 1, -1, -1];
/** Reusable scratch buffers for `shortest` A* so clicks/drags allocate no 500 KB typed arrays and avoid O(V^2) scans. */
let astarCost = new Float32Array(0);
let astarCame = new Int32Array(0);
let astarStamp = new Uint32Array(0);
let astarRun = 0;
let heapCell = new Int32Array(256);
let heapF = new Float32Array(256);

/** The cells of the shortest way from cell `from` to cell `to` over the open cells (8 ways, no corner cut), or none;
 *  with none, every cell it reached is marked in `reached` (given). */
function shortest(g: StandGrid, from: number, to: number, reached?: Uint8Array): number[] | null {
  const len = g.open.length, n = g.n;
  if (astarCost.length < len) {
    astarCost = new Float32Array(len);
    astarCame = new Int32Array(len);
    astarStamp = new Uint32Array(len);
    astarRun = 0;
  }
  if (++astarRun === 0) {
    astarStamp.fill(0);
    astarRun = 1;
  }
  const stamp = astarRun;
  const tx = to % n, tz = (to / n) | 0;
  // On the large castle grids use the exact unobstructed eight-way cost.
  // The Euclidean estimate explores a wide strip even for a clear diagonal.
  const castle = !!g.wardWall || lazyWalls();
  const remaining = (dx: number, dz: number): number => {
    if (!castle) return Math.hypot(dx, dz);
    dx = Math.abs(dx);
    dz = Math.abs(dz);
    return Math.max(dx, dz) + (Math.SQRT2 - 1) * Math.min(dx, dz);
  };
  let heapSize = 0;
  const push = (cell: number, f: number): void => {
    if (heapSize >= heapCell.length) {
      const nextCell = new Int32Array(heapCell.length * 2);
      const nextF = new Float32Array(heapF.length * 2);
      nextCell.set(heapCell);
      nextF.set(heapF);
      heapCell = nextCell;
      heapF = nextF;
    }
    let idx = heapSize++;
    while (idx > 0) {
      const parent = (idx - 1) >> 1;
      if (heapF[parent] <= f) break;
      heapCell[idx] = heapCell[parent];
      heapF[idx] = heapF[parent];
      idx = parent;
    }
    heapCell[idx] = cell;
    heapF[idx] = f;
  };
  astarStamp[from] = stamp;
  astarCost[from] = 0;
  astarCame[from] = -1;
  push(from, remaining((from % n) - tx, ((from / n) | 0) - tz));
  while (heapSize > 0) {
    const c = heapCell[0];
    const f = heapF[0];
    heapSize--;
    if (heapSize > 0) {
      const lastC = heapCell[heapSize];
      const lastF = heapF[heapSize];
      let idx = 0;
      const half = heapSize >> 1;
      while (idx < half) {
        let child = (idx << 1) + 1;
        const right = child + 1;
        if (right < heapSize && heapF[right] < heapF[child]) child = right;
        if (lastF <= heapF[child]) break;
        heapCell[idx] = heapCell[child];
        heapF[idx] = heapF[child];
        idx = child;
      }
      heapCell[idx] = lastC;
      heapF[idx] = lastF;
    }
    const gCur = astarCost[c];
    const cx = c % n, cz = (c / n) | 0;
    if (f > gCur + remaining(cx - tx, cz - tz) + 1e-4) continue;
    if (c === to) break;
    for (let k = 0; k < 8; k++) {
      const ax = ACROSS[k], az = ALONG[k];
      const next = c + ax + az * n;
      if (!cellOpen(g, next)) continue;
      if (k >= 4 && (!cellOpen(g, c + ax) || !cellOpen(g, c + az * n))) continue;
      const v = gCur + (k < 4 ? 1 : Math.SQRT2) * (g.toll?.[next] ?? 1);
      // Compare at the same precision as the cache. A rounded-up diagonal
      // otherwise requeues an identical path through each of its neighbours.
      if (astarStamp[next] === stamp && (castle || g.toll ? Math.fround(v) : v) >= astarCost[next]) continue;
      astarStamp[next] = stamp;
      astarCost[next] = v;
      astarCame[next] = c;
      push(next, v + remaining(cx + ax - tx, cz + az - tz));
    }
  }
  if (astarStamp[to] !== stamp) {
    if (reached) for (let c = 0; c < len; c++) if (astarStamp[c] === stamp) reached[c] = 1;
    return null;
  }
  const cells = [to];
  while (cells[cells.length - 1] !== from) cells.push(astarCame[cells[cells.length - 1]]);
  return cells.reverse();
}

/** time budget per animation frame while preparing a walk grid behind the lobby (ms): kept under 0.75 ms so 144 Hz
 *  frames (~6.9 ms) stay smooth while the optimized grid finishes in a few frames */
const SLICE_MS = 0.75;

const nextWalkFrame = (fn: () => void): void => {
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(fn);
  else setTimeout(fn);
};

/** The grid of the place shown made ahead for a body of `radius`, a few cells a frame once the lobby shows: made at a
 *  walk's first call, it held the first map click up 240 ms, and in the boot's task it was 120 to 176 ms of a return's
 *  loading. A walk asked for before it's done makes the rest at once. */
export function prepareWalks(radius: number): void {
  if (lazyWalls()) return;
  // (asked every frame the village shows: once its grid's made or being made, nothing to do)
  const obstacles = G.arena.obstacles, up = standsAloft(), key = up ? 'up' : 'down';
  const slot = placeGrids(obstacles);
  if (slot[key]?.obstacles === obstacles || making?.grid.obstacles === obstacles) return;
  if (current(slot[key], radius, up)) return;
  const m: GridMaking = { grid: newGrid(radius, up), row: 1, col: 1 };
  making = m;
  const step = (): void => {
    // (a walk took it over, or the place changed: whatever asks next makes its own)
    if (making !== m) return;
    if (!current(m.grid, radius, up)) {
      making = null;
      return;
    }
    if (makeRows(m, SLICE_MS)) {
      placeGrids(m.grid.obstacles)[key] = m.grid;
      making = null;
      return;
    }
    nextWalkFrame(step);
  };
  nextWalkFrame(step);
}

/**
 * The way a body of `radius` at (x, z) walks to (tx, tz): the points it heads for in turn, the last the spot itself,
 * each leg one it walks straight; the spot alone where the way is clear or none is found. `toFloor`: the height of
 * the floor the spot is on, where the place has two (a spot up in the loft, from the room under it): a way from one
 * floor to the other goes by the stair.
 */
export function walkPath(x: number, z: number, tx: number, tz: number, radius: number, toFloor = 0): [number, number][] {
  return routing.on ? wayTo(x, z, tx, tz, radius, toFloor).points : [[tx, tz]];
}

/** A way's points, and whether it's one he can walk: with none found it's the spot alone, straight at it. */
interface Way { points: [number, number][]; found: boolean }

/** `walkPath`'s way, over the stair where the spot is on the other floor. */
export function wayTo(x: number, z: number, tx: number, tz: number, radius: number, toFloor: number): Way {
  const storey = upperFloor(), up = standsAloft(), toUp = aloftAt(toFloor);
  if (!storey) return wayOver(x, z, tx, tz, radius, up);
  const ways = [storey.stair, ...(storey.others ?? [])];
  const from = STAIR_CANARY.fromItsEnd ? null : stairUnder(climbsOf(storey, ways), x, z, up !== toUp);
  if (from) return wayOffStair(from, tx, tz, radius, toFloor, toUp);
  if (up === toUp) return wayOver(x, z, tx, tz, radius, up);
  // (to the stair's end on this floor, along it to its other, and on over that floor's grid; of two, by the one that's
  // the shorter way)
  let best: Way | null = null;
  let least = Infinity;
  for (const one of ways) {
    const stair = up ? [...one].reverse() : one, [ax, az] = stair[0], [bx, bz] = stair[stair.length - 1];
    const before = toStairs?.get(ways.indexOf(one)) ?? wayOver(x, z, ax, az, radius, up), after = wayOver(bx, bz, tx, tz, radius, toUp);
    toStairs?.set(ways.indexOf(one), before);
    const way: Way = {
      points: [...before.points, ...stair.slice(1).map(([sx, sz]): [number, number] => [sx, sz]), ...after.points],
      found: before.found && after.found,
    };
    const length = longOf(x, z, way.points);
    if (best && (best.found && !way.found || best.found === way.found && length >= least)) continue;
    best = way;
    least = length;
  }
  return best!;
}

/** the way from where he stands to each stair of the place, while the spots round one are tried (`standNear`): the same for all of
 *  them, and searched again for each it was hundreds of searches in a frame, for a spot of the other floor with no way to it */
let toStairs: Map<number, Way> | null = null;

/** a canary's: a way begun on a stair goes by its end first, as every one did */
export const STAIR_CANARY = { fromItsEnd: false };
/** how far off a stair's line, and off its height there, a body is still on it, how far off it before its doorway (m), and the
 *  share of the way in from its end past which he's through the door */
const ON_STAIR = { off: 0.75, over: 0.55, door: 0.3, through: 0.6 };
/** nearer a stair's foot or head than this in height (m), a body stands on the floor there */
const OFF_STAIR = 0.3;

/** A stair's way with the height of each of its points: a spiral's lie over one another. */
type Climb = readonly (readonly [number, number, number])[];
const climbs = new WeakMap<object, Climb[]>();

/** `ways`' points with their heights: each the lower of the two floors' there that isn't under the point before. */
function climbsOf(storey: object, ways: readonly (readonly (readonly [number, number])[])[]): Climb[] {
  const kept = climbs.get(storey);
  if (kept) return kept;
  const made = ways.map((way) => {
    let last = -Infinity;
    return way.map(([x, z]): readonly [number, number, number] => {
      const [low, high] = [false, true].map((up) => onStorey(up, () => groundHeight(x, z)));
      last = low > last - 0.1 ? low : high;
      return [x, z, last];
    });
  });
  climbs.set(storey, made);
  return made;
}

/** Where on a stair a body is: between its `next` point and the one before, `off` the line between them. */
interface OnStair { climb: Climb; next: number; off: number }

/** Where on `climb` (x, z) at a height of `y` is, between its foot and its head, within `off` of its line; or null.
 *  `crossing`: a body on its way to the other floor, who's on it from its doorway: sent back to before the door by each new
 *  aim given in its first steps, he never got up it with the button held. */
function placeOn(climb: Climb, x: number, z: number, y: number, off: number = ON_STAIR.off, crossing = false): OnStair | null {
  const byAnEnd = y < climb[0][2] + OFF_STAIR || y > climb[climb.length - 1][2] - OFF_STAIR;
  if (byAnEnd && !crossing) return null;
  let found: OnStair | null = null;
  for (let next = 1; next < climb.length; next++) {
    const [fromX, fromZ, low] = climb[next - 1], [toX, toZ, high] = climb[next];
    if (y < Math.min(low, high) - ON_STAIR.over || y > Math.max(low, high) + ON_STAIR.over) continue;
    const [dx, dz] = [toX - fromX, toZ - fromZ];
    const long = dx * dx + dz * dz;
    const share = long > 1e-6 ? Math.min(1, Math.max(0, ((x - fromX) * dx + (z - fromZ) * dz) / long)) : 0;
    const away = Math.hypot(x - fromX - dx * share, z - fromZ - dz * share);
    // (rounding the corner at a flight's head he's on it all the same: taken for off it, he was sent back to its end by
    // each new aim and turned there for good, the button held)
    const turning = (next > 1 && Math.hypot(x - fromX, z - fromZ) < ON_STAIR.off)
      || (next < climb.length - 1 && Math.hypot(x - toX, z - toZ) < ON_STAIR.off);
    const inward = next === 1 ? share : next === climb.length - 1 ? 1 - share : 1;
    const inDoor = byAnEnd && !turning && inward < ON_STAIR.through;
    if (away >= off || (inDoor && away > ON_STAIR.door)) continue;
    off = away;
    found = { climb, next, off };
  }
  return found;
}

/** The nearest of `climbs` a body at (x, z), on the floor he stands on, is on (`crossing`: on his way to the other); or none. */
function stairUnder(climbs: readonly Climb[], x: number, z: number, crossing: boolean): OnStair | null {
  const y = groundHeight(x, z);
  return climbs.reduce<OnStair | null>((found, climb) => placeOn(climb, x, z, y, found?.off, crossing) ?? found, null);
}

/** The way from a spot on a stair: along what's left of it to the end that's on the spot's floor, and on from there; to
 *  another spot on it, along it alone. Found from its foot or its head as a way from the floor is, each new aim on a
 *  spiral sent him back to where it began, and with the button held he went round in it for good. */
function wayOffStair({ climb, next }: OnStair, tx: number, tz: number, radius: number, toFloor: number, toUp: boolean): Way {
  const to = placeOn(climb, tx, tz, toFloor);
  const flat = (points: Climb): [number, number][] => points.map(([x, z]) => [x, z]);
  if (to) {
    const between = to.next >= next ? climb.slice(next, to.next) : [...climb.slice(to.next, next)].reverse();
    return { points: [...flat(between), [tx, tz]], found: true };
  }
  const left = toUp ? climb.slice(next) : [...climb.slice(0, next)].reverse();
  const [endX, endZ] = left[left.length - 1];
  const after = wayOver(endX, endZ, tx, tz, radius, toUp);
  return { points: [...flat(left), ...after.points], found: after.found };
}

/** how far apart the spots tried round one nobody can stand on are, how far out they're looked for, and how far out before the
 *  closer grid is asked (m): further, the treasury's was in the next room */
const ROUND = { apart: 0.5, most: 5, near: 1.5 };
/** The spot nearest (tx, tz) that a body of `radius` at (x, z) can stand on and has a way to, on the floor `toFloor` high;
 *  null where there's none. A room picked on its map is walked to by its middle, where a table may stand: past
 *  `nearestOpen`'s metre he found no way and walked straight at the council's into a wall. The closer grid is asked only
 *  where the other has a way to none near it: its first search tests every cell of the floor, 92 ms at a pick of the
 *  gaoler's room on the lent 3060, 18 once tested (`lab ui --states castleMapFloors`). */
export function standNear(x: number, z: number, tx: number, tz: number, radius: number, toFloor = 0): [number, number] | null {
  const closer = CLOSER.on;
  failed = [];
  try {
    CLOSER.on = false;
    toStairs = new Map();
    const near = standWithin(ROUND.near, x, z, tx, tz, radius, toFloor);
    CLOSER.on = closer;
    toStairs = new Map();
    return near ?? standWithin(ROUND.most, x, z, tx, tz, radius, toFloor);
  } finally {
    CLOSER.on = closer;
    failed = toStairs = null;
  }
}
/** `standNear`'s, or (tx, tz) itself where there's none. */
export const standBy = (x: number, z: number, tx: number, tz: number, radius: number, toFloor = 0): [number, number] =>
  standNear(x, z, tx, tz, radius, toFloor) ?? [tx, tz];

function standWithin(most: number, x: number, z: number, tx: number, tz: number, radius: number,
  toFloor: number): [number, number] | null {
  const up = aloftAt(toFloor);
  for (let out = 0; out <= most; out += ROUND.apart) {
    const round = Math.max(1, Math.ceil((Math.PI * 2 * out) / ROUND.apart));
    for (let k = 0; k < round; k++) {
      const way = (k / round) * Math.PI * 2, sx = tx + Math.sin(way) * out, sz = tz + Math.cos(way) * out;
      if (stands(sx, sz, radius, up) && wayTo(x, z, sx, sz, radius, toFloor).found) return [sx, sz];
    }
  }
  return null;
}

/** How long a way through `points` from (x, z) is (m). */
function longOf(x: number, z: number, points: readonly [number, number][]): number {
  let length = 0;
  for (const [toX, toZ] of points) {
    length += Math.hypot(toX - x, toZ - z);
    x = toX;
    z = toZ;
  }
  return length;
}

/** The way over floor `up`'s grid alone from (x, z) to (tx, tz) (`walkPath`'s); in a room, one it finds none on is
 *  looked at again closer (`CLOSER`) before he's sent straight at the spot. */
function wayOver(x: number, z: number, tx: number, tz: number, radius: number, up: boolean): Way {
  const way = wayOn(gridFor(radius, up), x, z, tx, tz, radius);
  if (way.found || !G.arena.room || !CLOSER.on) return way;
  return wayOn(gridFor(radius, up, true), x, z, tx, tz, radius);
}

type Costs = (n: number, cell: number, half: number) => Float32Array;
const weighted = new WeakMap<StandGrid, Map<Costs, StandGrid>>();

/** Copy only the walk mask. The player's grid stays fordable and takes the shortest route. */
export function weightedWay(x: number, z: number, tx: number, tz: number, radius: number, costs: Costs): Way {
  const base = gridFor(radius);
  let variants = weighted.get(base);
  if (!variants) weighted.set(base, variants = new Map());
  let grid = variants.get(costs);
  if (!grid) {
    const toll = costs(base.n, base.cell, base.half), open = base.open.slice();
    for (let i = 0; i < open.length; i++) if (!toll[i]) open[i] = 0;
    grid = { ...base, open, toll };
    variants.set(costs, grid);
  }
  return wayOn(grid, x, z, tx, tz, radius);
}

/** Smooth half-cell stair steps without cutting across the inside of a winding path. */
function follows(g: StandGrid, cells: number[], at: number, end: number) {
  const a = cells[at], b = cells[end], x = a % g.n, z = Math.floor(a / g.n);
  const dx = b % g.n - x, dz = Math.floor(b / g.n) - z;
  const limit = Math.hypot(dx, dz) * 0.92;
  for (let i = at + 1; i < end; i++) {
    const c = cells[i];
    if (Math.abs((c % g.n - x) * dz - (Math.floor(c / g.n) - z) * dx) > limit) return false;
  }
  return true;
}

/** The way over grid `g` from (x, z) to (tx, tz), or the spot alone, straight at it. */
function wayOn(g: StandGrid, x: number, z: number, tx: number, tz: number, radius: number): Way {
  const to = nearestOpen(g, cellAt(g, tx), cellAt(g, tz));
  if (to >= 0 && lazyWalls()) {
    // A straight segment through open cells would be the final result of
    // smoothing. Require the same diagonal clearances as the search too.
    const start = cellAt(g, z) * g.n + cellAt(g, x);
    if (cellOpen(g, start) && stepsTo(g, x, z, start, radius) && seesAlong(g, start, to, true)) {
      return { points: [[tx, tz]], found: true };
    }
  }
  const cells = to < 0 ? null : wayFrom(g, x, z, to, radius);
  if (!cells) return { points: [[tx, tz]], found: false };
  // (from where he stands to the first cell, unless he's in it or sees the spot itself)
  const corners: [number, number][] = [];
  const first = cells[0];
  const inFirst = cellAt(g, x) === first % g.n && cellAt(g, z) === Math.floor(first / g.n);
  if (!inFirst && (g.toll || !lineClear(x, z, tx, tz, radius * STEP_BODY, -Infinity, false, g.up))) {
    corners.push([middleOf(g, first % g.n), middleOf(g, Math.floor(first / g.n))]);
  }
  // (straightened: from each corner on to the furthest cell still seen along open cells)
  let at = 0;
  while (at < cells.length - 1) {
    let next = g.toll ? Math.min(at + 24, cells.length - 1) : cells.length - 1;
    while (next > at + 1 && ((g.toll && !follows(g, cells, at, next)) || !seesAlong(g, cells[at], cells[next], !!g.toll))) next--;
    if (next < cells.length - 1) corners.push([middleOf(g, cells[next] % g.n), middleOf(g, Math.floor(cells[next] / g.n))]);
    at = next;
  }
  corners.push([tx, tz]);
  return { points: corners, found: true };
}

/** Whether a body of `radius` at (x, z) has a way to (tx, tz): the grid's open cell nearest it within `last` m, the
 *  walk's straight last step (a spot by a bookcase is nearer it than the grid's margin lets a cell be), and a way over
 *  open cells there, on the floor he stands on. Walked to where none was, he walked straight at it into what stood
 *  between (the library's study sent a hero to a shelf no way reached). */
export function reaches(x: number, z: number, tx: number, tz: number, radius: number, last = 1): boolean {
  const up = standsAloft();
  const on = (g: StandGrid): boolean => {
    const to = nearestOpen(g, cellAt(g, tx), cellAt(g, tz));
    if (to < 0) return false;
    if (Math.hypot(middleOf(g, to % g.n) - tx, middleOf(g, Math.floor(to / g.n)) - tz) > last) return false;
    return !!wayFrom(g, x, z, to, radius);
  };
  // (a room looked at closer where none is found, as his walk is, `wayOver`: by the first grid alone the library's east
  // cases had no way to them, and he walked to them all the same)
  return on(gridFor(radius, up)) || (!!G.arena.room && CLOSER.on && on(gridFor(radius, up, true)));
}

/** How long the way `walkPath` finds from (x, z) to (tx, tz) is (m), the spot on a floor `toFloor` high; Infinity
 *  where there's none. Taken straight at such a spot, one behind the crypt's court wall was the nearest place to use
 *  its portal from, and he walked into the wall and stood there. */
export function walkLength(x: number, z: number, tx: number, tz: number, radius: number, toFloor = 0): number {
  const { points, found } = wayTo(x, z, tx, tz, radius, toFloor);
  if (!found && !WAY_CANARY.straight) return Infinity;
  return longOf(x, z, points);
}
