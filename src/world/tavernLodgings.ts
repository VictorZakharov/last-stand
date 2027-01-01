// What the Ember & Oak's upper floor is furnished with (world/tavernLoft.ts builds the floor and its walls): each
// lodger's room its bed, its washstand under the window with a jug and basin, its curtains and its lamp by the door; the
// two at the back, warm by the chimney, a table to sit at; the corridor its red runner, its lamps and a settle.
// A lamp here is its lantern and its flame alone: the light is one of the room's ten (`LAMPS`).
import { type Light, type LitMaterial, Mesh, Node, Outline } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { HOUSES } from '../data/houses';
import { TAVERN_LOFT } from '../data/houses/tavern';
import { intoWall } from './homeLoft';
import { box, drum, heldCandle, keepApart, lantern, onWall, stool, stoolSeatOf, tankard, type Build, type Mats, type WallSide } from './rooms';
import { carpet, DYES, THICK as CARPET } from './tavernCarpets';
import { bedding } from './tavernBedding';
import { bay, glazed, jug } from './tavernFlora';
import { paintsOf, stand } from './tavernSculpt';
import { boots, pack } from './tavernWear';
import { type Cloths, curtains, wavy } from './tavernCloth';
import type { Obstacle } from '../types';
import { HUNG, type Pictures } from './tavernPictures';
import {
  bedside, desk, drawers, glass, keyBoard, linenChest, lute, pegs, shelf, sideTable, soft,
} from './tavernThings';

const { top, stair, corridor, rooms } = TAVERN_LOFT, [hx, hz] = HOUSES.tavern.half;
/** the name of the furniture in the lodgers' rooms, all of it under one node */
export const TAVERN_ROOMS = 'tavern lodgers';
/** Tall furniture on either face of the divider between the rear bedrooms. */
export const TAVERN_CABINET = 'tavern wardrobe and drawers';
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

/** Circles a body is kept off by on the upper floor, one at each of `at`, `r` across: what's sat or lain on, which he's
 *  let through as he sits down (a `placed` box keeps him off it for good). */
function kept(b: Build, at: readonly (readonly [number, number])[], r: number, tall: number): Obstacle[] {
  const circles = at.map(([x, z]): Obstacle => ({ x, z, r, h: top + tall, aloft: true }));
  b.obstacles.push(...circles);
  return circles;
}

/** A lodger's bed at `x` with its head to the `side` wall, lain on as the player's own furniture's beds are
 *  (furniture/game/bedRest.ts: his head to the frame's +x as he faces off it). */
function bedAt(b: Build, loft: Node, M: Mats, cloths: Cloths, x: number, side: 'back' | 'front', from: 1 | -1 | 0, wool: readonly string[]): void {
  const way = side === 'back' ? 1 : -1, wall = -way * hz, g = set(loft, x, wall, TURN[side]);
  lodgersBed(g, M, cloths, wool);
  const circles = kept(b, [0.42, 0.93, 1.46, 2.0].map((d): [number, number] => [x, wall + way * d]), 0.36, 0.95);
  const z = wall + way * BED.middle;
  b.seats.push({ ax: x, az: z, bx: x, bz: z, sit: 0.32, near: 0.21, bed: BED.top, faces: { x: way, z: 0 }, into: from ? (from === way ? 1 : -1) : undefined, circles, meshes: [],
    outline: [{ root: g }], floor: top });
}
/** where along a bed he lies (his hips, from the wall), how high its blanket is under him and how long it is (m): at 2.05
 *  long and 1.08 from the wall the Warrior's head and the brim of a ranger's hat went through its headboard, his heels over its foot (Victor's,
 *  1 Jan 2027: "he should not clip through the wall with head (some beds are shorter I think)") */
const BED = { middle: 1.22, top: 0.625, long: 2.3 };

/** A lodger's bed, its head at its back: posts, boards, a straw mattress, a wool blanket turned down, a pillow. */
function lodgersBed(g: Node, M: Mats, cloths: Cloths, wool: readonly string[]): void {
  const x = 0, w = 0.96, z0 = 0.06, z1 = z0 + BED.long, mid = (z0 + z1) / 2;
  for (const s of [-1, 1]) {
    for (const [z, h] of [[z0 + 0.04, 1.0], [z1 - 0.04, 0.62]]) {
      box(g, 0.08, h, 0.08, x + s * (w / 2 - 0.04), 0, z, M.oak);
      drum(g, 0.03, 0.045, 0.05, x + s * (w / 2 - 0.04), h, z, M.oak, 8);
    }
    box(g, 0.05, 0.2, z1 - z0 - 0.1, x + s * (w / 2 - 0.03), 0.24, mid, M.oak);
  }
  for (const [z, from, to] of [[z0 + 0.05, 0.45, 0.9], [z1 - 0.04, 0.24, 0.54]]) box(g, w - 0.1, to - from, 0.04, x, from, z, M.panel);
  bedding(g, cloths, z0, z1, wool);
}

/** A trunk: boarded sides on a plinth, a barrel lid shut over them on two strap hinges, iron at its corners, a hasp down
 *  over its lock's plate and a handle at each end. */
function trunk(g: Node, M: Mats): void {
  const w = 0.76, d = 0.42, rise = 0.32, foot = 0.045, z = d / 2 + 0.03, crown = 0.13;
  box(g, w + 0.03, foot, d + 0.03, 0, 0, z, M.timber);
  for (let k = 0; k < 3; k++) box(g, w - k * 0.002, rise / 3 - 0.004, d - k * 0.002, 0, foot + (k * rise) / 3, z, M.oak);
  box(g, w - 0.02, rise - 0.01, d - 0.02, 0, foot, z, M.timber);
  const lip = foot + rise;
  /** the lid's section, `out` past its boards: a flat arch from its back edge to its front, down to the chest's lip */
  const arch = (out: number): Outline => {
    const line = new Outline(), half = d / 2 + 0.008 + out;
    line.moveTo(-half, 0);
    for (let k = 0; k <= 14; k++) {
      const a = Math.PI * (1 - k / 14);
      line.lineTo(Math.cos(a) * half, 0.05 + Math.sin(a) * (crown + out));
    }
    line.lineTo(half, 0);
    line.lineTo(-half, 0);
    return line;
  };
  const across = (out: number, long: number, x: number, m: Mats[keyof Mats]): void => {
    const geometry = shapes.extrude(arch(out), { depth: long, bevelEnabled: false }).translate(0, 0, -long / 2).rotateY(Math.PI / 2);
    const mesh = new Mesh(geometry, m);
    mesh.position.set(x, lip + 0.004 - out * 0.4, z);
    mesh.castShadow = mesh.receiveShadow = true;
    g.add(mesh);
  };
  across(0, w + 0.012, 0, M.oak);
  for (const s of [-1, 1]) {
    // (each strap over the lid and on down the chest's front and back, nailed)
    across(0.005, 0.045, s * 0.25, M.iron);
    across(0.004, 0.03, s * (w / 2 - 0.008), M.iron);
    for (const face of [-1, 1]) {
      box(g, 0.045, rise, 0.006, s * 0.25, foot, z + face * (d / 2 + 0.003), M.iron);
      for (const y of [0.08, 0.2, 0.32]) {
        const nail = new Mesh(shapes.sphere(0.008, 8, 5), M.brass);
        nail.position.set(s * 0.25, foot + y - 0.02, z + face * (d / 2 + 0.007));
        g.add(nail);
      }
      box(g, 0.05, 0.07, 0.006, s * (w / 2 - 0.022), foot, z + face * (d / 2 + 0.0035), M.iron);
      box(g, 0.05, 0.07, 0.006, s * (w / 2 - 0.022), lip - 0.075, z + face * (d / 2 + 0.0035), M.iron);
    }
    // (a handle at each end: two eyes and a bail hanging between them)
    const bail = new Mesh(shapes.torus(0.05, 0.007, 8, 18, Math.PI).rotateZ(Math.PI).rotateY(Math.PI / 2), M.iron);
    bail.position.set(s * (w / 2 + 0.014), foot + 0.21, z);
    bail.castShadow = true;
    g.add(bail);
    for (const e of [-1, 1]) box(g, 0.016, 0.026, 0.02, s * (w / 2 + 0.008), foot + 0.2, z + e * 0.05, M.iron);
  }
  const front = z + d / 2;
  // (its lock: an iron plate nailed at its corners, a brass one on it with the keyhole, the lid's hasp down over its staple)
  box(g, 0.124, 0.15, 0.006, 0, lip - 0.166, front + 0.003, M.iron);
  for (const x of [-0.05, 0.05]) for (const y of [-0.153, -0.029]) {
    const nail = new Mesh(shapes.sphere(0.006, 8, 5), M.brass);
    nail.position.set(x, lip + y, front + 0.006);
    g.add(nail);
  }
  box(g, 0.062, 0.058, 0.005, 0, lip - 0.148, front + 0.0085, M.brass);
  for (const [r, long, y] of [[0.0065, 0.004, -0.112], [0.0032, 0.004, -0.124]] as const) {
    const hole = drum(g, r, r, long, 0, 0, 0, M.dark, 10);
    hole.rotation.x = Math.PI / 2;
    hole.position.set(0, lip + y, front + 0.0115);
  }
  box(g, 0.036, 0.115, 0.007, 0, lip - 0.076, front + 0.0135, M.iron);
  const staple = new Mesh(shapes.torus(0.012, 0.0035, 8, 14), M.brass);
  staple.rotation.y = Math.PI / 2;
  staple.position.set(0, lip - 0.055, front + 0.017);
  g.add(staple);
}

/** A washstand: a drawer under its top, a splashback, a glazed basin and jug, a towel over its rail. */
function washstand(g: Node, M: Mats, cloths: Cloths): void {
  const w = 0.66, d = 0.42, h = 0.74;
  for (const sx of [-1, 1]) for (const z of [0.04, d - 0.03]) box(g, 0.05, h - 0.03, 0.05, sx * (w / 2 - 0.04), 0, z, M.oak);
  box(g, w, 0.035, d, 0, h - 0.035, d / 2, M.oak);
  box(g, w - 0.08, 0.14, d - 0.06, 0, h - 0.175, d / 2, M.panel);
  box(g, w - 0.18, 0.1, 0.014, 0, h - 0.155, d - 0.02, M.oak);
  drum(g, 0.014, 0.014, 0.024, 0, h - 0.117, d - 0.005, M.brass, 10);
  box(g, w - 0.08, 0.025, d - 0.08, 0, 0.16, d / 2, M.panel);
  box(g, w, 0.09, 0.02, 0, h, 0.012, M.oak);
  const { glaze } = paintsOf(M);
  stand(g, glazed([[0, 0], [0.075, 0], [0.08, 0.012], [0.14, 0.05], [0.172, 0.095], [0.182, 0.1], [0.178, 0.106], [0.16, 0.095], [0.12, 0.045], [0, 0.022]],
    '#ddd6c4', '#4a6a86', [[0.62, 0.68], [0.76, 0.8]]), glaze, -0.12, h, d / 2 + 0.02);
  jug(g, M, 0.2, h, d / 2 - 0.02, 1.02, -0.5);
  // (the towel over a rail at its end)
  box(g, 0.018, 0.018, d, -w / 2 - 0.035, h - 0.08, d / 2, M.oak);
  for (const s of [-1, 1]) box(g, 0.066, 0.016, 0.016, -w / 2 - 0.002, h - 0.079, d / 2 + s * (d / 2 - 0.02), M.oak);
  for (const [s, long] of [[-1, 0.36], [1, 0.28]]) {
    const towel = new Mesh(wavy(0.24, long, 0.008).rotateY(Math.PI / 2), cloths.of('#d9ccb0'));
    towel.position.set(-w / 2 - 0.035 + s * 0.013, h - 0.058, d / 2);
    towel.castShadow = towel.receiveShadow = true;
    g.add(towel);
  }
}

/** how far a lantern's middle hangs from its partition's (m): its plate flat on the plaster */
const LAMP_OUT = 0.07;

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

/** A window seat, its back under the window's ledge: a boarded seat on a panelled front, arms, a cushion the length of it. */
function settle(g: Node, M: Mats, cushion: LitMaterial): Mesh {
  const w = 1.15, d = 0.42;
  box(g, w, 0.04, d, 0, 0.4, d / 2, M.oak);
  for (let k = 0; k < 4; k++) {
    box(g, w / 4 - 0.05, 0.28, 0.016, (k - 1.5) * (w / 4), 0.09, d - 0.045, M.panel);
    box(g, 0.045, 0.34, 0.03, (k - 1.5) * (w / 4) + w / 8, 0.06, d - 0.045, M.oak);
  }
  box(g, w - 0.04, 0.06, 0.032, 0, 0.03, d - 0.045, M.oak);
  box(g, w - 0.04, 0.24, 0.026, 0, 0.44, 0.02, M.panel);
  box(g, w + 0.03, 0.03, 0.05, 0, 0.67, 0.026, M.oak);
  for (const s of [-1, 1]) {
    for (const [z, h] of [[0.03, 0.67], [d - 0.03, 0.62]]) box(g, 0.055, h, 0.055, s * (w / 2 - 0.02), 0, z, M.oak);
    box(g, 0.075, 0.03, d + 0.01, s * (w / 2 - 0.02), 0.62, d / 2 + 0.01, M.oak);
  }
  return soft(g, cushion, w - 0.13, 0.05, d - 0.07, 0, 0.44, d / 2 + 0.015, 0.4, 5);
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
    stoolAt(b, loft, T, x + s * STOOL_OUT, z, { x: -s, z: 0 }, [foot], STOOL_OUT - foot.r - 0.01);
  }
}
/** how far from its table's middle a stool stands (m) */
const STOOL_OUT = 0.68;

/** A stool of the upper floor at (x, z), sat on facing `faces` (unset, the way he came), its table's circles `over` let
 *  him in, his feet `feet` m before its middle: without them he was to stand where the table is, and couldn't sit
 *  ("Allow to sit on chairs/ stools (upstairs not currently working)"). */
function stoolAt(b: Build, loft: Node, T: Mats, x: number, z: number, faces?: { x: number; z: number }, over: Obstacle[] = [], feet?: number): void {
  const made = stool(loft, T, x, z), seat = stoolSeatOf(made, x, z);
  made.group.position.y += top;
  for (const o of seat.circles) {
    o.aloft = true;
    o.h += top;
  }
  b.obstacles.push(...seat.circles);
  b.seats.push({ ...seat, floor: top, stool: true, circles: [...seat.circles, ...over], faces, near: 0.06, feet });
}

/** A frame for something small standing on the upper floor (or `up` over it, on a carpet) at (x, z), its back to
 *  `turn`: walked past, nothing kept off. */
function set(loft: Node, x: number, z: number, turn: number, up = 0): Node {
  const g = new Node();
  g.position.set(x, top + up, z);
  g.rotation.y = turn;
  loft.add(g);
  return g;
}

/** how far a partition's plaster stands from its line, a hair over it (m) */
const FACE = 0.052;
/** A frame on partition `k`'s face toward `faces` (rad: 0 the front, PI the back, PI / 2 the east), `along` its line. */
function onPartition(tops: Node, k: number, along: number, faces: number, partitionName: (k: number) => string): Node {
  const line = tops.getObjectByName(partitionName(k))!, g = new Node();
  g.name = `${HUNG}partition ${k}`;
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
  // (what stands in the lodgers' rooms, a part of its own: from the hall it isn't drawn, world/tavernLoftLive.ts)
  const inside = new Node();
  inside.name = TAVERN_ROOMS;
  loft.add(inside);
  const wallAt = (side: 'back' | 'front', x: number, turn = TURN[side]): [number, number, number] => [x, side === 'back' ? -hz : hz, turn];
  const beds = [[-4.82, 'back', 1], [-1.84, 'back', 0], [4.82, 'back', -1], [-2.08, 'front', -1], [0.92, 'front', -1], [4.82, 'front', -1]] as const;
  // (each with the way along the back wall its open side is, 0 both)
  beds.forEach(([x, side, from], k) => bedAt(b, inside, M, cloths, x, side, from, WOOLS[k]));
  for (const [x, side] of [[-3.1, 'back'], [3.1, 'back'], [-2.98, 'front'], [-0.33, 'front'], [2.97, 'front']] as const) {
    washstand(placed(b, inside, x, side === 'back' ? -hz + 0.1 : hz - 0.1, TURN[side], 0.74, 0.42), M, cloths);
  }
  for (const [x, side, book] of [[-4.07, 'back', '#6a2a1e'], [-1.08, 'back', '#2e4a3a'], [4.08, 'back', '#2f3f5e'], [4.08, 'front', '#7a5a2a']] as const) {
    bedside(placed(b, inside, ...wallAt(side, x), 0.34, 0.32), M, book);
  }
  // (against the wall beside the chimney, clear all round to be opened: between a bed's foot and the table, squeezed,
  // it was "what the hell is this, either get rid of it, or fix fix it")
  trunk(placed(b, inside, 2.06, -hz, 0, 0.84, 0.5), M);
  const cabinet = new Node();
  cabinet.name = TAVERN_CABINET;
  inside.add(cabinet);
  wardrobe(placed(b, cabinet, 0.68, -2.45, west, 1.06, 0.52), M);
  // (one stool each: the first's toward the outer wall, so he faces the room and its lamp, which was behind his back;
  // the second's can't be, its door swings there, so that room's light is over its table, `LAMPS`)
  tableFor(b, inside, T, -3.72, -1.3, [-1]);
  tableFor(b, inside, T, 4.75, -1.32, [-1]);
  windowSeat(b, loft, M, cloths);
  hangings({ g, tops, M, cloths, pictures, partitionName });
  // --- what each lodger brought ---
  drawers(placed(b, cabinet, 0.54, -2.54, east, 0.94, 0.45), M, cloths);
  pack(set(inside, -5.34, -2.0 + 0.3, west), M, cloths, '#8a5a24');
  boots(set(inside, 0, 0, 0), M, -1.12, -3.35, 0.3);
  boots(set(inside, 0, 0, 0), M, 4.02, -2.85, -0.5, '#2f2622');
  lute(set(inside, hx - 0.02, -1.72, east), M);
  // (the small room by the stair has no stool: in its corner by the washstand it couldn't be got to)
  boots(set(inside, 0, 0, 0, CARPET), M, -2.88, 2.64, 2.8, '#3f2a1c');
  pack(set(inside, -1.28, hz - 0.02, front), M, cloths, '#2f4a5e');
  boots(set(inside, 0, 0, 0), M, 0.24, 2.6, 3.4);
  desk(set(inside, 1.56, 2.65, west), M, cloths);
  const under = kept(b, [[1.8, 2.34], [1.8, 2.65], [1.8, 2.96]], 0.22, 0.75);
  stoolAt(b, inside, T, 2.34, 2.65, { x: -1, z: 0 }, under, 0.3);
  boots(set(inside, 0, 0, 0, CARPET), M, 3.86, 2.74, 2.6, '#6a4a2c');
  keepApart(inside, true);
  // --- the corridor: a table of flowers and the linen ---
  sideTable(placed(b, loft, 0.45, corridor.back + 0.06, back, 0.72, 0.28), M, cloths);
  linenChest(placed(b, loft, 3.75, corridor.front - 0.08, front, 0.86, 0.32), M, cloths, ['#7d2f22', '#2f4a5e', '#8a5a24']);
  // Keep the landing clear. The potted bay stands in the recess beside the wardrobe.
  bay(set(cabinet, 1.02, -3.5, back), M, 0.23);
  keepApart(cabinet, true);
  b.obstacles.push({ x: 1.02, z: -3.5, r: 0.17, h: top + 0.9, aloft: true });
  // (the lamps: one by each door inside, two on the corridor's back partition)
  const [inBack, inFront, inHall] = [corridor.back - LAMP_OUT, corridor.front + LAMP_OUT, corridor.back + LAMP_OUT];
  // (each on the side of its door the leaf never comes: "door goes through lantern")
  const rear = tops.getObjectByName(partitionName(0))!, near = tops.getObjectByName(partitionName(1))!;
  for (const x of [-2.0, 1.0]) lamp(rear, M, x, inBack, -1);
  for (const x of [-2.1, 0.3, 4.62]) lamp(near, M, x, inFront, 1);
  for (const x of [-1.9, 3.7]) lamp(rear, M, x, inHall, 1);
  const mats = new Node();
  mats.position.y = top;
  loft.add(mats);
  carpet(mats, M, (stair.x1 + hx) / 2 - 0.02, 0.3, 8.4, 0.95, DYES.runner, 93, true);
  carpet(mats, M, -3.2, -2.55, 1.5, 1.0, DYES.moss, 94);
  carpet(mats, M, 3.0, -2.35, 1.4, 1.8, DYES.night, 95);
  carpet(mats, M, -3.02, 2.75, 0.7, 1.1, DYES.plum, 96);
  carpet(mats, M, -0.35, 2.7, 0.78, 1.2, DYES.rust, 97);
  carpet(mats, M, 3.38, 2.65, 1.4, 1.0, DYES.teal, 98);
  for (const pane of HOUSES.tavern.windows ?? []) {
    if (pane.low < top) continue;
    const dye = { back: '#8a4a2a', front: '#5a6a4a', west: '#7a2a22', east: '#7a2a22' }[pane.side as WallSide];
    // (the wide front window's end over a bed's head: longer, one hung through the pillow)
    const overBed = pane.side === 'front' && pane.half !== undefined;
    curtains(onWall(g, 'tavern', pane.side), M, cloths.of(dye), pane.x, pane.low, pane.high, overBed ? -0.16 : pane.side === 'back' ? 0.24 : pane.side === 'east' ? -0.03 : 0.1,
      pane.half, pane.side === 'front' && pane.x < 1 ? 0.16 : undefined);
  }
}

/** The corridor's window seat, sat on anywhere along it, facing down the corridor. */
function windowSeat(b: Build, loft: Node, M: Mats, cloths: Cloths): void {
  const x = hx - 0.02, z = 0.3, line = x - 0.24, g = set(loft, x, z, TURN.east);
  const cushion = settle(g, M, cloths.of('#5e2620', true));
  const circles = kept(b, [-0.42, -0.14, 0.14, 0.42].map((d): [number, number] => [x - 0.22, z + d]), 0.22, 0.7);
  b.seats.push({ ax: line, az: z - 0.32, bx: line, bz: z + 0.32, sit: 0, circles, meshes: [cushion], outline: [{ root: g }], floor: top,
    faces: { x: -1, z: 0 }, near: 0.06, stool: true });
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
  pictures.hang(before, 'lady', -4.95, top + 1.5, 0.36, 0.42);
  // the big back room
  pegs(on(0, -3.45, toBack), M, cloths, 0, 1.62, [{ cloak: '#3f5a34' }, { hat: '#4a3424' }, 'satchel']);
  glass(on(2, -2.54, toWest), M, 0, 1.45, 0.19);
  // the other back room
  pegs(on(0, 4.58, toBack), M, cloths, 0, 1.66, [{ cloak: '#6e2430', long: 0.8 }, { hat: '#2c3040' }]);
  shelf(on(2, -1.45, toEast), M, 0, 1.4, 0.62, 71);
  // the three at the front
  pegs(on(3, 3.17, toEast), M, cloths, 0, 1.62, [{ cloak: '#5a4a7a' }, 'satchel']);
  pictures.hang(on(4, 3.25, toWest), 'poppies', 0, 1.45, 0.34, 0.4);
  shelf(on(4, 3.14, toEast), M, 0, 1.4, 0.72, 73);
  pictures.hang(on(5, 3.25, toWest), 'supper', 0, 1.45, 0.4, 0.34);
  // (between its partition's posts at 2.7 and 4.05: at 2.65 the first ran down through the ship, from Victor's review)
  pictures.hang(on(5, 3.37, toEast), 'ship', 0, 1.48, 0.5, 0.4, true);
  pegs(on(1, 4.97, toFront), M, cloths, 0, 1.66, [{ cloak: '#2c5a5a' }, { hat: '#5a3a20' }]);
  // the corridor
  pictures.hang(on(0, 0.45, toFront), 'keeper', 0, 1.62, 0.44, 0.54, true);
  pictures.hang(on(0, -3.45, toFront), 'stag', 0, 1.5, 0.56, 0.42, true);
  pictures.hang(on(0, 4.65, toFront), 'supper', 0, 1.5, 0.5, 0.4, true);
  keyBoard(on(1, -2.05, toBack), M, 0, 1.45);
  pictures.hang(on(1, 0.42, toBack), 'ship', 0, 1.5, 0.56, 0.42, true);
  pictures.hang(on(1, 1.35, toBack), 'poppies', 0, 1.5, 0.38, 0.46, true);
  pictures.hang(on(1, 3.7, toBack), 'mill', 0, 1.5, 0.5, 0.42, true);
}
