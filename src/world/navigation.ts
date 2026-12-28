// Enemy navigation: a flow field over the arena floor, so enemies walk around obstacles to reach
// the player instead of pushing into a pillar that stands between them.
// The floor is a grid; each cell knows its clearance (distance to the nearest obstacle or the arena
// edge). For each size of enemy, a Dijkstra from the player's position gives every cell its path
// length to the player, over the cells wide enough for that size. An enemy steers at the furthest
// cell along its descending path that it can see in a straight line, which gives smooth lines
// hugging the obstacles rather than grid steps. With a clear line to the player it walks straight.
// Paths keep a margin off every obstacle, and `steerClear` bends any other movement (flanking,
// strafing, backing off) round what's ahead before touching it, so enemies never bump and slide.
// A big foe (`TRAMPLES_FROM`) walks through the breakable props as if they weren't there, breaking each it walks into
// (`trampleProps`): its paths, its straight lines and its steering read the props that stand firm alone (`through`).
// Every other foe goes round them; where no way round is left (`navTarget` says so), it breaks its way through the
// breakable prop across its line (`propAcross`, enemyAI's `chase`).
import { G } from '../state';
import type { Obstacle } from '../types';
import { state as propState, TRAMPLES_FROM } from './destructible';
import { standsAloft } from './ground';

/** cell size (m), diagonal step (float32, matching `Float32Array` costs), and how often a field follows the player (s) */
const CELL = 0.5, DIAG_W = Math.fround(Math.SQRT2 * CELL), REFRESH = 0.2;
/** a cell with a way to the player costs its path's length, some tens of metres; one with none `Infinity`, so a cost
 *  under this has a way: one compare where `Number.isFinite` was a call, five a cell in `flowGradient` */
const NO_WAY = 1e30;
/** the gap kept between a body and an obstacle when planning (m) */
export const MARGIN = 0.25;
/** bodies share the field of the smallest size class that holds them (fewer fields to keep fresh) */
const SIZES = [0.65, 1.05];

/** the most clearance a cell is known to have (m): a cell is open to a size by its clearance against the size and half
 *  the margin, the largest `SIZES[1] + MARGIN / 2`, so what lies past this is never read. Capped, an obstacle reaches
 *  only the cells within its radius and this, and a prop broken or raised changes those alone (`patchGrid`): every
 *  break made the whole grid again, each cell against every obstacle, a million distances a break, and the foes' AI
 *  took three times main's at wave 36 (`lab perf --wave 36 --throttle 4 --ab --profile=update`: `getGrid`) */
const CLEAR_MOST = 1.25;

/** `clear`: each cell's clearance from the wall and every obstacle; `firm`: from the wall and the obstacles that don't
 *  break alone (a big foe's, which walks through the rest); `wallClear` from the wall alone; each at most `CLEAR_MOST`.
 *  `standing`: the obstacles laid into it, each as it was laid. */
interface Grid {
  obstacles: Obstacle[]; rev: number; n: number; half: number; clear: Float32Array; firm: Float32Array;
  wallClear: Float32Array; standing: Map<Obstacle, Laid>; steps: Int32Array;
}

/** An obstacle's circle as it was laid into the grid, and whether it breaks (a run's roll moves a stump's in place). */
interface Laid { x: number; z: number; r: number; breaks: boolean }

const laidOf = (o: Obstacle): Laid => ({ x: o.x, z: o.z, r: o.r, breaks: !!o.prop });
const sameLaid = (laid: Laid, o: Obstacle): boolean =>
  laid.x === o.x && laid.z === o.z && laid.r === o.r && laid.breaks === !!o.prop;
/** `x`, `z`: where the player stood as it was last found; `edge`: the closed cells by the open ones, the nearest to
 *  them first, and `ring` how many cells off an open one each cell is (0 an open one, 255 further than `EDGE_RINGS`). */
interface Field {
  r: number; open: Uint8Array; edge: Int32Array; ring: Uint8Array; cost: Float32Array; dirX: Float32Array; dirZ: Float32Array; t: number; cell: number;
  x: number; z: number;
}

/** how far into the cells too narrow for a body its field leads it out of (cells: 2 m), pushed there by a crowd or
 *  risen there: against the wall or a pillar such a cell had no way, and the foes the Rust swarm steers stood in it
 *  for good, 22 to 26 of 656 (from the owner: "some foes were stuck behind obstacles and not moving with the crowd") */
const EDGE_RINGS = 4;

let grid: Grid | null = null;
const fields = new Map<number, Field>();
let rebuiltAt = -1;

/** The fields let go, as a run starts: each is found again as its foes first ask, as on a run's first frames
 *  (stamped by the game's clock, a field kept from the last run read as fresh where the lab's set-up moves the clock
 *  back, and its foes walked otherwise than on a page booted for it). */
export function forgetFields(): void {
  fields.clear();
  rebuiltAt = -1;
}

/** A field as the Rust swarm's step takes it: its directions, whose player it leads to, whether it goes through the
 *  props, and the largest body it's for. */
export interface SwarmFlow {
  n: number;
  cell: number;
  half: number;
  t: number;
  targetCell: number;
  slot: number;
  trample: boolean;
  r: number;
  dirX: Float32Array;
  dirZ: Float32Array;
}

/** Whether `flow` leads anywhere from (x, z): a foe shut in by props has none, and breaks its way through one by its
 *  own AI (`chase` in enemyAI.ts). */
export function flowLeads(flow: SwarmFlow, x: number, z: number): boolean {
  const i = Math.floor((x + flow.half) / flow.cell), j = Math.floor((z + flow.half) / flow.cell);
  if (i < 0 || j < 0 || i >= flow.n || j >= flow.n) return false;
  const cell = j * flow.n + i;
  return flow.dirX[cell] !== 0 || flow.dirZ[cell] !== 0 || NAV_CANARY.noWayOut;
}

/** Exposes an active, up-to-date flow-field gradient buffer tagged with its player slot, trample policy, and max radius.
 *  When `ensureR` > 0 and no field is active yet for `G.player`, lazily builds one so SwarmCore stays on its fast path
 *  even when straight-line LOS succeeds or breakable props were recently trampled. */
export function flowFieldForWasm(ensureR = 0): SwarmFlow | null {
  if (!G.arena?.wall || G.arena.room) return null;
  if (grid && grid.obstacles === G.arena.obstacles && grid.rev !== propState.rev) getGrid();
  if (grid && fields.size > 0 && grid.obstacles === G.arena.obstacles && grid.rev === propState.rev) {
    for (const [key, f] of fields.entries()) {
      if (f.cell < 0) continue;
      const trample = key >= 100000;
      const slot = Math.floor((key % 100000) / 1000);
      const p = G.players.find((q) => q.slot === slot && q.active);
      if (!p || f.cell !== cellOf(grid, p.pos.x, p.pos.z)) continue;
      return {
        n: grid.n, cell: CELL, half: grid.half, t: f.t, targetCell: f.cell,
        slot, trample, r: f.r, dirX: f.dirX, dirZ: f.dirZ,
      };
    }
  }
  if (ensureR > 0 && G.player?.active) {
    const g = getGrid();
    const p = G.player;
    const f = getField(g, ensureR, p.pos.x, p.pos.z, p.slot);
    if (f.cell >= 0) {
      return {
        n: g.n, cell: CELL, half: g.half, t: f.t, targetCell: f.cell,
        slot: p.slot, trample: ensureR >= TRAMPLES_FROM, r: f.r, dirX: f.dirX, dirZ: f.dirZ,
      };
    }
  }
  return null;
}

/** The clearance grid of the current biome: made for a biome's obstacles, and patched where a prop breaks, comes
 *  back or is raised (`patchGrid`). */
function getGrid(): Grid {
  const obstacles = G.arena.obstacles;
  if (grid?.obstacles === obstacles && grid.rev === propState.rev) return grid;
  if (grid?.obstacles === obstacles) {
    const firmChanged = patchGrid(grid);
    grid.rev = propState.rev;
    if (firmChanged) {
      fields.clear();
    } else {
      // Breakable prop changes never alter `g.firm`, so trampler flow fields (`key >= 100000`) stay valid.
      for (const key of fields.keys()) if (key < 100000) fields.delete(key);
    }
    return grid;
  }
  // the outermost cells lie beyond the wall, so they're never open: no bounds checks needed
  const wall = G.arena.wall, n = Math.ceil((2 * wall.most) / CELL) + 2, half = (n * CELL) / 2;
  const wallClear = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = (i + 0.5) * CELL - half, z = (j + 0.5) * CELL - half;
    wallClear[j * n + i] = Math.min(CLEAR_MOST, wall.reachAt(x, z) - Math.hypot(x, z));
  }
  // the 8 neighbours (used by `flowGradient`'s symmetric fallback)
  const steps = new Int32Array([1, -1, n, -n, n + 1, n - 1, -n + 1, -n - 1]);
  fields.clear();
  const made: Grid = {
    obstacles, rev: propState.rev, n, half, clear: wallClear.slice(), firm: wallClear.slice(), wallClear,
    standing: new Map(obstacles.map((o) => [o, laidOf(o)])), steps,
  };
  for (const laid of made.standing.values()) layWithin(made, laid, 0, n - 1, 0, n - 1);
  return (grid = made);
}

/** The cells `o` reaches (its radius and `CLEAR_MOST` round it): the first and last column, the first and last row.
 *  `layWithin` holds the same bounds itself: change the two together (`lab navgrid` holds them to each other). */
function cellsOf(g: Grid, o: Laid): [number, number, number, number] {
  const reach = o.r + CLEAR_MOST;
  const first = (at: number) => Math.max(0, Math.floor((at - reach + g.half) / CELL));
  const last = (at: number) => Math.min(g.n - 1, Math.floor((at + reach + g.half) / CELL));
  return [first(o.x), last(o.x), first(o.z), last(o.z)];
}

/** `o` laid into the cells it reaches from column `i0` to `i1` and row `j0` to `j1`: each given its clearance from
 *  it where that's less. Its reach is `cellsOf`'s, worked out here so that an obstacle out of the cells asked for is
 *  passed over with no array made for it (`clearUnder` asks every obstacle standing): change the two together. */
function layWithin(g: Grid, o: Laid, i0: number, i1: number, j0: number, j1: number): void {
  const { n, half, clear, firm } = g;
  const reach = o.r + CLEAR_MOST;
  const x0 = Math.max(i0, Math.max(0, Math.floor((o.x - reach + half) / CELL)));
  const x1 = Math.min(i1, Math.min(n - 1, Math.floor((o.x + reach + half) / CELL)));
  if (x0 > x1) return;
  const z0 = Math.max(j0, Math.max(0, Math.floor((o.z - reach + half) / CELL)));
  const z1 = Math.min(j1, Math.min(n - 1, Math.floor((o.z + reach + half) / CELL)));
  if (z0 > z1) return;
  const ox = o.x, oz = o.z, or = o.r, firmWall = !o.breaks;
  for (let j = z0; j <= z1; j++) {
    const dz = (j + 0.5) * CELL - half - oz, dz2 = dz * dz, row = j * n;
    for (let i = x0; i <= x1; i++) {
      const c = row + i;
      const dx = (i + 0.5) * CELL - half - ox;
      const d = Math.sqrt(dx * dx + dz2) - or;
      if (d < clear[c]) clear[c] = d;
      if (firmWall && d < firm[c]) firm[c] = d;
    }
  }
}

/** The cells `o` reached made again from the wall and every obstacle standing that reaches them. */
function clearUnder(g: Grid, o: Laid): void {
  const [i0, i1, j0, j1] = cellsOf(g, o);
  const { n, clear, firm, wallClear } = g;
  for (let j = j0; j <= j1; j++) {
    for (let i = i0; i <= i1; i++) {
      const c = j * n + i;
      clear[c] = wallClear[c];
      firm[c] = wallClear[c];
    }
  }
  for (const other of g.standing.values()) layWithin(g, other, i0, i1, j0, j1);
}

/** what a check may break, to prove it's caught: a gone obstacle's cells left as they were (`lab navgrid --canary`),
 *  the cells too narrow for a body left with no way out and taken to lead somewhere (`lab crossing --canary`) */
export const NAV_CANARY = { leaveGone: false, noWayOut: false };

/**
 * The grid as patched against one made whole for the obstacles standing now (the lab's, `lab navgrid`): how many
 * cells there are, and how many differ in either clearance. Patched and made whole take the same minimum of the same
 * distances, so they agree to the bit.
 */
export function gridAgainstWhole(): { cells: number; differ: number } {
  const patched = getGrid();
  grid = null;
  const whole = getGrid();
  grid = patched;
  fields.clear();
  let differ = 0;
  for (let c = 0; c < whole.clear.length; c++) {
    if (whole.clear[c] !== patched.clear[c] || whole.firm[c] !== patched.firm[c]) differ++;
  }
  return { cells: whole.clear.length, differ };
}

/** The grid brought to the obstacles standing now: what's gone taken out where it reached, what's come laid in.
 *  Returns true if any non-breakable (`firm`) obstacle changed. */
function patchGrid(g: Grid): boolean {
  const now = new Set(g.obstacles);
  const gone: Laid[] = [];
  let firmChanged = false;
  for (const [o, laid] of g.standing) {
    if (now.has(o) && sameLaid(laid, o)) continue;
    gone.push(laid);
    if (!laid.breaks) firmChanged = true;
    g.standing.delete(o);
  }
  const come: Laid[] = [];
  for (const o of now) {
    if (g.standing.has(o)) continue;
    const laid = laidOf(o);
    g.standing.set(o, laid);
    come.push(laid);
    if (!laid.breaks) firmChanged = true;
  }
  if (!NAV_CANARY.leaveGone) for (const laid of gone) clearUnder(g, laid);
  for (const laid of come) layWithin(g, laid, 0, g.n - 1, 0, g.n - 1);
  return firmChanged;
}

const cellOf = (g: Grid, x: number, z: number): number => {
  const i = Math.min(g.n - 1, Math.max(0, Math.floor((x + g.half) / CELL)));
  const j = Math.min(g.n - 1, Math.max(0, Math.floor((z + g.half) / CELL)));
  return j * g.n + i;
};
const cx = (g: Grid, c: number): number => ((c % g.n) + 0.5) * CELL - g.half;
const cz = (g: Grid, c: number): number => (Math.floor(c / g.n) + 0.5) * CELL - g.half;

/** Is the straight line from a to b clear of obstacles for a body of this radius? `above`: the line
 *  runs at that height (a shot), so obstacles whose top is lower don't block it; `through`: a big foe's way, which the
 *  breakable props don't block. */
export function lineClear(ax: number, az: number, bx: number, bz: number, radius: number, above = -Infinity,
  through = false, up?: boolean): boolean {
  const dx = bx - ax, dz = bz - az, len2 = dx * dx + dz * dz;
  // (the line's box first: most circles lie off it, and each foe asks every frame)
  const minX = Math.min(ax, bx) - radius, maxX = Math.max(ax, bx) + radius;
  const minZ = Math.min(az, bz) - radius, maxZ = Math.max(az, bz) + radius;
  for (const o of G.arena.obstacles) {
    if (o.x + o.r < minX || o.x - o.r > maxX || o.z + o.r < minZ || o.z - o.r > maxZ) continue;
    if (o.h <= above || (through && o.prop)) continue;
    // (`up`: on that floor of two alone; every floor's where it isn't said)
    if (up !== undefined && o.aloft !== undefined && o.aloft !== up) continue;
    const k = len2 > 1e-9 ? Math.min(1, Math.max(0, ((o.x - ax) * dx + (o.z - az) * dz) / len2)) : 0;
    const px = ax + dx * k - o.x, pz = az + dz * k - o.z, r = o.r + radius;
    if (px * px + pz * pz < r * r) return false;
  }
  return true;
}

// a binary min-heap of (cell, cost) pairs reused between fields: keeping the pushed cost beside each cell preserves
// the heap invariant when a cell is relaxed again and lets stale pops skip in O(1) without re-expanding all 8 neighbours
let heap = new Int32Array(4096), heapCost = new Float32Array(4096), hsize = 0, popCost = 0;
function push(c: number, v: number): void {
  if (hsize === heap.length) {
    const nh = new Int32Array(hsize * 2), nc = new Float32Array(hsize * 2);
    nh.set(heap); nc.set(heapCost);
    heap = nh; heapCost = nc;
  }
  let i = hsize++;
  while (i > 0) {
    const p = (i - 1) >> 1;
    if (heapCost[p] <= v) break;
    heap[i] = heap[p]; heapCost[i] = heapCost[p]; i = p;
  }
  heap[i] = c; heapCost[i] = v;
}
function pop(): number {
  const top = heap[0];
  popCost = heapCost[0];
  const last = heap[--hsize], v = heapCost[hsize];
  let i = 0;
  for (;;) {
    let m = (i << 1) + 1;
    if (m >= hsize) break;
    if (m + 1 < hsize && heapCost[m + 1] < heapCost[m]) m++;
    if (heapCost[m] >= v) break;
    heap[i] = heap[m]; heapCost[i] = heapCost[m]; i = m;
  }
  heap[i] = last; heapCost[i] = v;
  return top;
}

/** Path lengths to (tx, tz) for bodies up to radius `r`, over the cells wide enough for them.
 *  Each co-op player (`slot`) has fields of their own, as enemies go for either. */
function getField(g: Grid, r: number, tx: number, tz: number, slot: number): Field {
  const size = SIZES.find((s) => r <= s) ?? r, through = r >= TRAMPLES_FROM;
  const key = Math.round(size * 100) + slot * 1000 + (through ? 100000 : 0), target = cellOf(g, tx, tz);
  let f = fields.get(key);
  // at most one field is rebuilt per frame (a couple of ms each): the others wait their turn
  if (f && (f.cell === target || G.time - f.t < REFRESH || rebuiltAt === G.time)) return f;
  rebuiltAt = G.time;
  if (!f) fields.set(key, f = emptyField(g, size, through));
  findField(g, f, tx, tz, through);
  return f;
}

/** A field over the cells wide enough for `size`, its paths not yet found. */
function emptyField(g: Grid, size: number, through: boolean): Field {
  const open = new Uint8Array(g.n * g.n);
  const clear = through ? g.firm : g.clear;
  for (let c = 0; c < open.length; c++) open[c] = clear[c] >= size + MARGIN * 0.5 ? 1 : 0;
  return {
    r: size, open, ...edgeOf(g, open), cost: new Float32Array(g.n * g.n),
    dirX: new Float32Array(g.n * g.n), dirZ: new Float32Array(g.n * g.n), t: 0, cell: -1, x: 0, z: 0,
  };
}

/** The closed cells within `EDGE_RINGS` of an open one, the nearest first, and each cell's ring. */
function edgeOf(g: Grid, open: Uint8Array): { edge: Int32Array; ring: Uint8Array } {
  const { n, steps } = g;
  const ring = new Uint8Array(n * n).fill(255);
  const edge: number[] = [];
  let from: number[] = [];
  for (let c = 0; c < open.length; c++) if (open[c]) { ring[c] = 0; from.push(c); }
  for (let away = 1; away <= EDGE_RINGS; away++) {
    const next: number[] = [];
    for (const c of from) {
      for (const step of steps) {
        const to = c + step, i = to % n;
        // (the outermost cells are left out, so no step from an edge cell leaves the grid)
        if (i < 1 || i >= n - 1 || to < n || to >= n * (n - 1) || ring[to] <= away) continue;
        ring[to] = away;
        next.push(to);
      }
    }
    for (const c of next) edge.push(c);
    from = next;
  }
  return { edge: Int32Array.from(edge), ring };
}

/** The way out of each closed cell by the open ones: to the neighbour nearer them with the shortest path. */
function wayOut(g: Grid, f: Field): void {
  const { n, steps } = g;
  const { cost, dirX, dirZ, edge, ring } = f;
  for (let at = 0; at < edge.length; at++) {
    const c = edge[at], away = ring[c];
    let best = -1, least = NO_WAY;
    for (let d = 0; d < 8; d++) {
      const to = c + steps[d];
      const length = cost[to] + (d < 4 ? CELL : DIAG_W);
      if (ring[to] < away && length < least) { least = length; best = to; }
    }
    if (best < 0) continue;
    cost[c] = least;
    const dx = (best % n) - (c % n), dz = Math.floor(best / n) - Math.floor(c / n);
    const inv = 1 / Math.sqrt(dx * dx + dz * dz);
    dirX[c] = dx * inv;
    dirZ[c] = dz * inv;
  }
}

/** Every open cell's path to (tx, tz) found, and the way down it; the closed cells' by them, the way out. */
function findField(g: Grid, f: Field, tx: number, tz: number, through: boolean): void {
  const { open, cost, r: size } = f, { n } = g, target = cellOf(g, tx, tz);
  cost.fill(Infinity);
  // seeded from the cells around the player that this body fits in (the player may stand closer
  // to a pillar than a big enemy can), each at its straight distance
  const reach = Math.ceil((size + 1.5) / CELL), ti = target % n, tj = Math.floor(target / n);
  hsize = 0;
  for (let j = Math.max(0, tj - reach); j <= Math.min(n - 1, tj + reach); j++) {
    for (let i = Math.max(0, ti - reach); i <= Math.min(n - 1, ti + reach); i++) {
      const c = j * n + i;
      if (!open[c]) continue;
      const d = Math.hypot(cx(g, c) - tx, cz(g, c) - tz);
      if (d > size + 1.5 || !lineClear(cx(g, c), cz(g, c), tx, tz, 0.3, -Infinity, through)) continue;
      cost[c] = d;
      push(c, d);
    }
  }
  while (hsize > 0) {
    const c = pop(), base = popCost;
    if (base > cost[c]) continue;
    const vCard = base + CELL;
    const cE = c + 1, cW = c - 1, cS = c + n, cN = c - n;
    const oE = open[cE], oW = open[cW], oS = open[cS], oN = open[cN];
    if (oE && vCard < cost[cE]) { cost[cE] = vCard; push(cE, vCard); }
    if (oW && vCard < cost[cW]) { cost[cW] = vCard; push(cW, vCard); }
    if (oS && vCard < cost[cS]) { cost[cS] = vCard; push(cS, vCard); }
    if (oN && vCard < cost[cN]) { cost[cN] = vCard; push(cN, vCard); }
    // diagonals can't cut a blocked corner
    const vDiag = base + DIAG_W;
    if (oS) {
      if (oE) { const nc = cS + 1; if (open[nc] && vDiag < cost[nc]) { cost[nc] = vDiag; push(nc, vDiag); } }
      if (oW) { const nc = cS - 1; if (open[nc] && vDiag < cost[nc]) { cost[nc] = vDiag; push(nc, vDiag); } }
    }
    if (oN) {
      if (oE) { const nc = cN + 1; if (open[nc] && vDiag < cost[nc]) { cost[nc] = vDiag; push(nc, vDiag); } }
      if (oW) { const nc = cN - 1; if (open[nc] && vDiag < cost[nc]) { cost[nc] = vDiag; push(nc, vDiag); } }
    }
  }
  flowGradient(g, f);
  if (!NAV_CANARY.noWayOut) wayOut(g, f);
  f.t = G.time; f.cell = target; f.x = tx; f.z = tz;
}

/** What each field is found from: its key, its size, where the player stood and when. */
export type FieldSeed = [key: number, r: number, x: number, z: number, t: number];

/** The fields as a save keeps them: an arena's worth of cells each, all found again from a few numbers. */
export function fieldSeeds(): FieldSeed[] {
  // (a prop broken since the grid was last read drops the fields it was in, here as at the next read)
  if (grid) getGrid();
  return [...fields].map(([key, f]) => [key, f.r, f.x, f.z, f.t]);
}

/** The fields of a save found again, once its obstacles stand as they did. */
export function* growFields(seeds: FieldSeed[]): Generator<void> {
  grid = null;
  const g = getGrid();
  for (const [key, r, x, z, t] of seeds) {
    const through = key >= 100000, f = emptyField(g, r, through);
    findField(g, f, x, z, through);
    f.t = t;
    fields.set(key, f);
    yield;
  }
}

/** Precomputes smooth downhill steering gradients for O(1) flow-field lookups (JS + Bulwark WASM). */
function flowGradient(g: Grid, f: Field): void {
  const { n, steps } = g;
  const { cost, dirX, dirZ } = f;
  for (let j = 1; j < n - 1; j++) {
    const row = j * n;
    for (let i = 1; i < n - 1; i++) {
      const c = row + i;
      const c0 = cost[c];
      if (!(c0 < NO_WAY)) { dirX[c] = 0; dirZ[c] = 0; continue; }
      const rawL = cost[c - 1], rawR = cost[c + 1], rawU = cost[c - n], rawD = cost[c + n];
      const vx = (rawL < NO_WAY ? rawL : c0) - (rawR < NO_WAY ? rawR : c0);
      const vz = (rawU < NO_WAY ? rawU : c0) - (rawD < NO_WAY ? rawD : c0);
      const len2 = vx * vx + vz * vz;
      if (len2 > 1e-10) {
        const inv = 1 / Math.sqrt(len2);
        dirX[c] = vx * inv;
        dirZ[c] = vz * inv;
      } else {
        // Fall back to steepest single open neighbor if symmetric.
        let best = -1, bestCost = c0;
        for (let d = 0; d < 8; d++) {
          const nc = c + steps[d];
          if (cost[nc] < bestCost) { bestCost = cost[nc]; best = nc; }
        }
        if (best >= 0) {
          const dx = cx(g, best) - cx(g, c), dz = cz(g, best) - cz(g, c);
          const bl = Math.sqrt(dx * dx + dz * dz) || 1;
          dirX[c] = dx / bl; dirZ[c] = dz / bl;
        } else {
          dirX[c] = 0; dirZ[c] = 0;
        }
      }
    }
  }
}

/**
 * Where a body of radius `r` at (x, z) should head to reach (tx, tz): the target itself when the way
 * is clear, else a waypoint around what's in the way. Writes the waypoint into `out`; false where no way round is
 * left (it walks straight then).
 */
export function navTarget(x: number, z: number, r: number, tx: number, tz: number, slot: number, out: { x: number; z: number }): boolean {
  out.x = tx; out.z = tz;
  const through = r >= TRAMPLES_FROM;
  // (what stands on the other floor of two is in nobody's way)
  if (lineClear(x, z, tx, tz, r + MARGIN, -Infinity, through, standsAloft())) return true;
  const g = getGrid(), f = getField(g, r, tx, tz, slot), cost = f.cost;

  let c = cellOf(g, x, z);
  // pushed into a cell too narrow for it (against a pillar or the edge): start from the best neighbour
  if (!Number.isFinite(cost[c])) {
    let best = -1, bestCost = Infinity;
    const i = c % g.n, j = Math.floor(c / g.n);
    for (let nj = Math.max(0, j - 2); nj <= Math.min(g.n - 1, j + 2); nj++) {
      for (let ni = Math.max(0, i - 2); ni <= Math.min(g.n - 1, i + 2); ni++) {
        const nc = nj * g.n + ni;
        if (cost[nc] < bestCost) { bestCost = cost[nc]; best = nc; }
      }
    }
    if (best < 0) return false;   // no way round: walking straight, and the caller may break its way through
    c = best;
  }
  // Smooth O(1) precomputed flow-field gradient steering (shared with Bulwark WASM).
  const vx = f.dirX[c], vz = f.dirZ[c];
  if (vx * vx + vz * vz > 1e-4) {
    out.x = x + vx * 2.5;
    out.z = z + vz * 2.5;
    return true;
  }
  out.x = cx(g, c); out.z = cz(g, c);
  return true;
}

/** The first breakable prop's circle across the floor's line from (ax, az) to (bx, bz) for a body of `radius`, the
 *  nearest along it; null if none (what a foe with no way round breaks its way through). */
export function propAcross(ax: number, az: number, bx: number, bz: number, radius: number): Obstacle | null {
  const dx = bx - ax, dz = bz - az, len2 = dx * dx + dz * dz;
  let best: Obstacle | null = null, bestK = Infinity;
  for (const o of G.arena.obstacles) {
    if (!o.prop || o.prop.broken) continue;
    const k = len2 > 1e-9 ? Math.min(1, Math.max(0, ((o.x - ax) * dx + (o.z - az) * dz) / len2)) : 0;
    const px = ax + dx * k - o.x, pz = az + dz * k - o.z, r = o.r + radius;
    if (px * px + pz * pz < r * r && k < bestK) { best = o; bestK = k; }
  }
  return best;
}

/**
 * Bends a heading (ux, uz: unit) round the obstacles within `reach` ahead, onto the tangent of the
 * nearest one in the way (plus the margin), on the side the heading already leans to. It starts
 * turning as soon as an obstacle is within reach, so the curve is smooth and never touches. Near
 * the arena edge the outward part of the heading fades out. Writes the unit heading into `out`. An obstacle `skip`
 * says to (given it and how far ahead its centre is) is passed over: a hero walking to a seat goes round the seat on
 * his own way, and leaves what lies past where he's going.
 */
export function steerClear(x: number, z: number, r: number, ux: number, uz: number, reach: number, out: { x: number; z: number },
  skip?: (o: Obstacle, ahead: number) => boolean): void {
  let last: Obstacle | null = null;
  const through = r >= TRAMPLES_FROM, up = standsAloft();
  for (let pass = 0; pass < 3; pass++) {
    let hit: Obstacle | null = null, hitT = Infinity, hitR = 0;
    const obs = G.arena.obstacles;
    for (let i = 0; i < obs.length; i++) {
      const o = obs[i];
      if (o === last || (through && o.prop)) continue;   // already on its tangent; a big foe's to break
      if (o.aloft !== undefined && o.aloft !== up) continue;   // on the floor over him, or under
      const R = o.r + r + MARGIN;
      const lim = reach + R;
      const ox = o.x - x;
      if (ox > lim || ox < -lim) continue;
      const oz = o.z - z;
      if (oz > lim || oz < -lim) continue;
      const t = ox * ux + oz * uz;
      if (t <= 0 || t - R > reach || t >= hitT) continue;
      const side = ox * uz - oz * ux;
      if (Math.abs(side) >= R || skip?.(o, t)) continue;
      hit = o; hitT = t; hitR = R;
    }
    if (!hit) break;
    last = hit;
    const ox = hit.x - x, oz = hit.z - z, d = Math.hypot(ox, oz);
    // which way round: the side of the centre the heading already passes on
    const s = ox * uz - oz * ux >= 0 ? 1 : -1;
    // the tangent's angle off the line to the centre; inside the margin, straight round it
    const a = s * (d > hitR ? Math.asin(hitR / d) : Math.PI / 2);
    const c = Math.cos(a), sn = Math.sin(a), bx = ox / d, bz = oz / d;
    ux = bx * c - bz * sn; uz = bx * sn + bz * c;
  }
  // the wall: no pushing on into it. (Past what bounds the floor that way he's in another room of a place of several, the
  // castle's keep: its hall's wall behind him held him back from every seat that faced it, "he approaches but does not sit".)
  const rr = Math.hypot(x, z), edge = G.arena.wall.reachAt(x, z) - r;
  if (rr > edge - 2 && rr < edge + r && rr > 1e-3) {
    const nx = x / rr, nz = z / rr, outward = ux * nx + uz * nz;
    if (outward > 0) {
      const k = Math.min(1, (rr - (edge - 2)) / 2) * outward;
      ux -= nx * k; uz -= nz * k;
      const l = Math.hypot(ux, uz);
      if (l > 1e-4) { ux /= l; uz /= l; }
    }
  }
  out.x = ux; out.z = uz;
}
