// The keep's upper floor (data/castleKeep.ts `UPPER`): the floors of the rooms over the rooms, the galleries along the
// hall on their columns and arches, the bridge that joins them over the tables' end, and the two stairs up to it from
// either side of the door, their balustrades, their runners and the lanterns at their feet. The place has two floors
// (`Relief.upper`, world/ground.ts), as the Homestead has with its loft: a body stands on the one his feet are at.
// From above, with the hero under it, what's up there is left out (`Shell.storey`; the stairs and the columns stay).
import { Mat4, Mesh, Node, Outline, Vec2, Vec3, type Geometry, type Material } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { COLUMNS, DAIS, HALL, INSIDE, STAIR, UPPER } from '../../data/castleKeep';
import type { Obstacle } from '../../types';
import type { Relief } from '../ground';
import { boxWithUV } from '../propKit';
import { walkedPast } from '../solids';
import { add, block, cage, drum, pole } from './kit';
import type { CastleMats } from './mats';

/** a step's rise (m) */
const RISE = UPPER.top / STAIR.steps;
/** the galleries' and the rooms' floors' thickness, and the arches under them: their spring and how deep they are (m) */
const DECK = 0.2;
const ARCH = { spring: 2.9, thick: 0.24 };
/** the balustrades: their height, how far apart their balusters and at most their newels are (m) */
const RAIL = { high: 0.98, gap: 0.2, newels: 2.6 };
/** the stairs' closed strings: how thick, and how far their tops stand over the steps' edges (m) */
const STRING = { thick: 0.12, over: 0.1 };
/** the floor's grid (m): two cells a step */
const CELL = 0.125;
/** metres of wall a repeat of its stones covers, as keep.ts' */
const TEXEL = 0.5;

/** A solid that keeps a body off alone, on the upper floor (`aloft`), the lower, or both. */
export interface KeepOff { geometry: Geometry; at: Mat4; name: string; aloft?: boolean }

/** How high the steps' edges are at z, up the stair's line. */
const edgeAt = (z: number): number => Math.min(UPPER.top, RISE + ((STAIR.foot - z) / STAIR.run) * RISE);

/** How far from the hall's middle step `k` (1 the lowest) begins. */
const stepFrom = (k: number): number => UPPER.edge - (STAIR.flare[k - 1] ?? 0);

/** The height of the floor at (x, z), on the upper floor (`up`) or under it: the stairs' steps on both. */
export function keepFloorAt(x: number, z: number, up: boolean): number {
  const out = Math.abs(x) + 1e-6;
  const head: number = UPPER.bridge[1];
  if (up) {
    const room = out >= HALL.half;
    const gallery = out >= UPPER.edge && z >= UPPER.north && z <= head;
    const bridge = z >= UPPER.bridge[0] && z <= head;
    if (room || gallery || bridge) return UPPER.top;
  }
  if (z > head && z < STAIR.foot + 1e-6 && out < HALL.half) {
    const step = Math.min(STAIR.steps, Math.ceil((STAIR.foot - z) / STAIR.run - 1e-6));
    if (step > 0 && out >= stepFrom(step)) return step * RISE;
  }
  return DAIS.edges.filter((edge, k) => z < edge && out < DAIS.half - k * 0.5).length * DAIS.step;
}

/** The keep's floors as relief: the hall's and the rooms' with the dais, the upper floor over them, the stairs on both. */
export function keepRelief(): Relief {
  const half = INSIDE.x + 1;
  const n = Math.round((half * 2) / CELL) + 1;
  const heights = new Float32Array(n * n);
  const upper = new Float32Array(n * n);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      heights[j * n + i] = keepFloorAt(i * CELL - half, j * CELL - half, false);
      upper[j * n + i] = keepFloorAt(i * CELL - half, j * CELL - half, true);
    }
  }
  const middle = (UPPER.edge + HALL.half) / 2;
  const way = (side: number): [number, number][] =>
    [[side * middle, STAIR.foot + 0.42], [side * middle, STAIR.foot - 0.3], [side * middle, UPPER.bridge[1] + 0.3], [side * middle, 4]];
  return {
    half, cell: CELL, n, heights, dais: false,
    upper: { heights: upper, from: UPPER.top / 2, top: UPPER.top, stair: way(-1), others: [way(1)] },
  };
}

function put(parent: Node, geometry: Geometry, material: Material, x = 0, y = 0, z = 0): Mesh {
  return add(parent, geometry, material, x, y, z);
}

/** An outline's plate, `thick` deep about z = 0, its stones laid as the walls'. */
function plate(outline: Outline, thick: number): Geometry {
  const geometry = shapes.extrude(outline, { depth: thick, bevelEnabled: false }).translate(0, 0, -thick / 2);
  const { uv } = geometry.attributes;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * TEXEL, uv.getY(i) * TEXEL);
  return geometry;
}

/** The wall over an arch `wide` from its spring up to the floor it bears. */
function overArch(wide: number): Geometry {
  const high = UPPER.top - DECK;
  const half = wide / 2;
  const rise = Math.min(half, high - ARCH.spring - 0.24);
  const outline = new Outline();
  outline.moveTo(-half, high);
  outline.lineTo(-half, ARCH.spring);
  for (let k = 1; k < 18; k++) {
    const angle = Math.PI * (1 - k / 18);
    outline.lineTo(Math.cos(angle) * half, ARCH.spring + Math.sin(angle) * rise);
  }
  outline.lineTo(half, ARCH.spring);
  outline.lineTo(half, high);
  return plate(outline, ARCH.thick);
}

/** A box from `a` to `b`, `wide` across and `high`, its middle on the line. */
function beam(parent: Node, a: Vec3, b: Vec3, wide: number, high: number, material: Material): Mesh {
  const along = b.clone().sub(a);
  const mesh = put(parent, boxWithUV(wide, high, along.length(), 0.7, true), material);
  mesh.position.copy(a).addScaledVector(along, 0.5);
  mesh.quaternion.setFromUnitVectors(new Vec3(0, 0, 1), along.normalize());
  return mesh;
}

/** a turned baluster, its foot at 0 */
const BALUSTER = [[0.034, 0], [0.034, 0.1], [0.018, 0.14], [0.043, 0.32], [0.016, 0.56], [0.032, 0.66], [0.032, 0.8]] as const;

/** A newel: a square post with a moulded cap and a gilt ball, or the lantern of a stair's foot. */
function newel(parent: Node, mats: CastleMats, x: number, y: number, z: number, lit = false): void {
  const side = lit ? 0.26 : 0.14;
  const high = lit ? 1.3 : RAIL.high + 0.12;
  block(parent, side, high, side, x, y, z, mats.timber);
  block(parent, side + 0.07, 0.115, side + 0.07, x, y, z, mats.planks);
  block(parent, side + 0.07, 0.06, side + 0.07, x, y + high, z, mats.planks);
  if (lit) cage(parent, mats, x, y + high + 0.085, z);
  else put(parent, shapes.sphere(0.065, 12, 8), mats.gold, x, y + high + 0.11, z);
}

/** A balustrade from `a` to `b` (on the floor or up a stair's string), its newels between them, not at them. */
function balustrade(parent: Node, mats: CastleMats, a: Vec3, b: Vec3, turned: Geometry): void {
  const along = b.clone().sub(a);
  const flat = Math.hypot(along.x, along.z);
  const lift = (by: number): [Vec3, Vec3] => [a.clone().add(new Vec3(0, by, 0)), b.clone().add(new Vec3(0, by, 0))];
  beam(parent, ...lift(0.045), 0.1, 0.05, mats.planks);
  beam(parent, ...lift(RAIL.high - 0.06), 0.07, 0.06, mats.timber);
  beam(parent, ...lift(RAIL.high), 0.12, 0.06, mats.planks);
  const posts = along.y ? 0 : Math.max(0, Math.ceil(flat / RAIL.newels) - 1);
  for (let k = 1; k <= posts; k++) {
    const at = a.clone().addScaledVector(along, k / (posts + 1));
    newel(parent, mats, at.x, at.y, at.z);
  }
  const count = Math.max(1, Math.round(flat / RAIL.gap));
  for (let k = 0; k < count; k++) {
    const share = (k + 0.5) / count;
    if (posts && Math.abs(((share * (posts + 1)) % 1) - 0.5) > 0.5 - 0.12 / (flat / (posts + 1))) continue;
    const at = a.clone().addScaledVector(along, share);
    put(parent, turned, mats.timber, at.x, at.y + 0.06, at.z);
  }
}

/** A blue runner edged in gold on a floor at `y`, its middle at (x, z). */
export function runner(parent: Node, mats: CastleMats, wide: number, long: number, x: number, y: number, z: number, turned = false): void {
  for (const [more, high, material] of [[0.16, 0.012, mats.gold], [0, 0.018, mats.blue]] as const) {
    // (the blue a little short of its edging's ends)
    const run = more ? long : long - 0.05;
    const size = turned ? [run, wide + more] : [wide + more, run];
    put(parent, shapes.box(size[0], high, size[1]), material, x, y + high / 2, z).castShadow = false;
  }
}

/** One of the two stairs (`side` -1 the west): its steps, its string with the cupboard's door under it, its runner and
 *  rods, and its balustrade between the lantern at its foot and the bridge. */
function stair(parent: Node, mats: CastleMats, side: number, turned: Geometry): void {
  const node = new Node();
  node.name = 'keep stair';
  parent.add(node);
  const middle = (UPPER.edge + HALL.half) / 2;
  for (let k = 1; k <= STAIR.steps; k++) {
    const flared = k <= STAIR.flare.length;
    const from = flared ? stepFrom(k) : UPPER.edge + STRING.thick - 0.02;
    const to = HALL.half + 0.04;
    const front = STAIR.foot - (k - 1) * STAIR.run;
    const deep = STAIR.run + (k < STAIR.steps ? 0.13 : 0.03);
    const top = k * RISE;
    block(node, to - from, RISE + 0.02, deep, side * (from + to) / 2, top - RISE - 0.02, front + 0.03 - deep / 2, mats.trim);
    // (the runner over it: its tread and its riser, a rod in the fold)
    const next = k < STAIR.steps ? 0.03 : 0;
    for (const [more, thick, material] of [[0.14, 0.008, mats.gold], [0, 0.014, mats.blue]] as const) {
      const tread = STAIR.run + thick - next + more * 0.03;
      put(node, shapes.box(1.2 + more, thick, tread), material, side * middle, top + thick / 2, front + 0.03 + thick - tread / 2).castShadow = false;
      put(node, shapes.box(1.2 + more, RISE - 0.004 - more * 0.02, thick), material, side * middle, top - RISE / 2 - 0.002, front + 0.03 + thick / 2).castShadow = false;
    }
    pole(node, new Vec3(side * (middle - 0.72), top - RISE + 0.022, front + 0.052), new Vec3(side * (middle + 0.72), top - RISE + 0.022, front + 0.052),
      0.009, mats.gold, 6).castShadow = false;
  }
  // --- its string, stone to the floor, and what's under it shut at its head ---
  const foot = STAIR.foot - STAIR.flare.length * STAIR.run + 0.06;
  const head = UPPER.bridge[1];
  const line = new Outline();
  line.moveTo(head, 0);
  line.lineTo(foot, 0);
  line.lineTo(foot, edgeAt(foot) + STRING.over);
  line.lineTo(STAIR.foot - (STAIR.steps - 1) * STAIR.run, UPPER.top + STRING.over);
  line.lineTo(head, UPPER.top + STRING.over);
  const string = plate(line, STRING.thick).rotateY(-Math.PI / 2);
  put(node, string, mats.plaster, side * (UPPER.edge + STRING.thick / 2), 0, 0);
  const x = side * (UPPER.edge + STRING.thick / 2);
  const bend = STAIR.foot - (STAIR.steps - 1) * STAIR.run;
  const base = STRING.over + 0.03;
  beam(node, new Vec3(x, edgeAt(foot) + base, foot), new Vec3(x, UPPER.top + base, bend), 0.2, 0.08, mats.trim);
  block(node, HALL.half - UPPER.edge - STRING.thick, UPPER.top - DECK, 0.12, side * (UPPER.edge + STRING.thick + HALL.half) / 2, 0, head + 0.08, mats.plaster);
  const face = new Node();
  face.position.set(side * UPPER.edge, 0, 6.1);
  face.rotation.y = -side * Math.PI / 2;
  node.add(face);
  block(face, 0.98, 2.0, 0.05, 0, 0, 0.01, mats.timber);
  block(face, 0.82, 1.9, 0.05, 0, 0.02, 0.03, mats.planks);
  for (const y of [0.35, 1.5]) block(face, 0.74, 0.07, 0.03, 0.03, y, 0.055, mats.iron);
  put(face, shapes.torus(0.06, 0.012, 6, 14), mats.iron, 0.28, 1.0, 0.065);
  // --- its balustrade ---
  newel(node, mats, x, 2 * RISE, foot + 0.1, true);
  balustrade(node, mats, new Vec3(x, edgeAt(foot) + base + 0.03, foot), new Vec3(x, UPPER.top + base + 0.03, bend), turned);
}

/** The columns under the galleries' edges, each on its base with its capital. */
function columns(parent: Node, mats: CastleMats, obstacles: Obstacle[]): void {
  const { x, z, r } = COLUMNS;
  for (const side of [-1, 1]) {
    for (const at of z) {
      const node = new Node();
      node.name = 'keep column';
      node.position.set(side * x, 0, at);
      parent.add(node);
      block(node, 0.44, 0.14, 0.44, 0, 0, 0, mats.trim);
      drum(node, 0.2, 0.22, 0.08, 0, 0.14, 0, mats.trim, 18);
      drum(node, r - 0.02, r - 0.01, 2.36, 0, 0.22, 0, mats.trim, 18);
      drum(node, 0.215, 0.165, 0.2, 0, 2.58, 0, mats.trim, 18);
      block(node, 0.43, 0.12, 0.43, 0, 2.78, 0, mats.trim);
      obstacles.push({ x: side * x, z: at, r: 0.24, h: ARCH.spring, aloft: false });
    }
  }
}

/** The floors up there, their edges and what bears them. */
function decks(storey: Node, mats: CastleMats): void {
  const { edge, north, bridge: [near, head], top } = UPPER;
  const under = top - DECK;
  const slab = (x0: number, x1: number, z0: number, z1: number): void => {
    block(storey, x1 - x0, DECK, z1 - z0, (x0 + x1) / 2, under, (z0 + z1) / 2, mats.floor);
  };
  slab(-edge, edge, near, head);
  // (the bridge's two faces, an arch from gallery to gallery)
  for (const z of [near + ARCH.thick / 2, head - ARCH.thick / 2]) put(storey, overArch(COLUMNS.x * 2 - ARCH.thick), mats.plaster, 0, 0, z);
  for (const z of [near - 0.03, head + 0.03]) block(storey, edge * 2 - 0.16, DECK + 0.1, 0.1, 0, under - 0.07, z, mats.trim);
  for (let x = -3; x <= 3; x += 1) block(storey, 0.12, 0.16, head - near - ARCH.thick * 2, x, under - 0.16, (near + head) / 2, mats.timber);
  for (const side of [-1, 1]) {
    const seam = HALL.half + 0.02;
    slab(...(side < 0 ? [-seam, -edge] : [edge, seam]) as [number, number], north, head);
    slab(...(side < 0 ? [-INSIDE.x, -seam] : [seam, INSIDE.x]) as [number, number], -INSIDE.z, INSIDE.z);
    block(storey, 0.1, DECK + 0.1, near - north, side * (edge - 0.03), under - 0.07, (near + north) / 2, mats.trim);
    block(storey, HALL.half - edge, DECK + 0.1, 0.1, side * (HALL.half + edge) / 2, under - 0.07, north - 0.03, mats.trim);
    // (the floor's line along the hall's wall, where no gallery is)
    for (const [from, to] of [[-INSIDE.z, north - 0.08], [head + 0.14, INSIDE.z]]) {
      block(storey, 0.1, DECK + 0.1, to - from, side * (HALL.half - 0.02), under - 0.05, (from + to) / 2, mats.trim);
    }
    COLUMNS.z.slice(1).forEach((z, k) => {
      const before = COLUMNS.z[k];
      const arch = put(storey, overArch(z - before), mats.plaster, side * COLUMNS.x, 0, (z + before) / 2);
      arch.rotation.y = Math.PI / 2;
    });
    const inner = COLUMNS.x + ARCH.thick / 2;
    for (let z = north + 0.5; z < head - 0.2; z += 0.95) {
      block(storey, HALL.half - inner, 0.16, 0.12, side * (HALL.half + inner) / 2, under - 0.16, z, mats.timber);
    }
    // (the rooms' joists under them, as below)
    const wide = INSIDE.x - HALL.half - INSIDE.thick;
    for (let z = -10.8; z <= 10.8; z += 1.8) {
      block(storey, wide, 0.22, 0.18, side * (INSIDE.x - wide / 2), under - 0.22, z, mats.timber);
    }
    runner(storey, mats, 1.1, near - north - 0.4, side * 4.95, top, (near + north) / 2);
  }
  runner(storey, mats, 1.2, 11.1, 0, top, (near + head) / 2, true);
}

/** The upper floor's shell: under `group` what always shows, under `storey` what's left out from above. */
export function buildStorey(group: Node, storey: Node, mats: CastleMats, obstacles: Obstacle[]): KeepOff[] {
  const turned = shapes.lathe(BALUSTER.map(([r, y]) => new Vec2(r, y)), 7);
  decks(storey, mats);
  columns(group, mats, obstacles);
  for (const side of [-1, 1]) stair(group, mats, side, turned);
  // --- the balustrades round the open hall ---
  const { edge, north, bridge: [near, head], top } = UPPER;
  const rails = new Node();
  rails.name = 'keep railings';
  storey.add(rails);
  const inset = 0.115;
  const run = (ax: number, az: number, bx: number, bz: number): void =>
    balustrade(rails, mats, new Vec3(ax, top, az), new Vec3(bx, top, bz), turned);
  run(-edge - inset, near + inset, edge + inset, near + inset);
  run(-edge - inset, head - inset, edge + inset, head - inset);
  const wallAt = HALL.half - 0.08;
  for (const side of [-1, 1]) {
    run(side * (edge + inset), north + inset, side * (edge + inset), near + inset);
    run(side * (edge + inset), north + inset, side * wallAt, north + inset);
    for (const [x, z] of [[edge + inset, north + inset], [edge + inset, near + inset], [edge + inset, head - inset], [wallAt, north + inset]]) {
      newel(rails, mats, side * x, top, z);
    }
  }
  walkedPast(rails);
  // --- what keeps a body from their edges, a line each on the floor it's for ---
  const offs: KeepOff[] = [];
  const off = (name: string, x0: number, x1: number, z0: number, z1: number, aloft?: boolean): void => {
    // (from the lower floor up past a head on the upper: an outline's read at a body's heights from the ground up)
    offs.push({ name, aloft, geometry: shapes.box(x1 - x0, HALL.high, z1 - z0),
      at: new Mat4().makeTranslation((x0 + x1) / 2, HALL.high / 2, (z0 + z1) / 2) });
  };
  off('bridge rail', -edge - 0.1, edge + 0.1, near, near + 0.2, true);
  off('bridge rail', -edge - 0.1, edge + 0.1, head - 0.2, head, true);
  for (const side of [-1, 1]) {
    const across = (from: number, to: number): [number, number] => (side < 0 ? [-to, -from] : [from, to]);
    off('gallery rail', ...across(edge, edge + 0.2), north, near + 0.2, true);
    off('gallery end', ...across(edge, HALL.half + 0.3), north, north + 0.2, true);
    off("the stair's side", ...across(edge, edge + STRING.thick), head, STAIR.foot - 0.35);
    off("the stair's head", ...across(edge, HALL.half + 0.3), head, head + 0.12, false);
  }
  return offs;
}
