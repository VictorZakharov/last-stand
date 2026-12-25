// The keep's upper floor (data/castleKeep.ts `UPPER`): the floors of the rooms over the rooms, the galleries along the
// hall on their columns and arches, the bridge that joins them over the tables' end; the stair up to them is greatStair.ts'. The place has two floors
// (`Relief.upper`, world/ground.ts), as the Homestead has with its loft: a body stands on the one his feet are at.
// From above, with the hero under it, what's up there is left out (`Shell.storey`; the stair and the columns stay).
import { Mat4, Mesh, Node, Outline, Vec3, type Geometry, type Material } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { COLUMNS, HALL, INSIDE, UPPER } from '../../data/castleKeep';
import type { Obstacle } from '../../types';
import type { Relief } from '../ground';
import { walkedPast } from '../solids';
import { balustrade, newel, plate, type KeepOff } from './balustrade';
import { LANDING, stairHeight, stairWay } from './greatStair';
import { add, block, drum } from './kit';
import type { CastleMats } from './mats';

/** the galleries' and the rooms' floors' thickness, and the arches under them: their spring and how deep they are (m) */
const DECK = 0.2;
const ARCH = { spring: 2.9, thick: 0.24 };
/** the floor's grid (m) */
const CELL = 0.125;
/** The height of the floor at (x, z), on the upper floor (`up`) or under it: the stair's steps on both. */
export function keepFloorAt(x: number, z: number, up: boolean): number {
  const out = Math.abs(x) + 1e-6;
  const head: number = UPPER.bridge[1];
  if (up) {
    const room = out >= HALL.half;
    const gallery = out >= UPPER.edge && z >= UPPER.north && z <= head;
    const bridge = z >= UPPER.bridge[0] && z <= head;
    if (room || gallery || bridge) return UPPER.top;
  }
  return stairHeight(x, z) ?? 0;
}

/** The keep's floors as relief: the hall's and the rooms', the upper floor over them, the stair on both. */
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
  return {
    half, cell: CELL, n, heights, dais: false,
    // (he's aloft from a step or two over the landing, which is the lower floor's)
    upper: { heights: upper, from: LANDING + 0.5, top: UPPER.top, stair: stairWay(-1), others: [stairWay(1)], landings: [LANDING] },
  };
}

function put(parent: Node, geometry: Geometry, material: Material, x = 0, y = 0, z = 0): Mesh {
  return add(parent, geometry, material, x, y, z);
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

/** A blue runner edged in gold on a floor at `y`, its middle at (x, z). */
export function runner(parent: Node, mats: CastleMats, wide: number, long: number, x: number, y: number, z: number, turned = false): void {
  for (const [more, high, material] of [[0.16, 0.012, mats.gold], [0, 0.018, mats.blue]] as const) {
    // (the blue a little short of its edging's ends)
    const run = more ? long : long - 0.05;
    const size = turned ? [run, wide + more] : [wide + more, run];
    put(parent, shapes.box(size[0], high, size[1]), material, x, y + high / 2, z).castShadow = false;
  }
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
    block(storey, 0.1, DECK + 0.1, near - north - 0.01, side * (edge - 0.03), under - 0.07, (near + north + 0.01) / 2, mats.trim);
    block(storey, HALL.half - edge, DECK + 0.1, 0.1, side * (HALL.half + edge) / 2, under - 0.07, head + 0.03, mats.trim);
    // (the floor's line along the hall's wall, where no gallery is)
    const [from, to] = [head + 0.14, INSIDE.z];
    block(storey, 0.1, DECK + 0.1, to - from, side * (HALL.half - 0.02), under - 0.05, (from + to) / 2, mats.trim);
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
    runner(storey, mats, 1.5, near - north - 0.2, side * 4.9, top, (near + north) / 2 - 0.1);
  }
  runner(storey, mats, 1.2, 11.1, 0, top, (near + head) / 2, true);
}

/** The upper floor's shell: under `group` what always shows, under `storey` what's left out from above. */
export function buildStorey(group: Node, storey: Node, mats: CastleMats, obstacles: Obstacle[]): KeepOff[] {
  decks(storey, mats);
  columns(group, mats, obstacles);
  // --- the balustrades round the open hall ---
  const { edge, north, bridge: [near, head], top } = UPPER;
  const rails = new Node();
  rails.name = 'keep railings';
  storey.add(rails);
  const inset = 0.115;
  const run = (ax: number, az: number, bx: number, bz: number): void =>
    balustrade(rails, mats, new Vec3(ax, top, az), new Vec3(bx, top, bz));
  run(-edge - inset, near + inset, edge + inset, near + inset);
  run(-edge - inset, head - inset, edge + inset, head - inset);
  const wallAt = HALL.half - 0.08;
  for (const side of [-1, 1]) {
    run(side * (edge + inset), north + inset, side * (edge + inset), near + inset);
    run(side * (edge + inset), head - inset, side * wallAt, head - inset);
    for (const [x, z] of [[edge + inset, north + inset], [edge + inset, near + inset], [edge + inset, head - inset], [wallAt, head - inset]]) {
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
    off('gallery end', ...across(edge, HALL.half + 0.3), head - 0.2, head, true);
  }
  return offs;
}
