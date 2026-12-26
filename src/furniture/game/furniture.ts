// The editor, save reader and visitor all judge the same floor plan, in metres.
import { CUSTOM, FINISHES, TABLETOPS, CATALOGUE, birds, isDesign, mechanismIds, type Finish } from '../data/joinery';
import { HERO_RADIUS } from '../../data/balance';
import { furnishing, furnitureIds, STEP_TURN, type FurnitureId, type Layout, type Placement } from '../data/furniture';
import { HOUSE_OBJECTS, insideOf, inScene, sceneBounds } from '../../data/houses';
import { HOME_CHEST_BOX, LOFT } from '../../data/houses/home';
import { HOME_DELIVERY, LEDGER } from '../../data/houses/records';
import { SPOT_IDS, spotObjectId, type SpotId } from '../../data/decor';
import { tintable } from '../data/gallery';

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
function originalFixtures() {
  const on: Record<string, FurnitureId> = {
    warTable: 'war', hourglass: 'war', chest: 'chest', homeChess: 'chess', homeWordwatch: 'wordwatch', homeStill: 'kettle',
    lantern: 'lantern', ...Object.fromEntries([...birds, ...mechanismIds].map(id => [id, id])),
    ...Object.fromEntries(Object.entries(supports).map(([spot, id]) => [spotObjectId(spot as keyof typeof supports), id])),
  };
  return HOUSE_OBJECTS.filter(o => (o.room === 'home' || o.room === 'records') && on[o.id])
    .map(object => ({ object, id: on[object.id], at: object.at, stand: object.stand }));
}
// The room rewrites each live object's stand as the piece moves. Keep the original offsets for both users.
const originals = originalFixtures();
export const fixtures = () => originals;
function approach(p: Placement, action: string): [number, number] {
  const { id, stand } = originals.find(({ object }) => object.id === action)!;
  const f = furnishing(id);
  return offset(p, stand[0] - f.x, stand[1] - f.z);
}

interface Box { x: number; z: number; w: number; d: number; c: number; s: number; round?: boolean }
function box(x: number, z: number, w: number, d: number, angle = 0): Box {
  return { x, z, w: w / 2, d: d / 2, c: Math.cos(angle), s: Math.sin(angle) };
}
const roundTop = (id: FurnitureId) => id === 'round' || id === 'mosaic' || id === 'posyTable';

function bounds(id: FurnitureId, p: Placement): Box {
  const { w, d } = furnishing(id);
  // The pedestal tops are circular. Wordwatch has eight equally spaced chairs, including the
  // four drawn only during play. Every eighth turn occupies the same space.
  if (roundTop(id) || id === 'wordwatch') return disc(p, w);
  // The stash needs room behind its hinge even when closed.
  const back = id === 'chest' ? HOME_CHEST_BOX.lidBack : 0;
  return box(...offset(p, 0, -back / 2), w, d + back, p.turn * STEP_TURN);
}

function disc(p: Placement, diameter: number): Box {
  return { ...box(p.x, p.z, diameter, diameter), round: true };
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
// The cloak reaches the floor. The press also reaches the rail and hat above it (homeLoft.pegRail).
const rail = [box(1, -3.51, .9, .18), box(1, -3.36, .34, .34)];
// Keep the largest tilted delivery case clear even before Odo brings it.
const delivery = box(...inScene('records', [HOME_DELIVERY.x, HOME_DELIVERY.z]),
  1.1 * HOME_DELIVERY.scale, 1.24 * HOME_DELIVERY.scale);
const fixed = [
  box((stair.x0 + stair.x1) / 2, (stair.foot + floor.z0) / 2, stair.x1 - stair.x0 + 0.12, stair.foot - floor.z0),
  box(1.2, -3.36, 6.8, 0.48), // window seat and back wall
  // The 14 cm posts sit under the 18 cm beam, 2 cm forward of its centre (homeLoft).
  ...[stair.x1 + .08, 1.25, 3.25, 4.48].map(x => box(x, LOFT.front - .07, .14, .14)),
  box(1.04, -1.15, 0.34, 0.34), box(4.05, 0.25, 1.1, 2.4), // candlestand, hearth
  box(-4, -0.75, 0.5, 0.4), box(3.8, -1.25, 0.5, 0.4),
  box(-3.8, 2, 0.65, 0.7), box(-4.05, 7.9, 0.88, 0.88), box(-3.65, 8.5, 0.34, 0.34),
  box(-3.7, 9.8, 0.72, 0.72),
  box(-4, 4.9, 0.5, 0.44), box(-4.05, 8.4, 0.52, 0.44),
  ...[-1, 1].map(side => box(side * 4.45, 3.9, 0.3, 0.6)),
];
// Heroes can cross the threshold and Hollis's loose page. The delivery cases only stand here at pickup.
const reserved = [
  ...fixed, delivery,
  box(-2.6, 8.4, .5, .45), // Hollis's missing page
  box(0, 10.39, 1.54, 2.02), // door and approach
];

function apart(a: Box, b: Box): boolean {
  if (a.round) return !near(b, a.x, a.z, a.w + .015);
  if (b.round) return !near(a, b.x, b.z, b.w + .015);
  const x = a.x - b.x, z = a.z - b.z;
  const c = Math.abs(a.c * b.c + a.s * b.s), s = Math.abs(a.s * b.c - a.c * b.s);
  return Math.abs(x * a.c - z * a.s) >= a.w + b.w * c + b.d * s + 0.015
    || Math.abs(z * a.c + x * a.s) >= a.d + b.d * c + b.w * s + 0.015;
}
function near(a: Box, x: number, z: number, radius: number): boolean {
  x -= a.x;
  z -= a.z;
  if (a.round) return x * x + z * z < (radius + a.w) ** 2 - 1e-9;
  const dx = Math.max(0, Math.abs(x * a.c - z * a.s) - a.w);
  const dz = Math.max(0, Math.abs(z * a.c + x * a.s) - a.d);
  // The grid row beside the bed has exactly the planner's clearance.
  return dx * dx + dz * dz < radius * radius - 1e-9;
}

// Flood from the door with the walk planner's clearance. Stools are seats, walkable in the game.
// Use the closed chest for walking, and leave the doorway itself open in the walk grid.
const cell = 0.15, cols = 61, rows = 100, count = cols * rows;
const entry = insideOf('records');
function index(x: number, z: number): number {
  const i = Math.round(x / cell) + 30, j = Math.round((z + 3.6) / cell);
  // An approach beyond a side wall must never wrap into the next row.
  return i < 0 || i >= cols || j < 0 || j >= rows ? -1 : j * cols + i;
}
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
  return chessClear(layout);
}
function chessClear(layout: Layout, walk?: Walk): boolean {
  const p = position(layout, 'chess');
  if (p.stored || p.loft || inChessNook(p)) return false;
  const clear = box(p.x, p.z, 2.32, 2.32, p.turn * STEP_TURN);
  const half = clear.w * (Math.abs(clear.s) + Math.abs(clear.c));
  if (Math.abs(p.x) + half > floor.x1 || p.z - half < floor.z0 || p.z + half > floor.z1) return false;
  const blocked = (other: Box) => !apart(clear, other) && !apart(other, clear);
  if (reserved.some(blocked)) return false;
  for (const id of furnitureIds) {
    const other = position(layout, id);
    if (id !== 'chess' && !other.loft && !other.stored && !furnishing(id).rug && blocked(bounds(id, other))) return false;
  }
  const { grid } = walk ?? walkable(layout, false);
  return [-1.07, 1.07].every(x => [-1.07, 1.07].every(z => grid[index(...offset(p, x, z))] === 2));
}

/** What of a piece stops a hero. Like the other stools, the card table's chairs are walkable: its full set is
 *  reserved for furniture alone (counted here, it shut the Reading stool in a home nobody had touched). */
function body(id: FurnitureId, p: Placement): Box {
  const { w, d } = furnishing(id);
  if (id === 'wordwatch') return disc(p, 1.44);
  if (roundTop(id)) return disc(p, w);
  return box(p.x, p.z, w, d, p.turn * STEP_TURN);
}

interface Walk { grid: Uint8Array; reached: Uint16Array; bodies: Box[]; up: boolean }
/** Everywhere a hero can walk on a floor, from the door or the stairs' top (grid cells marked 2). */
function walkable(layout: Layout, up: boolean): Walk {
  let base = bases.get(up);
  if (!base) {
    const area = up ? loftFloor : floor;
    base = new Uint8Array(count);
    for (let k = 0; k < count; k++) {
      const x = (k % cols - 30) * cell, z = Math.floor(k / cols) * cell - 3.6;
      if (x < area.x0 + clearance || x > area.x1 - clearance || z < area.z0 + clearance || z > area.z1 - clearance) base[k] = 1;
    }
    for (const b of up ? [pegs] : fixed) block(base, b);
    bases.set(up, base);
  }
  const grid = base.slice();
  const bodies: Box[] = [];
  for (const id of furnitureIds) {
    const p = position(layout, id), f = furnishing(id);
    if (!!p.loft === up && !p.stored && !f.rug && !f.stool) {
      const b = body(id, p);
      bodies.push(b);
      block(grid, b);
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
  return { grid, reached: queue.subarray(0, end), bodies, up };
}

type Goal = [string, number, number];
const unreached = ({ grid }: Walk, goals: Goal[]) => goals.filter(([, x, z]) => grid[index(x, z)] !== 2).map(([name]) => name);

/** The ways a home can't do without: the stairs, and the lectern, which opens Furnish again where there's no H key. */
function trapped(ground: Walk, loft: Walk): string {
  const [name] = [
    ...unreached(ground, [['stairs', -1.35, 2.15], ['curios lectern', -2.65, 2]]),
    ...unreached(loft, [['stairs', landing.x, landing.z]]),
  ];
  return name ? 'Leave a path to the ' + name : '';
}

// Like seats.floorFree, ignore the seat itself at its exact foot point. The rounded walk grid
// can lie inside a bed or armchair even when the hero has room to get up.
function seatBlocked(layout: Layout, id: FurnitureId, up: boolean, [x, z]: [number, number]): boolean {
  const wall = up ? loftFloor : floor;
  return x <= wall.x0 + HERO_RADIUS || x >= wall.x1 - HERO_RADIUS
    || z <= wall.z0 + HERO_RADIUS || z >= wall.z1 - HERO_RADIUS
    || (up ? [pegs] : fixed).some(b => near(b, x, z, HERO_RADIUS))
    || furnitureIds.some(other => {
      if (other === id) return false;
      const q = position(layout, other), f = furnishing(other);
      if (q.stored || !!q.loft !== up || f.rug) return false;
      return near(body(other, q), x, z, HERO_RADIUS);
    });
}

// The War Table's two stands are right against its edges. A rounded cell may be inside the table
// or clear of a neighbour that actually blocks the hero. Check the exact stand and a reachable step to it.
function canStand({ grid, bodies, up }: Walk, x: number, z: number): boolean {
  const wall = up ? loftFloor : floor;
  if (x < wall.x0 + HERO_RADIUS || x > wall.x1 - HERO_RADIUS ||
    z < wall.z0 + HERO_RADIUS || z > wall.z1 - HERO_RADIUS) return false;
  if ((up ? [pegs] : fixed).some(b => near(b, x, z, HERO_RADIUS)) ||
    bodies.some(b => near(b, x, z, HERO_RADIUS))) return false;
  const k = index(x, z);
  return grid[k] === 2 || grid[k - 1] === 2 || grid[k + 1] === 2 || grid[k - cols] === 2 || grid[k + cols] === 2;
}

const beds = furnitureIds.filter(id => id === 'bed' || id.endsWith('Bed'));
const seats = [...stools, ...beds, 'spinet', 'wing', 'lancet', 'hart', 'thorn'] as const;

/** Use the same alternate sides, bench position and two chair step lengths as seatSpot. */
function seatShut(layout: Layout, id: FurnitureId, p: Placement, walk: Walk): boolean {
  const blocked = (distance: number) => seatBlocked(layout, id, walk.up, offset(p, 0, distance));
  if (furnishing(id).stool) {
    const front = stoolFront(p);
    return walk.grid[index(...front)] !== 2 || seatBlocked(layout, id, walk.up, front);
  }
  if (id === 'spinet') return blocked(.96) || blocked(.96 - .295);
  if (beds.includes(id)) return blocked(.32 + .46) && blocked(-.32 - .46);
  const edge = furnishing(id).d / 2 - .026;
  return blocked(edge + .06) && blocked(edge + .02);
}

interface Hint { id?: FurnitureId; text: string }
const flights = [...birds, 'lantern'] as const;
function warnings(layout: Layout, ground = walkable(layout, false), loft = walkable(layout, true)): Hint[] {
  const found: Hint[] = [];
  for (const walk of [ground, loft]) {
    const { up } = walk;
    const out = (p: Placement) => !p.stored && !!p.loft === up;
    for (const id of seats) {
      const p = position(layout, id);
      if (out(p) && seatShut(layout, id, p, walk)) {
        found.push({ id, text: 'No room to sit at the ' + furnishing(id).name });
      }
    }
    function check(name: string, at: [number, number], id?: FurnitureId): void {
      if (!canStand(walk, ...at)) found.push({ id, text: 'No way to reach the ' + name });
    }
    const still = position(layout, 'kettle'), chest = position(layout, 'chest');
    if (out(still)) check('copper still', approach(still, 'homeStill'), 'kettle');
    if (out(chest)) check('Stash', approach(chest, 'chest'), 'chest');
    for (const id of flights) {
      const p = position(layout, id);
      if (out(p)) check(furnishing(id).name, approach(p, id), id);
    }
    if (!up) {
      const war = position(layout, 'war'), watch = position(layout, 'wordwatch'), chess = position(layout, 'chess');
      check('ledger', inScene('records', LEDGER.stand));
      check('chronicle', [-2.6, 9.8]);
      check('hearth', [2.75, .25]);
      check('War Table', approach(war, 'warTable'), 'war');
      check('hourglass', approach(war, 'hourglass'), 'war');
      if (out(watch)) check('Wordwatch table', approach(watch, 'homeWordwatch'), 'wordwatch');
      if (out(chess) && !inChessNook(chess)) {
        // The four-seat board is entered from the corners, never through the two-seat front aisle.
        if ([-.76, 0, .67].some(x => !canStand(walk, ...offset(chess, x, 1.12))) && !chessClear(layout, walk)) {
          found.push({ id: 'chess', text: 'No way to reach the chess chairs' });
        }
      }
    }
    // A small loft surface may be reached from either side, including along the narrow strip by the bed.
    for (const id of ['round', 'reading', 'blanket', 'bedside'] as const) {
      const p = position(layout, id);
      if (!out(p)) continue;
      const [x, z] = id === 'reading' ? offset(p, -.03, -.37) : [p.x, p.z];
      const reachable = walk.reached.some(k => Math.hypot((k % cols - 30) * cell - x, Math.floor(k / cols) * cell - 3.6 - z) < 1.26);
      if (!reachable) found.push({ id, text: 'No way to reach the ' + furnishing(id).name });
    }
  }
  return found;
}

/** Unusable furniture is a warning only. */
export function hints(layout: Layout): string[] {
  return warnings(layout).map(hint => hint.text);
}

/** What to say as `id` is put down: what of its own can't be used, turned or moved however often, else the first of
 *  `next`'s hints that `before` hadn't (a move is never blamed for what was already so). */
export function newHint(next: Layout, before: Layout, id: FurnitureId): string {
  return firstHint(warnings(next), before, id);
}

function firstHint(found: Hint[], before: Layout, id: FurnitureId): string {
  if (!found.length) return '';
  const own = found.find(hint => hint.id === id);
  if (own) return own.text;
  const old = new Set(hints(before));
  return found.find(hint => !old.has(hint.text))?.text ?? '';
}

// The original alcove sits under the staircase, outside the ordinary placement grid.
function inChessNook(p: Placement) {
  const start = furnishing('chess');
  return !p.turn && p.x === start.x && p.z === start.z;
}

/** Why `layout` can't stand, or ''. Only walls, fixtures, pieces inside each other and a hero shut in refuse one
 *  (from play: "not enough freedom, allow less restrictions when placing"): what merely can't be used is a hint. */
export function problem(layout: Layout): string {
  return overlap(layout) || trapped(walkable(layout, false), walkable(layout, true));
}

/** Check the drop and its warnings against one flood per floor. Never reuse a grid after the draft changes. */
export function checkDrop(next: Layout, before: Layout, id: FurnitureId) {
  const collision = overlap(next);
  if (collision) return { warning: collision, hint: '' };
  const ground = walkable(next, false), loft = walkable(next, true);
  const warning = trapped(ground, loft);
  return { warning, hint: warning ? '' : firstHint(warnings(next, ground, loft), before, id) };
}

function overlap(layout: Layout): string {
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
      const fixtures = id === 'press' ? [landing, pegs, ...rail] : [landing, pegs];
      if (!f.rug && fixtures.some(a => !apart(a, b) && !apart(b, a))) return 'Keep the landing and pegs clear';
    } else {
      if (Math.abs(b.x) + w > floor.x1 + .001 || b.z - d < floor.z0 || b.z + d > floor.z1) return 'Outside the walls';
      if (!f.rug && layout[id] && !(id === 'chess' && inChessNook(p)) && reserved.some(a => !apart(a, b) && !apart(b, a))) return 'Keep fixtures and doors clear';
    }
    for (const other of placed) {
      if (!!position(layout, other.id).loft !== !!p.loft) continue;
      if (f.rug || furnishing(other.id).rug) continue;
      if (!apart(other.b, b) && !apart(b, other.b)) return 'Furniture overlaps';
    }
    placed.push({ id, b });
  }
  return '';
}

/** A save may be edited in place, for example when a hero trades away a design. */
const cardSpots = new WeakMap<object, { plan: string; at: Placement }>();
/** how far apart the places tried are (m), and the most of them walked to before the table is stored */
const CARD_STEP = .25, CARD_TRIES = 40;

/** Where the card table stands in a plan saved before it could move: its own spot, or the nearest free one. */
function cardSpot(layout: Layout): Placement {
  const { x, z } = furnishing('wordwatch'), home = { x, z, turn: 0 };
  if (!problem({ ...layout, wordwatch: home })) return home;
  const taken = furnitureIds.filter(id => id !== 'wordwatch' && !furnishing(id).rug)
    .map(id => ({ id, p: position(layout, id) })).filter(({ p }) => !p.stored && !p.loft).map(({ id, p }) => bounds(id, p));
  const spots: Placement[] = [];
  for (let i = Math.ceil(floor.x0 / CARD_STEP); i * CARD_STEP <= floor.x1; i++) {
    for (let j = Math.ceil(floor.z0 / CARD_STEP); j * CARD_STEP <= floor.z1; j++) {
      spots.push({ x: i * CARD_STEP, z: j * CARD_STEP, turn: 0 });
    }
  }
  const far = (p: Placement) => Math.hypot(p.x - x, p.z - z);
  const free = spots.sort((a, b) => far(a) - far(b)).filter(p => {
    const b = bounds('wordwatch', p);
    return [...reserved, ...taken].every(other => apart(b, other) || apart(other, b));
  });
  return free.slice(0, CARD_TRIES).find(p => !problem({ ...layout, wordwatch: p })) ?? { ...home, stored: true };
}

/** How a saved plan that fails its check is read: `pieceByPiece` off is the lab's canary
 *  (`tools/lab/page/uiStates/arrangeLoad.ts`), the whole plan lost as it was. */
export const READ_LAYOUT = { pieceByPiece: true };

/** A saved plan read back. Malformed data is refused whole. A plan that reads but fails its check (a later change
 *  moved a fixed box or a stand under a piece) has pieces put away until it passes, then tried again: a stored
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
      const custom = tintable(key) && index >= CUSTOM && index < CUSTOM * 2;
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
  // (a plan saved before the card table could move says nothing of it: checked without it, then given a free spot)
  const cards = !result.wordwatch;
  if (cards) result.wordwatch = { ...position({}, 'wordwatch'), stored: true };
  function settled(): Layout {
    if (cards) {
      const plan = JSON.stringify(result);
      const cached = cardSpots.get(value as object);
      const at = cached?.plan === plan ? cached.at : cardSpot(result);
      if (cached?.plan !== plan) cardSpots.set(value as object, { plan, at });
      result.wordwatch = { ...at };
    }
    return result;
  }
  if (!problem(result)) return settled();
  // A named slot must restore exactly. Only a normal load may put pieces away.
  if (mode === 'exact' || !READ_LAYOUT.pieceByPiece) return null;
  const removed: [FurnitureId, Placement][] = [];
  for (const id of [...furnitureIds].reverse()) {
    const at = result[id];
    if (!at || at.stored) continue;
    removed.push([id, at]);
    if (furnishing(id).store) result[id] = { ...at, stored: true };
    else delete result[id];
    if (problem(result)) continue;
    // Catalogue order isn't placement order. Put back every innocent piece removed on the way to the clash.
    for (const [piece, original] of removed.reverse()) {
      if (!problem({ ...result, [piece]: original })) result[piece] = original;
    }
    return settled();
  }
  return null;
}
