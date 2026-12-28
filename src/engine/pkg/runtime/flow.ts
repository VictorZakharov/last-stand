// Square clearance grid with a closed border. Share its topology across any number of
// destinations and body sizes. Each output owns its directions and costs across solves.
export interface FlowGrid {
  n: number; half: number; step: number; diagonal: number; steps: Int32Array;
}

export interface FlowField {
  open: Uint8Array; edge: Int32Array; ring: Uint8Array;
  cost: Float32Array; dirX: Float32Array; dirZ: Float32Array;
}

export function flowGrid(n: number, step: number): FlowGrid {
  if (!(step > 0) || !Number.isInteger(n) || n < 3) throw new RangeError('invalid flow grid');
  const steps = new Int32Array([1, -1, n, -n, n + 1, n - 1, -n + 1, -n - 1]);
  return { n, step, half: n * step / 2, diagonal: Math.fround(Math.SQRT2 * step), steps };
}

export function flowField(g: FlowGrid, clearance: Float32Array, required: number, rings: number): FlowField {
  const { n } = g;
  if (clearance.length !== n * n || rings < 0 || rings >= 255) throw new RangeError('invalid flow field');
  const open = new Uint8Array(n * n);
  for (let y = 1; y < n - 1; y++) {
    for (let c = y * n + 1; c < (y + 1) * n - 1; c++) open[c] = clearance[c] >= required ? 1 : 0;
  }
  return {
    open, ...edgeOf(g, open, rings), cost: new Float32Array(n * n),
    dirX: new Float32Array(n * n), dirZ: new Float32Array(n * n),
  };
}

const NO_WAY = 1e30;
const cx = (g: FlowGrid, c: number): number => ((c % g.n) + 0.5) * g.step - g.half;
const cz = (g: FlowGrid, c: number): number => (Math.floor(c / g.n) + 0.5) * g.step - g.half;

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

/** The closed cells within `rings` of an open one, the nearest first, and each cell's ring. */
function edgeOf(g: FlowGrid, open: Uint8Array, rings: number): { edge: Int32Array; ring: Uint8Array } {
  const { n, steps } = g;
  const ring = new Uint8Array(n * n).fill(255);
  const edge: number[] = [];
  let from: number[] = [];
  for (let c = 0; c < open.length; c++) if (open[c]) { ring[c] = 0; from.push(c); }
  for (let away = 1; away <= rings; away++) {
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
function wayOut(g: FlowGrid, f: FlowField): void {
  const { n, steps } = g;
  const { cost, dirX, dirZ, edge, ring } = f;
  for (let at = 0; at < edge.length; at++) {
    const c = edge[at], away = ring[c];
    let best = -1, least = NO_WAY;
    for (let d = 0; d < 8; d++) {
      const to = c + steps[d];
      const length = cost[to] + (d < 4 ? g.step : g.diagonal);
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

/** Seed from visible cells around the target, then propagate shortest paths without cutting corners. */
export function solveFlow(g: FlowGrid, f: FlowField, target: number, tx: number, tz: number,
  reachDistance: number, visible: (x: number, z: number) => boolean, escape = true): void {
  const { open, cost } = f, { n } = g;
  cost.fill(Infinity);
  const reach = Math.ceil((reachDistance) / g.step), ti = target % n, tj = Math.floor(target / n);
  hsize = 0;
  for (let j = Math.max(0, tj - reach); j <= Math.min(n - 1, tj + reach); j++) {
    for (let i = Math.max(0, ti - reach); i <= Math.min(n - 1, ti + reach); i++) {
      const c = j * n + i;
      if (!open[c]) continue;
      const d = Math.hypot(cx(g, c) - tx, cz(g, c) - tz);
      if (d > reachDistance || !visible(cx(g, c), cz(g, c))) continue;
      cost[c] = d;
      push(c, d);
    }
  }
  while (hsize > 0) {
    const c = pop(), base = popCost;
    if (base > cost[c]) continue;
    const vCard = Math.fround(base + g.step);
    const cE = c + 1, cW = c - 1, cS = c + n, cN = c - n;
    const oE = open[cE], oW = open[cW], oS = open[cS], oN = open[cN];
    if (oE && vCard < cost[cE]) { cost[cE] = vCard; push(cE, vCard); }
    if (oW && vCard < cost[cW]) { cost[cW] = vCard; push(cW, vCard); }
    if (oS && vCard < cost[cS]) { cost[cS] = vCard; push(cS, vCard); }
    if (oN && vCard < cost[cN]) { cost[cN] = vCard; push(cN, vCard); }
    // diagonals can't cut a blocked corner
    const vDiag = Math.fround(base + g.diagonal);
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
  if (escape) wayOut(g, f);
}

/** Precomputes smooth downhill steering gradients for O(1) flow-field lookups. */
function flowGradient(g: FlowGrid, f: FlowField): void {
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
