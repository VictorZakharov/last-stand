// The editor, save reader and visitor all judge the same floor plan, in metres.
import { FINISHES, TABLETOPS, CATALOGUE, isDesign, type Finish } from '../data/joinery';
import { HERO_RADIUS } from '../data/balance';
import { furnishing, furnitureIds, STEP_TURN, type FurnitureId, type Layout, type Placement } from '../data/furniture';
import { HOUSE_OBJECTS, insideOf, sceneBounds } from '../data/houses';
import { LOFT } from '../data/houses/home';
import { HOURGLASS } from '../data/houses/records';
import { spotObjectId } from '../data/decor';

export const floor = sceneBounds('home');
export function position(layout: Layout, id: FurnitureId): Placement {
  const { x, z, loft, ordered } = furnishing(id);
  return layout[id] ?? { x, z, turn: 0, loft, stored: ordered };
}

/** Move a point on the furniture or in front of it. Positive yaw turns +z towards +x. */
export function offset(p: Placement, x: number, z: number): [number, number] {
  const s = Math.sin(p.turn * STEP_TURN), c = Math.cos(p.turn * STEP_TURN);
  return [p.x + x * c + z * s, p.z + z * c - x * s];
}

export const supports = { desk: 'reading', 'table-centre': 'round', 'loft-chest': 'blanket', 'loft-stand': 'bedside' } as const;
export function support(spot: string): FurnitureId | undefined {
  return Object.hasOwn(supports, spot) ? supports[spot as keyof typeof supports] : undefined;
}
export const level = (p: { loft?: boolean }) => p.loft ? LOFT.top : 0;
export function fixtures() {
  const on: Record<string, FurnitureId> = {
    warTable: 'war', hourglass: 'war', chest: 'chest', homeChess: 'chess', homeStill: 'kettle',
    ...Object.fromEntries(Object.entries(supports).map(([spot, id]) => [spotObjectId(spot as keyof typeof supports), id])),
  };
  return HOUSE_OBJECTS.filter(o => (o.room === 'home' || o.room === 'records') && on[o.id])
    .map(object => ({ object, id: on[object.id], at: object.at, stand: object.stand }));
}

interface Box { x: number; z: number; w: number; d: number; c: number; s: number }
function box(x: number, z: number, w: number, d: number, angle = 0): Box {
  return { x, z, w: w / 2, d: d / 2, c: Math.cos(angle), s: Math.sin(angle) };
}
function bounds(id: FurnitureId, p: Placement): Box {
  const { w, d } = furnishing(id);
  // The stash needs room behind its hinge even when closed.
  const back = id === 'chest' ? 0.4 : 0;
  return box(...offset(p, 0, -back / 2), w, d + back, p.turn * STEP_TURN);
}

const stair = LOFT.stair;
export const loftFloor = { x0: stair.x0, x1: floor.x1, z0: floor.z0, z1: LOFT.front };
// Leave room for the back wall and front rail. The War Table also needs an approach on both sides.
export function fitsLoft(id: FurnitureId): boolean {
  const { w, d } = furnishing(id);
  return id !== 'war' && id !== 'chess' && Math.min(w, d) <= loftFloor.z1 - loftFloor.z0 - .12;
}
const landing = box((stair.x0 + stair.x1) / 2, LOFT.front - .7, stair.x1 - stair.x0, 1.4);
const pegs = box(.7, -3.43, .64, .34);
const fixed = [
  box((stair.x0 + stair.x1) / 2, (stair.foot + floor.z0) / 2, stair.x1 - stair.x0 + 0.12, stair.foot - floor.z0),
  box(1.2, -3.36, 6.8, 0.48), // window seat and back wall
  ...[-0.52, 1.25, 3.25, 4.48].map(x => box(x, LOFT.front, 0.18, 0.18)),
  box(1.04, -1.15, 0.34, 0.34), box(4.05, 0.25, 1.1, 2.4), // candlestand, hearth
  box(-4.34, -1.95, 0.52, 3.1), box(-4.34, 1.96, 0.52, 2.95),
  box(-4, -0.75, 0.5, 0.4), box(3.8, -1.25, 0.5, 0.4),
  box(-3.8, 2, 0.65, 0.7), box(-4.05, 7.9, 0.88, 0.88), box(-3.65, 8.5, 0.34, 0.34),
  box(-4.3, 9.7, 0.6, 1.65), box(-3.7, 9.8, 0.72, 0.72), box(4.25, 10.3, 0.7, 1.9),
  box(-4, 4.9, 0.5, 0.44), box(-4.05, 8.4, 0.52, 0.44),
  ...[-1, 1].map(side => box(side * 4.45, 3.9, 0.3, 0.6)),
  box(-2.6, 8.4, 0.5, 0.45), // Hollis's missing page
  box(0, 9.75, 2.8, 3.3), // front door and joining players
];

function apart(a: Box, b: Box): boolean {
  const x = a.x - b.x, z = a.z - b.z;
  const c = Math.abs(a.c * b.c + a.s * b.s), s = Math.abs(a.s * b.c - a.c * b.s);
  return Math.abs(x * a.c - z * a.s) >= a.w + b.w * c + b.d * s + 0.015
    || Math.abs(z * a.c + x * a.s) >= a.d + b.d * c + b.w * s + 0.015;
}
function near(a: Box, x: number, z: number, radius: number): boolean {
  x -= a.x;
  z -= a.z;
  const dx = Math.max(0, Math.abs(x * a.c - z * a.s) - a.w);
  const dz = Math.max(0, Math.abs(z * a.c + x * a.s) - a.d);
  // The grid row beside the bed has exactly the planner's clearance.
  return dx * dx + dz * dz < radius * radius - 1e-9;
}

// Flood from the door with the walk planner's clearance. Stools are seats, walkable in the game.
// Use the closed chest for walking, and leave the doorway itself open in the walk grid.
const cell = 0.15, cols = 61, rows = 100, count = cols * rows;
const entry = insideOf('records');
const index = (x: number, z: number) => Math.round(x / cell) + 30 + Math.round((z + 3.6) / cell) * cols;
const clearance = HERO_RADIUS + 0.08;
const bases = new Map<boolean, Uint8Array>();
function block(grid: Uint8Array, b: Box): void {
  const reach = Math.hypot(b.w, b.d) + clearance;
  for (let j = Math.max(1, Math.floor((b.z + 3.6 - reach) / cell)); j < rows - 1 && j * cell <= b.z + 3.6 + reach; j++) {
    for (let i = Math.max(1, Math.floor(30 + (b.x - reach) / cell)); i < cols - 1 && (i - 30) * cell <= b.x + reach; i++) {
      if (near(b, (i - 30) * cell, j * cell - 3.6, clearance)) grid[j * cols + i] = 1;
    }
  }
}

function routes(layout: Layout, up: boolean, placing: boolean): string {
  let base = bases.get(up);
  if (!base) {
    const area = up ? loftFloor : floor;
    base = new Uint8Array(count);
    for (let k = 0; k < count; k++) {
      const x = (k % cols - 30) * cell, z = Math.floor(k / cols) * cell - 3.6;
      if (x < area.x0 + clearance || x > area.x1 - clearance || z < area.z0 + clearance || z > area.z1 - clearance) base[k] = 1;
    }
    for (const b of up ? [pegs] : fixed.slice(0, -1)) block(base, b);
    bases.set(up, base);
  }
  const grid = base.slice();
  for (const id of furnitureIds) {
    const p = position(layout, id), f = furnishing(id);
    if (!!p.loft === up && !p.stored && !f.rug && !f.stool) block(grid, box(p.x, p.z, f.w, f.d, p.turn * STEP_TURN));
  }
  const queue = new Uint16Array(count);
  let end = 0;
  function add(k: number): void {
    if (grid[k] === 0) { grid[k] = 2; queue[end++] = k; }
  }
  add(up ? index(landing.x, landing.z) : index(entry.x, entry.z));
  for (let k = 0; k < end; k++) {
    const i = queue[k];
    add(i - 1); add(i + 1); add(i - cols); add(i + cols);
  }
  const war = position(layout, 'war');
  const goals: [string, number, number][] = up ? [['landing', landing.x, landing.z]] : [
    ['stairs', -1.35, 2.15], ['curios lectern', -2.65, 2], ['ledger', -2.8, 7.5],
    ['chronicle', -2.6, 9.8], ['bookshelves', -3.15, -1.9], ['hearth', 2.75, 0.25],
    ['War Table', ...offset(war, 0, 1.4)], ['hourglass', ...offset(war, HOURGLASS.x, HOURGLASS.z - 0.8)],
  ];
  // Pre-interaction layouts could put the tap against the wall. Keep those
  // saves readable and ask for the aisle on the next placement.
  const still = placing && layout.kettle;
  if (still && !still.stored && !!still.loft === up) goals.push(['copper still', ...offset(still, -.13, .91)]);
  const chess = layout.chess;
  if (!up && chess && !inChessNook(chess)) {
    for (const x of [-.76, 0, .67]) goals.push(['chess chairs', ...offset(chess, x, 1.12)]);
  }
  // A small loft surface may be reached from either side, including along the narrow strip by the bed.
  for (const id of ['chest', 'round', 'reading', 'blanket', 'bedside'] as const) {
    const p = position(layout, id);
    if (!!p.loft !== up) continue;
    if (!up && id !== 'blanket' && id !== 'bedside') {
      goals.push([furnishing(id).name, ...offset(p, id === 'chest' ? 0 : id === 'round' ? 1.05 : -1.05,
        id === 'chest' ? 1.05 : id === 'reading' ? -.37 : 0)]);
      continue;
    }
    const [x, z] = id === 'reading' ? offset(p, -.03, -.37) : [p.x, p.z];
    let reachable = false;
    for (let i = 0; i < end && !reachable; i++) {
      const k = queue[i];
      reachable = Math.hypot((k % cols - 30) * cell - x, Math.floor(k / cols) * cell - 3.6 - z) < 1.26;
    }
    if (!reachable) return 'Leave a path to the ' + furnishing(id).name;
  }
  const blocked = goals.find(([, x, z]) => grid[index(x, z)] !== 2);
  return blocked ? 'Leave a path to the ' + blocked[0] : '';
}

// The original alcove sits under the staircase, outside the ordinary placement grid.
function inChessNook(p: Placement) {
  const start = furnishing('chess');
  return !p.turn && p.x === start.x && p.z === start.z;
}

export function problem(layout: Layout, placing = true): string {
  const placed: { id: FurnitureId; b: Box }[] = [];
  for (const id of furnitureIds) {
    const p = position(layout, id), f = furnishing(id);
    if (p.stored) continue;
    const b = bounds(id, p);
    const w = b.w * Math.abs(b.c) + b.d * Math.abs(b.s), d = b.d * Math.abs(b.c) + b.w * Math.abs(b.s);
    if (p.loft) {
      if (!fitsLoft(id)) return f.name + ' needs the ground floor';
      if (b.x - w < loftFloor.x0 + .09 || b.x + w > loftFloor.x1 - .04 ||
        b.z - d < loftFloor.z0 + .04 || b.z + d > loftFloor.z1 - .08) return 'Keep inside the loft railing';
      if ([landing, pegs].some(a => !apart(a, b) && !apart(b, a))) return 'Keep the landing and pegs clear';
    } else {
      if (Math.abs(b.x) + w > floor.x1 + .001 || b.z - d < floor.z0 || b.z + d > floor.z1) return 'Outside the walls';
      if (layout[id] && !(id === 'chess' && inChessNook(p)) && fixed.some(a => !apart(a, b) && !apart(b, a))) return 'Keep fixtures and doors clear';
    }
    for (const other of placed) {
      if (!!position(layout, other.id).loft !== !!p.loft) continue;
      if (!!f.rug !== !!furnishing(other.id).rug) continue;
      if (!apart(other.b, b) && !apart(b, other.b)) return 'Furniture overlaps';
    }
    placed.push({ id, b });
  }
  return routes(layout, false, placing) || routes(layout, true, placing);
}

/** Treat the whole plan as one edit. A partial restore could trap the owner or a visitor. */
export function readLayout(value: unknown): Layout | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const result: Layout = {};
  const palette = (value as Layout).palette;
  if (palette !== undefined) {
    if (!palette || typeof palette !== 'object') return null;
    result.palette = {};
    for (const key of Object.keys(FINISHES) as Finish[]) {
      const index = palette[key];
      if (index === undefined) continue;
      if (!Number.isInteger(index) || !FINISHES[key][index]) return null;
      result.palette[key] = index;
    }
  }
  for (const id of furnitureIds) {
    if (!Object.hasOwn(value, id)) continue;
    const p = (value as Layout)[id];
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.z) || !Number.isInteger(p.turn) || p.turn < 0 || p.turn > 7
      || (p.loft !== undefined && typeof p.loft !== 'boolean')
      || (p.stored !== undefined && (typeof p.stored !== 'boolean' || !furnishing(id).store))) return null;
    result[id] = { x: p.x, z: p.z, turn: p.turn, ...(p.loft && { loft: true }), ...(p.stored && { stored: true }) };
    if (p.top !== undefined) {
      if (!isDesign(id) || !CATALOGUE[id].top || !Number.isInteger(p.top) || !TABLETOPS[p.top]) return null;
      result[id]!.top = p.top;
    }
  }
  return problem(result, false) ? null : result;
}
