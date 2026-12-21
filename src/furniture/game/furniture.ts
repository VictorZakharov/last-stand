// The editor, save reader and visitor all judge the same floor plan, in metres.
import { CUSTOM, FINISHES, TABLETOPS, CATALOGUE, birds, isDesign, type Finish } from '../data/joinery';
import { HERO_RADIUS } from '../../data/balance';
import { furnishing, furnitureIds, STEP_TURN, type FurnitureId, type Layout, type Placement } from '../data/furniture';
import { HOUSE_OBJECTS, insideOf, sceneBounds } from '../../data/houses';
import { LOFT } from '../../data/houses/home';
import { HOURGLASS } from '../../data/houses/records';
import { SPOT_IDS, spotObjectId, type SpotId } from '../../data/decor';

export const floor = sceneBounds('home');
export function position(layout: Layout, id: FurnitureId): Placement {
  const { x, z, loft, ordered } = furnishing(id);
  return layout[id] ?? { x, z, turn: 0, loft, stored: id === 'wordwatch' || ordered };
}

/** Move a point on the furniture or in front of it. Positive yaw turns +z towards +x. */
export function offset(p: Placement, x: number, z: number): [number, number] {
  const s = Math.sin(p.turn * STEP_TURN), c = Math.cos(p.turn * STEP_TURN);
  return [p.x + x * c + z * s, p.z + z * c - x * s];
}

// Both desk stools start facing the aisle. Keep the walk target, seat and editor marker together.
const stools = furnitureIds.filter(id => furnishing(id).stool);
export const STOOL_FEET = .44;
export function stoolFront(p: Placement) {
  return offset(p, -STOOL_FEET, 0);
}

const supports: Partial<Record<SpotId, FurnitureId>> = {
  desk: 'reading', 'table-centre': 'round', 'loft-chest': 'blanket', 'loft-stand': 'bedside',
};
for (const spot of SPOT_IDS) {
  if (spot.startsWith('top-')) supports[spot] = spot.slice(4) as FurnitureId;
  if (spot.startsWith('shelf-')) supports[spot] = 'openShelf';
  if (spot.includes('case-trophies-')) supports[spot] = 'trophyCase';
  if (spot.includes('case-door-')) supports[spot] = 'doorCase';
}
export function support(spot: string): FurnitureId | undefined {
  return supports[spot as SpotId];
}
export const level = (p: { loft?: boolean }) => p.loft ? LOFT.top : 0;
export function fixtures() {
  const on: Record<string, FurnitureId> = {
    warTable: 'war', hourglass: 'war', chest: 'chest', homeChess: 'chess', homeWordwatch: 'wordwatch', homeStill: 'kettle',
    lantern: 'lantern', ...Object.fromEntries(birds.map(id => [id, id])),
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
  const back = id === 'chest' ? 0.16 : 0;
  return box(...offset(p, 0, -back / 2), w, d + back, p.turn * STEP_TURN);
}

const stair = LOFT.stair;
export const loftFloor = { x0: stair.x0, x1: floor.x1, z0: floor.z0, z1: LOFT.front };
// Leave room for the back wall and front rail. The War Table also needs an approach on both sides.
export function fitsLoft(id: FurnitureId): boolean {
  const { w, d } = furnishing(id);
  const margin = furnishing(id).rug ? 0 : .05;
  return id !== 'wordwatch' && id !== 'war' && id !== 'chess' && Math.min(w, d) <= loftFloor.z1 - loftFloor.z0 - margin;
}

/** Let a rug settle flush with a wall or the rail, even between grid steps. */
export function settleRug(id: FurnitureId, p: Placement): void {
  const b = bounds(id, p), area = p.loft ? loftFloor : floor;
  const w = b.w * Math.abs(b.c) + b.d * Math.abs(b.s), d = b.d * Math.abs(b.c) + b.w * Math.abs(b.s);
  const edge = (v: number, lo: number, hi: number) =>
    lo <= hi && v >= lo - .18 && v <= hi + .18 ? Math.max(lo, Math.min(v, hi)) : v;
  p.x = edge(p.x, area.x0 + w, area.x1 - w);
  p.z = edge(p.z, area.z0 + d, area.z1 - d);
}
const landing = box((stair.x0 + stair.x1) / 2, LOFT.front - .7, stair.x1 - stair.x0, 1.4);
const pegs = box(.7, -3.43, .64, .34);
const fixed = [
  box((stair.x0 + stair.x1) / 2, (stair.foot + floor.z0) / 2, stair.x1 - stair.x0 + 0.12, stair.foot - floor.z0),
  box(1.2, -3.36, 6.8, 0.48), // window seat and back wall
  ...[-0.52, 1.25, 3.25, 4.48].map(x => box(x, LOFT.front, 0.18, 0.18)),
  box(1.04, -1.15, 0.34, 0.34), box(4.05, 0.25, 1.1, 2.4), // candlestand, hearth
  box(-4, -0.75, 0.5, 0.4), box(3.8, -1.25, 0.5, 0.4),
  box(-3.8, 2, 0.65, 0.7), box(-4.05, 7.9, 0.88, 0.88), box(-3.65, 8.5, 0.34, 0.34),
  box(-3.7, 9.8, 0.72, 0.72),
  box(-4, 4.9, 0.5, 0.44), box(-4.05, 8.4, 0.52, 0.44),
  ...[-1, 1].map(side => box(side * 4.45, 3.9, 0.3, 0.6)),
  box(-2.6, 8.4, 0.5, 0.45), // Hollis's missing page
  box(0, 10.39, 1.54, 2.02), // keep the door and approach clear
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
const clearance = HERO_RADIUS + .015;
const bases = new Map<boolean, Uint8Array>();
function block(grid: Uint8Array, b: Box): void {
  const reach = Math.hypot(b.w, b.d) + clearance;
  for (let j = Math.max(1, Math.floor((b.z + 3.6 - reach) / cell)); j < rows - 1 && j * cell <= b.z + 3.6 + reach; j++) {
    for (let i = Math.max(1, Math.floor(30 + (b.x - reach) / cell)); i < cols - 1 && (i - 30) * cell <= b.x + reach; i++) {
      if (near(b, (i - 30) * cell, j * cell - 3.6, clearance)) grid[j * cols + i] = 1;
    }
  }
}

// A pull-out chair and a hero must fit in each direction, including diagonal turns.
// Use the saved layout of the house being visited, never the guest's private layout.
export function fourSeatsFit(layout: Layout): boolean {
  const p = position(layout, 'chess');
  if (p.stored || p.loft || inChessNook(p)) return false;
  const clear = box(p.x, p.z, 2.32, 2.32, p.turn * STEP_TURN);
  const half = clear.w * (Math.abs(clear.s) + Math.abs(clear.c));
  if (Math.abs(p.x) + half > floor.x1 || p.z - half < floor.z0 || p.z + half > floor.z1) return false;
  const blocked = (other: Box) => !apart(clear, other) && !apart(other, clear);
  if (fixed.some(blocked)) return false;
  for (const id of furnitureIds) {
    const other = position(layout, id);
    if (id !== 'chess' && !other.loft && !other.stored && !furnishing(id).rug && blocked(bounds(id, other))) return false;
  }
  return !routes(layout, false, false, true);
}

function routes(layout: Layout, up: boolean, placing: boolean, four = false, previous?: Layout, checkOnly?: FurnitureId): string {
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
    if (!!p.loft === up && !p.stored && !f.rug && !f.stool) {
      // Like the other stools, the chairs are walkable. Reserve the full set for furniture collisions only.
      block(grid, id === 'wordwatch' ? box(p.x, p.z, 1.44, 1.44) : box(p.x, p.z, f.w, f.d, p.turn * STEP_TURN));
    }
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
  if (four) {
    const p = position(layout, 'chess');
    for (const x of [-1.07, 1.07]) for (const z of [-1.07, 1.07]) {
      if (grid[index(...offset(p, x, z))] !== 2) return 'Leave space around the chess table';
    }
    return '';
  }
  const war = position(layout, 'war');
  const goals: [string, number, number][] = up ? [['landing', landing.x, landing.z]] : [
    ['stairs', -1.35, 2.15], ['curios lectern', -2.65, 2], ['ledger', -2.8, 7.5],
    ['chronicle', -2.6, 9.8], ['hearth', 2.75, 0.25],
    ['War Table', ...offset(war, 0, 1.4)], ['hourglass', ...offset(war, HOURGLASS.x, HOURGLASS.z - 0.8)],
  ];
  // Test each stool separately so one blocked stool cannot mask another.
  if (placing) for (const id of stools) {
    if (checkOnly && checkOnly !== id) continue;
    const p = position(layout, id);
    if (p.stored || !!p.loft !== up) continue;
    const [x, z] = stoolFront(p);
    const wall = up ? loftFloor : floor;
    // Stools aren't walk obstacles, but the hero cannot stand up inside the other stool.
    // The nearest grid cell can be up to 10.6 cm away. Check the exact foot point too.
    if (grid[index(x, z)] !== 2 || x <= wall.x0 + HERO_RADIUS || x >= wall.x1 - HERO_RADIUS
      || z <= wall.z0 + HERO_RADIUS || z >= wall.z1 - HERO_RADIUS
      || (up ? [pegs] : fixed.slice(0, -1)).some(b => near(b, x, z, HERO_RADIUS))
      || furnitureIds.some(other => {
        if (other === id) return false;
        const q = position(layout, other), f = furnishing(other);
        if (q.stored || !!q.loft !== up || f.rug) return false;
        return near(box(q.x, q.z, f.w, f.d, q.turn * STEP_TURN), x, z, HERO_RADIUS);
      })) {
      const warning = 'Leave room in front of the ' + furnishing(id).name;
      // A saved stool may already lack an aisle. Only reject a new obstruction.
      if (previous && previous[id] === layout[id] && routes(previous, up, true, false, undefined, id) === warning) continue;
      return warning;
    }
  }
  if (checkOnly) return '';
  const watch = layout.wordwatch;
  if (!up && watch && !watch.stored) goals.push(['Wordwatch table', ...offset(watch, 0, 1.6)]);
  const still = placing && layout.kettle;
  if (still && !still.stored && !!still.loft === up) goals.push(['copper still', ...offset(still, -.13, .91)]);
  const chess = layout.chess;
  if (!up && chess && !chess.stored && !inChessNook(chess)) {
    for (const x of [-.76, 0, .67]) goals.push(['chess chairs', ...offset(chess, x, 1.12)]);
  }
  // A small loft surface may be reached from either side, including along the narrow strip by the bed.
  for (const id of ['chest', 'round', 'reading', 'blanket', 'bedside'] as const) {
    const p = position(layout, id);
    if (p.stored || !!p.loft !== up) continue;
    if (!up && id === 'chest') {
      goals.push([furnishing(id).name, ...offset(p, 0, 1.05)]);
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

export function problem(layout: Layout, placing = true, previous?: Layout): string {
  const placed: { id: FurnitureId; b: Box }[] = [];
  for (const id of furnitureIds) {
    const p = position(layout, id), f = furnishing(id);
    if (p.stored) continue;
    const b = bounds(id, p);
    const w = b.w * Math.abs(b.c) + b.d * Math.abs(b.s), d = b.d * Math.abs(b.c) + b.w * Math.abs(b.s);
    if (p.loft) {
      if (!fitsLoft(id)) return f.name + ' needs the ground floor';
      const margin = f.rug ? -.001 : .025;
      if (b.x - w < loftFloor.x0 + margin || b.x + w > loftFloor.x1 + .001 ||
        b.z - d < loftFloor.z0 - .001 || b.z + d > loftFloor.z1 - margin) return 'Keep inside the loft railing';
      if (!f.rug && [landing, pegs].some(a => !apart(a, b) && !apart(b, a))) return 'Keep the landing and pegs clear';
    } else {
      if (Math.abs(b.x) + w > floor.x1 + .001 || b.z - d < floor.z0 || b.z + d > floor.z1) return 'Outside the walls';
      if (!f.rug && layout[id] && !(id === 'chess' && inChessNook(p)) && fixed.some(a => !apart(a, b) && !apart(b, a))) return 'Keep fixtures and doors clear';
    }
    for (const other of placed) {
      if (!!position(layout, other.id).loft !== !!p.loft) continue;
      if (f.rug || furnishing(other.id).rug) continue;
      if (!apart(other.b, b) && !apart(b, other.b)) return 'Furniture overlaps';
    }
    placed.push({ id, b });
  }
  return routes(layout, false, placing, false, previous) || routes(layout, true, placing, false, previous);
}

/** How a saved plan that fails its check is read: `pieceByPiece` off is the lab's canary
 *  (`tools/lab/page/uiStates/arrangeLoad.ts`), the whole plan lost as it was. */
export const READ_LAYOUT = { pieceByPiece: true };

/** A saved plan read back. Malformed data is refused whole. A plan that reads but fails its check (a later change
 *  moved a fixed box or a stand under a piece) has pieces put away, the last placed first, until it passes: a stored
 *  piece to storage, an original back to its own place. Refused whole, every placement and the finishes were lost,
 *  and the next Save wrote the default house over them. What's kept passes `problem`, so nobody is trapped. */
export function readLayout(value: unknown, mode: 'recover' | 'exact' = 'recover'): Layout | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const result: Layout = {};
  const palette = (value as Layout).palette;
  if (palette !== undefined) {
    if (!palette || typeof palette !== 'object') return null;
    result.palette = {};
    for (const key of Object.keys(FINISHES) as Finish[]) {
      const index = palette[key];
      if (index === undefined) continue;
      const custom = key !== 'stairs' && index >= CUSTOM && index < CUSTOM * 2;
      if (!Number.isInteger(index) || (!custom && !FINISHES[key][index])) return null;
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
  if (!problem(result, false)) return result;
  // A named slot must restore exactly. Only a normal load may put pieces away.
  if (mode === 'exact' || !READ_LAYOUT.pieceByPiece) return null;
  for (const id of [...furnitureIds].reverse()) {
    const at = result[id];
    if (!at || at.stored) continue;
    if (furnishing(id).store) result[id] = { ...at, stored: true };
    else delete result[id];
    if (!problem(result, false)) return result;
  }
  return null;
}
