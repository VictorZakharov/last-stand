// The keep's upper floor (data/castleKeep.ts `UPPER`): the floors of the rooms over the rooms, the galleries along the
// hall on their columns and arches, the musicians' that joins them over its whole lower end; the stair up to them is greatStair.ts'. The place has two floors
// (`Relief.upper`, world/ground.ts), as the Homestead has with its loft: a body stands on the one his feet are at.
// From above, with the hero under it, what's up there is left out (`Shell.storey`; the stair and the columns stay).
import { COLUMNS, HALL, INSIDE, UPPER } from '../../data/castleKeep';
import { Mat4, Mesh, Node, Outline, Vec3, type Geometry, type Material } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import type { Obstacle } from '../../types';
import type { Relief } from '../ground';
import { walkedPast } from '../solids';
import { balustrade, newel, plate, type KeepOff } from './balustrade';
import { INSET, pitcherShelf, SHELF } from './galleryService';
import { fluted } from './gardenStone';
import { stairHeight, stairWay } from './greatStair';
import { ACROSS } from '../../data/castleRooms';
import { JOISTS } from './hallRoof';
import { board, boss, fine, framed, frieze, roundFrieze, SECTIONS, trim, turned } from './joinery';
import { add, block } from './kit';
import type { CastleMats } from './mats';
import { runnerRug } from './rugs';
import { archLine, carvedRose, moulded, MOULDED } from './stonework';
import { LANDING } from './sweepLine';
import { vessel } from './wares';

/** the galleries' and the rooms' floors' thickness, and the arches under them: their spring and how deep they are (m) */
const DECK = 0.2;
const ARCH = { spring: 2.9, thick: 0.24, moulded: 0.2 };
/** how near the wall between two rooms a joist would lie along it, and is left out (m) */
const BY_WALL = 0.4;
/** the floor's grid (m) */
const CELL = 0.125;
/** The height of the floor at (x, z), on the upper floor (`up`) or under it: the stair's steps on both. */
function keepFloorAt(x: number, z: number, up: boolean): number {
  const out = Math.abs(x) + 1e-6;
  if (up) {
    const room = out >= HALL.half;
    const gallery = out >= UPPER.edge && z >= UPPER.north;
    if (room || gallery || z >= UPPER.bridge[0]) return UPPER.top;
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

/** An arch `wide` from pier to pier: its opening's half width, inside its moulding, and how far it rises. */
function openingOf(wide: number): { open: number; rise: number } {
  const open = wide / 2 - ARCH.moulded;
  return { open, rise: Math.min(open, UPPER.top - DECK - ARCH.spring - 0.26) };
}

/** The wall over an arch `wide` from its spring up to the floor it bears. */
function overArch(wide: number): Geometry {
  const high = UPPER.top - DECK;
  const half = wide / 2;
  const { open, rise } = openingOf(wide);
  const outline = new Outline();
  outline.moveTo(-half, high);
  outline.lineTo(-half, ARCH.spring);
  outline.lineTo(-open, ARCH.spring);
  for (let k = 1; k < 18; k++) {
    const angle = Math.PI * (1 - k / 18);
    outline.lineTo(Math.cos(angle) * open, ARCH.spring + Math.sin(angle) * rise);
  }
  outline.lineTo(open, ARCH.spring);
  outline.lineTo(half, ARCH.spring);
  outline.lineTo(half, high);
  return plate(outline, ARCH.thick);
}

/** An arch with the wall over it, its moulding on either face, a star on each face's keystone. */
function arcade(parent: Node, mats: CastleMats, wide: number, x: number, z: number, turn: number): void {
  const node = framed(parent, x, 0, z, turn);
  put(node, overArch(wide), mats.plaster);
  const { open, rise } = openingOf(wide);
  const line = archLine(open, ARCH.spring, rise);
  const sides = open > 1 ? 20 : 12;
  for (const side of [0, Math.PI]) {
    const face = framed(node, 0, 0, Math.cos(side) * (ARCH.thick / 2), side);
    put(face, moulded(line, MOULDED.arcade, sides), mats.trim).castShadow = false;
    fine(board(face, 0.22, 0.27, 0.085, 0, ARCH.spring + rise - 0.03, 0.0425, mats.trim));
    boss(face, mats, 'star', 0.09, 0, ARCH.spring + rise + 0.105, 0.085, { material: mats.carvedStone });
    // (a rose in the wall over each pier)
    if (open > 1) for (const end of [-1, 1]) carvedRose(face, mats, 0.19, end * (wide / 2 - 0.34), UPPER.top - DECK - 0.34);
  }
}

/** The columns under the galleries' edges, each on its base with its capital. */
function columns(parent: Node, mats: CastleMats, obstacles: Obstacle[]): void {
  const { x, z, r } = COLUMNS;
  // Every shaft and capital has the same profile. Only the placement and
  // the obstacle belong to the individual column.
  const model = new Node();
  model.name = 'keep column';
  board(model, 0.48, 0.14, 0.48, 0, 0, 0, mats.trim, { ease: 0.012 });
  vessel(model, [[0.23, 0.14], [0.238, 0.17], [0.222, 0.2], [0.19, 0.215], [0.188, 0.235], [0.208, 0.255], [0.208, 0.275], [r - 0.012, 0.3],
    [r - 0.004, 1.02], [r + 0.008, 1.03],
    [r + 0.014, 1.055], [r + 0.008, 1.08], [r - 0.03, 1.09], [r - 0.04, 2.44], [r - 0.016, 2.45], [0.192, 2.465], [0.196, 2.49], [0.18, 2.51], [0.176,
      2.68], [0.225, 2.76], [0.232, 2.78]], 0, 0, 0, mats.trim, 18);
  fluted(model, mats, r - 0.002, 1.37, 1.085, 16);
  roundFrieze(model, mats, 'palmette', 0.186, 0.17, 2.515, 20, mats.carvedStone);
  trim(model, SECTIONS.rail, 0.4, 0.4, 0.045, 0.12, 0, 2.78, -0.2, mats.trim, false);
  board(model, 0.42, 0.119, 0.42, 0, 2.7805, 0, mats.trim);
  for (const side of [-1, 1]) {
    for (const at of z) {
      const node = model.clone();
      node.position.set(side * x, 0, at);
      parent.add(node);
      obstacles.push({ x: side * x, z: at, r: 0.24, h: ARCH.spring, aloft: false });
    }
  }
}

/** A binder `wide` across the hall under the musicians' floor at `under`, on a corbel at either arcade, chamfered and studded. */
function binder(parent: Node, mats: CastleMats, wide: number, under: number, z: number): void {
  const node = framed(parent, 0, under, z);
  board(node, wide, 0.3, 0.26, 0, -0.46, 0, mats.beams, { ease: 0.022 });
  for (const face of [0, Math.PI]) frieze(node, mats, 'braid', wide - 1.2, 0.08, 0, -0.31, Math.cos(face) * 0.13, { turn: face });
  for (const side of [-1, 1]) {
    const x = side * (wide / 2 - 0.12);
    board(node, 0.24, 0.12, 0.3, x, -0.58, 0, mats.trim, { ease: 0.012 });
    board(node, 0.16, 0.12, 0.24, x + side * 0.04, -0.7, 0, mats.trim, { ease: 0.012 });
    boss(node, mats, 'rosette', 0.07, x - side * 0.36, -0.31, 0.131);
  }
}

/** The floors up there, their edges and what bears them. */
function* decks(storey: Node, mats: CastleMats): Generator<void> {
  const { edge, north, bridge: [near, head], top } = UPPER;
  const under = top - DECK;
  const slab = (x0: number, x1: number, z0: number, z1: number): void => {
    block(storey, x1 - x0, DECK, z1 - z0, (x0 + x1) / 2, under, (z0 + z1) / 2, mats.floor);
  };
  slab(-edge, edge, near, head);
  const laid = (x: number, z: number, turn: number, wide: number, long: number): void =>
    runnerRug(framed(storey, x, top, z, turn), mats, 0, -long / 2, long / 2, wide);
  // (the musicians' front, an arch from gallery to gallery, and what bears their floor behind it)
  const front = near + ARCH.thick / 2;
  arcade(storey, mats, COLUMNS.x * 2 - ARCH.thick, 0, front, 0);
  block(storey, edge * 2 - 0.16, DECK + 0.1, 0.1, 0, under - 0.07, near - 0.03, mats.trim);
  frieze(storey, mats, 'vine', edge * 2 - 0.3, 0.17, 0, under + 0.08, near - 0.08, { turn: Math.PI, material: mats.carvedStone });
  const inner = COLUMNS.x + ARCH.thick / 2;
  for (const z of COLUMNS.z.filter((at) => at > near + 1)) binder(storey, mats, inner * 2 - ARCH.thick, under, z);
  for (let x = -3; x <= 3; x += 1) block(storey, 0.12, 0.16, head - near - ARCH.thick, x, under - 0.16, (near + ARCH.thick + head) / 2, mats.timber);
  for (const side of [-1, 1]) {
    const seam = HALL.half + 0.02;
    slab(...(side < 0 ? [-seam, -edge] : [edge, seam]) as [number, number], north, head);
    slab(...(side < 0 ? [-INSIDE.x, -seam] : [seam, INSIDE.x]) as [number, number], -INSIDE.z, INSIDE.z);
    block(storey, 0.1, DECK + 0.1, near - north - 0.01, side * (edge - 0.03), under - 0.07, (near + north + 0.01) / 2, mats.trim);
    frieze(storey, mats, 'vine', near - north - 0.1, 0.17, side * (edge - 0.08), under + 0.08, (near + north) / 2, { turn: side * -Math.PI / 2,
      material: mats.carvedStone });
    // (the last bay from its column to the wall)
    for (const [k, z] of [...COLUMNS.z.slice(1), INSIDE.z].entries()) {
      yield;
      const before = COLUMNS.z[k];
      arcade(storey, mats, z - before, side * COLUMNS.x, (z + before) / 2, Math.PI / 2);
    }
    yield;
    for (let z = north + 0.5; z < head - 0.2; z += 0.95) {
      block(storey, HALL.half - inner, 0.16, 0.12, side * (HALL.half + inner) / 2, under - 0.16, z, mats.timber);
    }
    // (the rooms' joists under them, as below)
    const wide = INSIDE.x - HALL.half - INSIDE.thick;
    for (const z of JOISTS.filter((joist) => Object.values(ACROSS).every((wall) => Math.abs(joist - wall) > BY_WALL))) {
      block(storey, wide, 0.22, 0.18, side * (INSIDE.x - wide / 2), under - 0.22, z, mats.beams);
    }
    laid(side * 4.9, (near + north) / 2 - 0.1, 0, 1.5, near - north - 0.2);
  }
  laid(0, near + 1.05, Math.PI / 2, 1.2, 11.1);
}

/** The upper floor's shell: under `group` what always shows, under `storey` what's left out from above. */
export function* buildStorey(group: Node, storey: Node, mats: CastleMats, obstacles: Obstacle[]): Generator<void, KeepOff[]> {
  yield* decks(storey, mats);
  yield;
  columns(group, mats, obstacles);
  yield;
  // --- the balustrades round the open hall ---
  const { edge, north, bridge: [near], top } = UPPER;
  const rails = new Node();
  rails.name = 'keep railings';
  storey.add(rails);
  const inset = INSET;
  const run = (ax: number, az: number, bx: number, bz: number): void =>
    balustrade(rails, mats, new Vec3(ax, top, az), new Vec3(bx, top, bz));
  run(-edge - inset, near + inset, edge + inset, near + inset);
  yield;
  for (const side of [-1, 1]) {
    run(side * (edge + inset), north + inset, side * (edge + inset), near + inset);
    yield;
    // (the stair's rail and the gallery's don't quite meet: one broad post takes both, a drop turned under it)
    const [postX, postZ] = [side * (edge + 0.01), north + 0.1];
    newel(rails, mats, postX, top, postZ, { side: 0.42, high: 1.46 });
    board(rails, 0.42, 0.44, 0.42, postX, top - 0.437, postZ, mats.marble, { ease: 0.01 });
    turned(rails, 'finial', 0.17, 0.3, postX, top - 0.44, postZ, mats.marble, 16).rotation.x = Math.PI;
    newel(rails, mats, side * (edge + inset), top, near + inset);
  }
  pitcherShelf(rails, mats);
  walkedPast(rails);
  // --- what keeps a body from their edges, a line each on the floor it's for ---
  const offs: KeepOff[] = [];
  const off = (name: string, x0: number, x1: number, z0: number, z1: number, aloft?: boolean): void => {
    // (from the lower floor up past a head on the upper: an outline's read at a body's heights from the ground up)
    offs.push({ name, aloft, geometry: shapes.box(x1 - x0, HALL.high, z1 - z0),
      at: new Mat4().makeTranslation((x0 + x1) / 2, HALL.high / 2, (z0 + z1) / 2) });
  };
  off("musicians' rail", -edge - 0.1, edge + 0.1, near, near + 0.2, true);
  off('pitcher shelf', SHELF.x - SHELF.width / 2, SHELF.x + SHELF.width / 2,
    SHELF.z - SHELF.depth / 2, SHELF.z + SHELF.depth / 2, true);
  for (const side of [-1, 1]) {
    const across = (from: number, to: number): [number, number] => (side < 0 ? [-to, -from] : [from, to]);
    off('gallery rail', ...across(edge, edge + 0.2), north, near + 0.2, true);
  }
  return offs;
}
