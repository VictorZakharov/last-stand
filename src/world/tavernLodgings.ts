// What the Ember & Oak's upper floor is furnished with (world/tavernLoft.ts builds the floor and its walls): each
// lodger's room its bed, its washstand under the window with a jug and basin, its curtains and its lamp by the door; the
// two at the back, warm by the chimney, a table to sit at; the corridor its red runner, its lamps and a settle.
// A lamp here is its lantern and its flame alone: the light is one of the room's ten (`LAMPS`).
import { type Light, Mesh, Node } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { HOUSES } from '../data/houses';
import { TAVERN_LOFT } from '../data/houses/tavern';
import { intoWall } from './homeLoft';
import { box, drum, heldCandle, lantern, onWall, rug, stool, stoolSeatOf, tankard, type Build, type Mats, type WallSide } from './rooms';
import { type Cloths, curtains, wavy } from './tavernCloth';
import type { Pictures } from './tavernPictures';
import {
  bedside, boots, desk, drawers, glass, keyBoard, linenChest, lute, pack, pegs, pot, potted, shelf, sideTable, soft, turned,
} from './tavernThings';

const { top, stair, corridor, rooms } = TAVERN_LOFT, [hx, hz] = HOUSES.tavern.half;
/** the ways a piece's back may face (rad): to the back wall, the front, the west, the east */
const TURN = { back: 0, front: Math.PI, west: Math.PI / 2, east: -Math.PI / 2 };
/** the lodgers' blankets, each its wool and the one folded at its foot */
const WOOLS = [['#7d2f22', '#a88a50'], ['#2f4a5e', '#8a3a28'], ['#3f5a34', '#9a7a3c'], ['#6b4a7a', '#4a6a70'], ['#8a5a24', '#3f5a34'],
  ['#2c5a5a', '#8a4a2a']] as const;

/** A stand for a piece on the upper floor at (x, z), its back to `turn`, kept off by a body over `wide` by `deep` m (its
 *  back edge at its own z = 0). */
function placed(b: Build, loft: Node, x: number, z: number, turn: number, wide: number, deep: number): Node {
  const g = new Node();
  g.position.set(x, top, z);
  g.rotation.y = turn;
  loft.add(g);
  const mesh = new Mesh(shapes.box(wide, top + 2, deep).translate(0, 0, deep / 2).rotateY(turn), b.M.panel);
  mesh.position.set(x, (top + 2) / 2, z);
  intoWall(b, mesh, 'keep', true);
  return g;
}

/** A lodger's bed, its head at its back: posts, boards, a straw mattress, a wool blanket turned down, a pillow. */
function lodgersBed(g: Node, M: Mats, cloths: Cloths, wool: readonly string[]): void {
  const x = 0, w = 0.96, z0 = 0.06, z1 = z0 + 1.95, mid = (z0 + z1) / 2;
  for (const s of [-1, 1]) {
    for (const [z, h] of [[z0 + 0.04, 1.0], [z1 - 0.04, 0.62]]) {
      box(g, 0.08, h, 0.08, x + s * (w / 2 - 0.04), 0, z, M.oak);
      drum(g, 0.03, 0.045, 0.05, x + s * (w / 2 - 0.04), h, z, M.oak, 8);
    }
    box(g, 0.05, 0.2, z1 - z0 - 0.1, x + s * (w / 2 - 0.03), 0.24, mid, M.oak);
  }
  for (const [z, from, to] of [[z0 + 0.04, 0.45, 0.9], [z1 - 0.04, 0.24, 0.54]]) box(g, w - 0.1, to - from, 0.04, x, from, z, M.panel);
  const linen = cloths.of('#d9ccb0');
  soft(g, linen, w - 0.1, 0.22, z1 - z0 - 0.14, 0, 0.47, mid);
  soft(g, linen, w - 0.28, 0.16, 0.36, 0, 0.62, z0 + 0.32, 0.45);
  // (the blanket over it, its own weave, down over both sides, turned back on its linen; a second folded at its foot)
  soft(g, cloths.of(wool[0], true), w - 0.02, 0.27, 1.3, 0, 0.47, z1 - 0.74, 0.38, 3.4);
  soft(g, linen, w, 0.285, 0.17, 0, 0.47, z1 - 1.31);
  soft(g, cloths.of(wool[1], true), w - 0.06, 0.1, 0.36, 0, 0.625, z1 - 0.36, 0.34, 4.6);
}

/** A trunk, its rounded lid shut, banded in iron. */
function trunk(g: Node, M: Mats): void {
  const x = 0, z = 0.24;
  box(g, 0.78, 0.32, 0.44, x, 0, z, M.panel);
  const lid = new Mesh(shapes.cylinder(0.22, 0.22, 0.78, 16, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2), M.panel);
  lid.position.set(x, 0.32, z);
  lid.scale.y = 0.62;
  lid.castShadow = lid.receiveShadow = true;
  g.add(lid);
  for (const s of [-0.27, 0.27]) {
    box(g, 0.05, 0.33, 0.46, x + s, 0, z, M.iron);
    const strap = new Mesh(shapes.cylinder(0.23, 0.23, 0.05, 16, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2), M.iron);
    strap.position.set(x + s, 0.32, z);
    strap.scale.y = 0.62;
    g.add(strap);
  }
  box(g, 0.1, 0.12, 0.03, x, 0.24, z + 0.23, M.brass);
}

/** A washstand: a drawer under its top, a splashback, a glazed basin and jug, a towel over its rail. */
function washstand(g: Node, M: Mats, cloths: Cloths): void {
  const w = 0.66, d = 0.42, h = 0.74, glaze = M.wax;
  for (const sx of [-1, 1]) for (const z of [0.04, d - 0.03]) box(g, 0.05, h - 0.03, 0.05, sx * (w / 2 - 0.04), 0, z, M.oak);
  box(g, w, 0.035, d, 0, h - 0.035, d / 2, M.oak);
  box(g, w - 0.08, 0.14, d - 0.06, 0, h - 0.175, d / 2, M.panel);
  box(g, w - 0.18, 0.1, 0.014, 0, h - 0.155, d - 0.02, M.oak);
  drum(g, 0.014, 0.014, 0.024, 0, h - 0.117, d - 0.005, M.brass, 10);
  box(g, w - 0.08, 0.025, d - 0.08, 0, 0.16, d / 2, M.panel);
  box(g, w, 0.09, 0.02, 0, h, 0.012, M.oak);
  turned(g, [[0, 0], [0.075, 0], [0.08, 0.012], [0.14, 0.05], [0.172, 0.095], [0.182, 0.1], [0.178, 0.106], [0.16, 0.095], [0.12, 0.045],
    [0, 0.022]], -0.12, h, d / 2 + 0.02, glaze);
  turned(g, [[0, 0], [0.05, 0], [0.056, 0.01], [0.082, 0.07], [0.078, 0.12], [0.046, 0.175], [0.044, 0.2], [0.058, 0.225], [0.05, 0.222],
    [0.036, 0.195], [0, 0.19]], 0.18, h, d / 2 - 0.03, glaze);
  const ear = new Mesh(shapes.torus(0.05, 0.009, 7, 16, Math.PI * 1.15).rotateZ(-Math.PI / 2 - 0.2), glaze);
  ear.position.set(0.245, h + 0.13, d / 2 - 0.03);
  ear.castShadow = true;
  g.add(ear);
  // (the towel over a rail at its end)
  box(g, 0.018, 0.018, d, -w / 2 - 0.035, h - 0.08, d / 2, M.oak);
  for (const [s, long] of [[-1, 0.36], [1, 0.28]]) {
    const towel = new Mesh(wavy(0.24, long, 0.008).rotateY(Math.PI / 2), cloths.of('#d9ccb0'));
    towel.position.set(-w / 2 - 0.035 + s * 0.013, h - 0.058, d / 2);
    towel.castShadow = towel.receiveShadow = true;
    g.add(towel);
  }
}

/** A lantern on a partition at (x, z), out along `dz`, with its flame and no light of its own. */
function lamp(loft: Node, M: Mats, x: number, z: number, dz: number): void {
  const g = new Node();
  loft.add(g);
  lantern(g, M, x, top + 1.95, z, 0, dz);
  g.traverse((part) => { delete part.userData.light; });
  for (const light of g.children.filter((part) => (part as Light).isLight)) g.remove(light);
}

/** A wardrobe: two panelled doors under a cornice, on bun feet. */
function wardrobe(g: Node, M: Mats): void {
  const w = 1.0, d = 0.46, h = 1.8;
  box(g, w, h - 0.12, d, 0, 0.08, d / 2, M.oak);
  box(g, w + 0.1, 0.07, d + 0.07, 0, h - 0.05, d / 2 + 0.02, M.timber);
  box(g, w + 0.05, 0.08, d + 0.03, 0, 0.06, d / 2 + 0.01, M.timber);
  for (const s of [-1, 1]) {
    box(g, w / 2 - 0.05, h - 0.3, 0.025, s * w / 4, 0.18, d + 0.01, M.panel);
    for (const [y, tall] of [[0.26, 0.55], [0.92, 0.72]]) box(g, w / 2 - 0.2, tall, 0.018, s * w / 4, y, d + 0.028, M.oak);
    const pull = new Mesh(shapes.sphere(0.02, 10, 8), M.brass);
    pull.position.set(s * 0.045, 0.95, d + 0.035);
    g.add(pull);
    for (const z of [0.06, d - 0.05]) drum(g, 0.045, 0.035, 0.07, s * (w / 2 - 0.07), 0, z, M.timber, 10);
  }
}

/** A settle against its back: a boarded seat between arms, a panelled back. */
function settle(g: Node, M: Mats): void {
  const w = 1.15, d = 0.4;
  box(g, w, 0.045, d, 0, 0.42, d / 2, M.oak);
  box(g, w - 0.06, 0.3, 0.03, 0, 0.1, d - 0.05, M.panel);
  box(g, w - 0.04, 0.5, 0.03, 0, 0.465, 0.03, M.panel);
  box(g, w + 0.04, 0.05, 0.06, 0, 0.95, 0.03, M.oak);
  for (const s of [-1, 1]) {
    for (const [z, h] of [[0.03, 0.96], [d - 0.04, 0.68]]) box(g, 0.06, h, 0.06, s * (w / 2 - 0.02), 0, z, M.oak);
    box(g, 0.07, 0.04, d, s * (w / 2 - 0.02), 0.68, d / 2, M.oak);
  }
}

/** A small round table at (x, z) and stools at each of `sides` of it (-1 west, 1 east), sat on facing it. */
function tableFor(b: Build, loft: Node, T: Mats, x: number, z: number, sides: readonly number[]): void {
  const g = new Node();
  g.position.set(x, top, z);
  loft.add(g);
  drum(g, 0.05, 0.06, 0.7, 0, 0, 0, T.timber, 12);
  drum(g, 0.24, 0.28, 0.05, 0, 0, 0, T.timber, 16);
  drum(g, 0.38, 0.37, 0.045, 0, 0.7, 0, T.oak, 28);
  tankard(g, b.M, 0.16, 0.745, 0.05, true);
  heldCandle(g, b.M, -0.1, 0.745, -0.12, 0.13);
  const foot = { x, z, r: 0.36, h: top + 0.75, aloft: true };
  b.obstacles.push(foot);
  for (const s of sides) {
    const at = x + s * 0.68, made = stool(loft, T, at, z), seat = stoolSeatOf(made, at, z);
    made.group.position.y += top;
    for (const o of seat.circles) o.aloft = true;
    b.seats.push({ ...seat, floor: top, circles: [...seat.circles, foot], faces: { x: -s, z: 0 }, near: 0.06 });
  }
}

/** A frame for something small standing on the upper floor at (x, z), its back to `turn`: walked past, nothing kept off. */
function set(loft: Node, x: number, z: number, turn: number): Node {
  const g = new Node();
  g.position.set(x, top, z);
  g.rotation.y = turn;
  loft.add(g);
  return g;
}

/** how far a partition's plaster stands from its line, a hair over it (m) */
const FACE = 0.052;
/** A frame on partition `k`'s face toward `faces` (rad: 0 the front, PI the back, PI / 2 the east), `along` its line. */
function onPartition(tops: Node, k: number, along: number, faces: number, partitionName: (k: number) => string): Node {
  const line = tops.getObjectByName(partitionName(k))!, g = new Node();
  const at = [corridor.back, corridor.front, rooms[0].to, ...rooms.filter((r) => r.side === 'front').map((r) => r.from)][k];
  const [ox, oz] = [Math.sin(faces) * FACE, Math.cos(faces) * FACE];
  g.position.set((k < 2 ? along : at) + ox, top, (k < 2 ? at : along) + oz);
  g.rotation.y = faces;
  line.add(g);
  return g;
}

/** What the upper floor is furnished from: its floor and what stands on it, its partitions' tops, its tables' woods. */
export interface Furnishing {
  b: Build; loft: Node; tops: Node; T: Mats; cloths: Cloths; pictures: Pictures; partitionName: (k: number) => string;
}

/** The upper floor's rooms and corridor furnished, into `loft`, the lamps on its partitions into `tops` and what else
 *  hangs there into each partition's own part of them (`partitionName`); what's on the walls on their own frames. */
export function furnish({ b, loft, tops, T, cloths, pictures, partitionName }: Furnishing): void {
  const { g, M } = b;
  const { back, front, west, east } = TURN;
  const wallAt = (side: 'back' | 'front', x: number, turn = TURN[side]): [number, number, number] => [x, side === 'back' ? -hz : hz, turn];
  const bed = (x: number, side: 'back' | 'front', wool: number): void => {
    lodgersBed(placed(b, loft, ...wallAt(side, x), 1.0, 2.03), M, cloths, WOOLS[wool]);
    pot(set(loft, x, side === 'back' ? -hz : hz, TURN[side]), M, 0.22, 0.9);
  };
  bed(-4.82, 'back', 0); bed(-1.8, 'back', 1); bed(4.82, 'back', 2);
  bed(-2.04, 'front', 3); bed(0.95, 'front', 4); bed(4.82, 'front', 5);
  for (const [x, side] of [[-3.1, 'back'], [3.1, 'back'], [-2.98, 'front'], [-0.1, 'front'], [2.97, 'front']] as const) {
    washstand(placed(b, loft, x, side === 'back' ? -hz + 0.1 : hz - 0.1, TURN[side], 0.74, 0.46), M, cloths);
  }
  for (const [x, side, book] of [[-4.07, 'back', '#6a2a1e'], [-1.08, 'back', '#2e4a3a'], [4.08, 'back', '#2f3f5e'], [4.08, 'front', '#7a5a2a']] as const) {
    bedside(placed(b, loft, ...wallAt(side, x), 0.34, 0.32), M, cloths, book);
  }
  trunk(placed(b, loft, 4.82, -hz + 2.1, 0, 0.82, 0.48), M);
  trunk(placed(b, loft, 4.82, hz - 2.1, Math.PI, 0.82, 0.48), M);
  wardrobe(placed(b, loft, 0.68, -2.45, west, 1.06, 0.52), M);
  tableFor(b, loft, T, -4.1, -1.5, [-1, 1]);
  tableFor(b, loft, T, 4.75, -1.32, [-1]);
  settle(placed(b, loft, hx - 0.06, 0.3, east, 1.2, 0.42), M);
  hangings({ g, tops, M, cloths, pictures, partitionName });
  // --- what each lodger brought ---
  drawers(placed(b, loft, 0.54, -2.4, east, 0.94, 0.45), M, cloths);
  pack(set(loft, -5.34, -2.0 + 0.3, west), M, cloths, '#8a5a24');
  boots(set(loft, 0, 0, 0), M, -1.12, -3.35, 0.3);
  boots(set(loft, 0, 0, 0), M, 4.0, -2.85, -0.5);
  lute(set(loft, 1.95, -hz + 0.02, back), M);
  // (the small room by the stair: clothes folded on a stool in its corner)
  const corner = stool(loft, T, -3.58, 3.68);
  corner.group.position.y += top;
  soft(corner.group, cloths.of('#7d2f22', true), 0.27, 0.07, 0.22, 0, 0.535, 0, 0.3, 5);
  soft(corner.group, cloths.of('#d9ccb0'), 0.24, 0.05, 0.2, 0.01, 0.59, 0, 0.3);
  b.obstacles.push({ x: -3.58, z: 3.68, r: 0.17, h: top + 0.6, aloft: true });
  boots(set(loft, 0, 0, 0), M, -2.72, 2.35, 2.8);
  pack(set(loft, -1.28, hz - 0.02, front), M, cloths, '#2f4a5e');
  boots(set(loft, 0, 0, 0), M, 0.24, 2.6, 3.4);
  desk(placed(b, loft, 1.56, 2.55, west, 0.92, 0.46), M, cloths);
  const seat = stool(loft, T, 1.96, 2.55);
  seat.group.position.y += top;
  boots(set(loft, 0, 0, 0), M, 4.1, 2.6, 2.6);
  // --- the corridor: a table of flowers, the linen, a clipped bay at the stair's head ---
  sideTable(placed(b, loft, 0.45, corridor.back + 0.06, back, 0.72, 0.28), M, cloths);
  linenChest(placed(b, loft, 3.75, corridor.front - 0.08, front, 0.86, 0.32), M, cloths, ['#7d2f22', '#2f4a5e', '#8a5a24']);
  potted(set(loft, -hx + 0.22, corridor.back + 0.05, back), M, cloths);
  b.obstacles.push({ x: -hx + 0.22, z: corridor.back + 0.22, r: 0.17, h: top + 0.9, aloft: true });
  // (the lamps: one by each door inside, two on the corridor's back partition)
  const [inBack, inFront, inHall] = [corridor.back - 0.08, corridor.front + 0.08, corridor.back + 0.08];
  for (const x of [-0.2, 1.1]) lamp(tops, M, x, inBack, -1);
  for (const x of [-2.1, 0.35, 4.3]) lamp(tops, M, x, inFront, 1);
  for (const x of [-1.9, 3.7]) lamp(tops, M, x, inHall, 1);
  const mats = new Node();
  mats.position.y = top;
  loft.add(mats);
  rug(mats, M, (stair.x1 + hx) / 2 + 0.05, 0.3, 8.4, 0.95, ['#6e1c18', '#c09050', '#3a1210'], 93);
  rug(mats, M, -3.2, -2.4, 1.5, 1.0, ['#2c3a2a', '#c09858', '#6a2a1a'], 94);
  rug(mats, M, 3.05, -2.2, 1.5, 1.9, ['#26344a', '#c8a868', '#7a2c20'], 95);
  rug(mats, M, -3.05, 2.55, 0.7, 1.15, ['#4a2c4a', '#d0b070', '#2a3a4a'], 96);
  rug(mats, M, -0.35, 2.5, 0.8, 1.2, ['#6a3a1a', '#d8b878', '#2c4a3a'], 97);
  rug(mats, M, 3.35, 2.4, 1.4, 1.0, ['#1e4444', '#d0b070', '#6e2a1a'], 98);
  for (const window of HOUSES.tavern.windows ?? []) {
    if (window.low < top) continue;
    const dye = { back: '#8a4a2a', front: '#5a6a4a', west: '#7a2a22', east: '#7a2a22' }[window.side as WallSide];
    curtains(onWall(g, 'tavern', window.side), M, cloths.of(dye), window.x, window.low, window.high, window.side === 'back' ? 0.24 : 0.1, window.half);
  }
}

interface Hangings { g: Node; tops: Node; M: Mats; cloths: Cloths; pictures: Pictures; partitionName: (k: number) => string }

/** What hangs on the upper floor's walls and partitions: pictures, pegs, glasses, shelves, the rooms' keys. */
function hangings({ g, tops, M, cloths, pictures, partitionName: name }: Hangings): void {
  const [toBack, toFront, toEast, toWest] = [Math.PI, 0, Math.PI / 2, -Math.PI / 2];
  const on = (k: number, along: number, faces: number): Node => onPartition(tops, k, along, faces, name);
  // (over the beds, on the walls the sleeper's head is to, between the walls' studs, one every 1.15 m from the middle)
  const [behind, before] = [onWall(g, 'tavern', 'back'), onWall(g, 'tavern', 'front')];
  pictures.hang(behind, 'valley', -4.95, top + 1.5, 0.44, 0.34, true);
  pictures.hang(behind, 'sampler', -1.72, top + 1.5, 0.34, 0.34);
  pictures.hang(behind, 'lake', 4.95, top + 1.5, 0.44, 0.34, true);
  pictures.hang(behind, 'chart', 1.88, top + 1.35, 0.46, 0.4);
  pictures.hang(before, 'stag', -4.95, top + 1.5, 0.44, 0.34);
  // the big back room
  pegs(on(0, -3.45, toBack), M, cloths, 0, 1.62, [{ cloak: '#3f5a34' }, { hat: '#4a3424' }, 'satchel']);
  glass(on(2, -2.4, toWest), M, 0, 1.45, 0.19);
  // the other back room
  pegs(on(0, 4.55, toBack), M, cloths, 0, 1.66, [{ cloak: '#6e2430', long: 0.8 }, { hat: '#2c3040' }]);
  shelf(on(2, -1.45, toEast), M, cloths, 0, 1.4, 0.62, 71);
  // the three at the front
  pegs(on(3, 2.05, toEast), M, cloths, 0, 1.62, [{ cloak: '#5a4a7a' }, 'satchel']);
  pictures.hang(on(4, 3.25, toWest), 'poppies', 0, 1.45, 0.34, 0.4);
  shelf(on(4, 2.05, toEast), M, cloths, 0, 1.4, 0.72, 73);
  pictures.hang(on(5, 3.25, toWest), 'tavern', 0, 1.45, 0.4, 0.34);
  pictures.hang(on(5, 2.1, toEast), 'chart', 0, 1.42, 0.5, 0.4);
  pegs(on(1, 4.8, toFront), M, cloths, 0, 1.66, [{ cloak: '#2c5a5a' }, { hat: '#5a3a20' }]);
  // the corridor
  pictures.hang(on(0, 0.45, toFront), 'keeper', 0, 1.62, 0.44, 0.54, true);
  pictures.hang(on(0, -3.45, toFront), 'stag', 0, 1.5, 0.56, 0.42, true);
  pictures.hang(on(0, 4.65, toFront), 'lake', 0, 1.5, 0.5, 0.38, true);
  keyBoard(on(1, -2.05, toBack), M, 0, 1.45);
  pictures.hang(on(1, 0.3, toBack), 'valley', 0, 1.5, 0.56, 0.42, true);
  pictures.hang(on(1, 1.35, toBack), 'poppies', 0, 1.5, 0.38, 0.46, true);
  pictures.hang(on(1, 3.7, toBack), 'tavern', 0, 1.5, 0.5, 0.42, true);
}
