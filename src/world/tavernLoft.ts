// The Ember & Oak's upper floor (data/houses/tavern.ts `TAVERN_LOFT`; from Kenneth: "needs an interior remodel too, to
// match exterior", "maybe second floor"; from Victor's review of #1692: "I think we need a full second floor here"):
// a floor over the whole room, a stair up the west wall to its landing, a corridor from the west window to the east one
// and the lodgers' five rooms off it (furnished by world/tavernLodgings.ts), each with a window where the house has
// it outside. Built of the Homestead's loft's pieces (world/homeLoft.ts), and as it is a room of two floors
// (`Relief.upper`); its life on the page is world/tavernLoftLive.ts. No light of its own: the room's ten are all there
// are, so seven of those below go up with the hero (`userData.upstairs`), as neither floor is seen from the other
// but down the stair.
import { type Light, Mesh, Node, Outline, Vec3 } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { HOUSES } from '../data/houses';
import { TAVERN_LOFT } from '../data/houses/tavern';
import type { Relief } from './ground';
import { balusters, beam, cameraCeiling, FLOOR, framing, intoWall, keepOff, RAIL, railing } from './homeLoft';
import { box, drum, keepApart, LOFT_UNDER, type Build, type Mats, type WallSide } from './rooms';
import type { Cloths } from './tavernCloth';
import { doorFoot, doorFrame, doorIrons, doorLeaf, doorLine, DOORWAY, FRAME_OUT, leafLine, type Door } from './tavernDoors';
import { furnish } from './tavernLodgings';
import type { Pictures } from './tavernPictures';
import { DIVIDER, type Wall } from './wall';
import { windowLight, type WindowWall } from './windowLight';

export const TAVERN_LOFT_NAME = 'tavern loft';
/** the key its floor's pass test is set by on the page (`Wall.letPass`) */
export const TAVERN_FLOOR_PASSES = "the tavern's upper floor";
/** what each room's door is named by, its number after (`lab tavernloft`) */
export const TAVERN_LEAF = 'tavern door';
/** and its low part's, seen from above */
export const TAVERN_LEAF_FOOT = 'tavern door foot';
/** its partitions from the waist up, with their doors and lamps: left out from above, where they hid the hero */
export const TAVERN_TOPS = 'tavern partitions';
/** what its floor's boards and rugs are named by, which nothing on it opens for (world/tavernLoftLive.ts) */
export const TAVERN_DECK = 'tavern deck';
const { top, stair, corridor, rooms } = TAVERN_LOFT, { head } = stair, [hx, hz] = HOUSES.tavern.half;
const RISE = top / stair.steps, RUN = (stair.foot - head) / stair.steps, MID = (stair.x1 - hx) / 2;
/** the relief's grid (m) */
const RELIEF = { half: 5.6, cell: 0.07 };
/** how high what keeps a body off up there stands (m, from the room's floor) */
const KEEPS = top + 0.95;
/** a partition's thickness and its boarding's height (m); its doorways are `DOORWAY`'s */
export const PARTITION_THICK = 0.1;
const PARTITION = { thick: PARTITION_THICK, board: 0.9 };
/** the partitions, each along x at a z or along z at an x, from one end to the other (m) */
export interface Line { along: 'x' | 'z'; at: number; from: number; to: number }
export const PARTITIONS: readonly Line[] = [
  { along: 'x', at: corridor.back, from: -hx, to: hx }, { along: 'x', at: corridor.front, from: stair.x1, to: hx },
  { along: 'z', at: rooms[0].to, from: -hz, to: corridor.back },
  ...rooms.filter((r) => r.side === 'front').map((r): Line => ({ along: 'z', at: r.from, from: corridor.front, to: hz })),
];
/** the name of the line a body is kept off along a partition */
const PARTITION_LINE = `${DIVIDER} partition`;
/** what the parts of partition `k` (`PARTITIONS`) are named by, below its cut and over it: it's seen through as one while
 *  it stands between the camera and the hero (world/tavernLoftLive.ts) */
export const partitionName = (k: number): string => `tavern partition ${k}`;
/** how high a partition stands from above, where its top is left out: its boarding and the rail on it (m) */
const CUT = PARTITION.board + 0.05;
/** the beams that carry the floor from the back wall to the front, and the post under the first (m), nearer the
 *  hearth than the room's middle: there it stood on the keeper's way round the chess table with his broom */
const GIRDERS = [-1.22, 2.35], POST = { x: -1.22, z: -2.5 };
/** where each wall's framing leaves room (the wall's own x from its middle): its windows and what hangs on it */
const FRAME_CLEAR: Record<WallSide, readonly (readonly [number, number])[]> = {
  back: [[-4.5, -2.5], [-0.6, 1.8], [2.5, 5.0]], front: [[-3.85, -2.5], [-1.2, 0.5], [2.35, 3.6]],
  west: [[-1.2, 0.4], [1.4, 2.6]], east: [[-3.0, 1.2]],
};
/** the room's lights that go up with the hero: where each hangs below (the nearest to it), where it shines from
 *  upstairs, its strength there and its reach (m): one a room, and two along the corridor */
const LAMPS = [
  { below: [-2.63, 1.5], at: [-1.9, 1.75, -1.8], strength: 14, reach: 7 },
  { below: [4.6, 0.6], at: [4.3, 1.75, -2.1], strength: 14, reach: 7 },
  { below: [-3.8, 3.2], at: [-2.45, 1.8, 2.5], strength: 12, reach: 6 },
  { below: [0.2, -0.6], at: [0.1, 1.8, 2.5], strength: 12, reach: 6 },
  { below: [3.8, 3.2], at: [3.6, 1.8, 2.5], strength: 13, reach: 7 },
  { below: [-3.2, -1.6], at: [-1.9, 1.95, 0.35], strength: 12, reach: 7 },
  { below: [4.6, -2.6], at: [3.7, 1.95, 0.35], strength: 12, reach: 7 },
] as const;
/** what a light carries to the page of its place upstairs */
export interface Upstairs { x: number; y: number; z: number; strength: number; reach: number }

/** The height of the floor at (x, z): the upper floor's (`up`) or the room's under it, the stair's steps on both. */
export function tavernFloorAt(x: number, z: number, up: boolean): number {
  if (x > stair.x1 || z <= head) return up ? top : 0;
  return z <= stair.foot ? Math.min(top, Math.ceil((stair.foot - z) / RUN - 1e-6) * RISE) : 0;
}

function relief(): Relief {
  const { half, cell } = RELIEF, n = Math.round((2 * half) / cell) + 1, heights = new Float32Array(n * n), upper = new Float32Array(n * n);
  for (let k = 0; k < n * n; k++) {
    const x = (k % n) * cell - half, z = Math.floor(k / n) * cell - half;
    heights[k] = tavernFloorAt(x, z, false);
    upper[k] = tavernFloorAt(x, z, true);
  }
  return {
    half, cell, n, heights, dais: false,
    // (its way up as the walk planner takes it: before the stair's foot, its first step, its last, past its head)
    upper: { heights: upper, from: top / 2, top, closed: true, stair: [
      [MID, (stair.foot + hz) / 2], [MID, stair.foot - 0.3], [MID, head + 0.3], [MID, (head + corridor.back) / 2],
    ] },
  };
}

/** The stair up the west wall: treads and risers between boarded cheeks, a rail on its open side. */
function flight(g: Node, M: Mats): void {
  const x0 = -hx, x1 = stair.x1, wide = x1 - x0, toTop = (z: number): number => RISE + ((stair.foot - z) * (top - RISE)) / (stair.foot - head - RUN);
  const cheek = new Outline();
  cheek.moveTo(stair.foot, 0); cheek.lineTo(stair.foot, toTop(stair.foot) + 0.08); cheek.lineTo(head, toTop(head) + 0.08);
  cheek.lineTo(head, 0); cheek.lineTo(stair.foot, 0);
  const side = new Mesh(shapes.extrude(cheek, { depth: 0.05, bevelEnabled: false }).rotateY(-Math.PI / 2).translate(x1, 0, 0), M.panel);
  side.castShadow = side.receiveShadow = true;
  g.add(side);
  // (its boarding framed: a stud every so often, a string under the treads' ends)
  for (let z = head + 0.4; z < stair.foot - 0.5; z += 0.62) box(g, 0.03, toTop(z) - 0.12, 0.09, x1 + 0.012, 0, z, M.timber);
  beam(g, new Vec3(x1 + 0.012, toTop(stair.foot) - 0.03, stair.foot), new Vec3(x1 + 0.012, toTop(head) - 0.03, head), 0.035, 0.2, M.oak);
  for (let k = 1; k <= stair.steps; k++) {
    box(g, wide - 0.05, 0.04, RUN + 0.03, (x0 + x1) / 2 - 0.02, k * RISE - 0.04, stair.foot - (k - 0.5) * RUN + 0.015, M.oak);
    box(g, wide - 0.05, RISE - 0.04, 0.02, (x0 + x1) / 2 - 0.02, (k - 1) * RISE, stair.foot - (k - 1) * RUN - 0.01, M.panel);
  }
  box(g, wide - 0.05, top - 0.3, 0.03, (x0 + x1) / 2 - 0.02, 0, head + 0.035, M.panel);
  const x = x1 - 0.025, railAt = (z: number): number => toTop(z) + 0.85, spindles = balusters(g, M, false);
  box(g, 0.11, 1.12, 0.11, x, 0, stair.foot - 0.06, M.timber);
  drum(g, 0.045, 0.055, 0.07, x, 1.12, stair.foot - 0.06, M.timber, 10);
  beam(g, new Vec3(x, railAt(stair.foot - 0.06), stair.foot - 0.06), new Vec3(x, railAt(head), head), RAIL.rail[0], RAIL.rail[1], M.oak);
  for (let k = 2; k <= stair.steps; k++) {
    const z = stair.foot - (k - 0.5) * RUN, from = toTop(z) + 0.08;
    spindles.at(x, from, z, railAt(z) - from);
  }
  spindles.finish();
}

/** Boards laid over x0..x1, z0..z1 of the upper floor, lit through its windows. */
function deck(loft: Node, M: Mats, x0: number, x1: number, z0: number, z1: number, windows: readonly WindowWall[]): Mesh {
  const wide = x1 - x0, deep = z1 - z0;
  const plane = shapes.plane(wide, deep, Math.ceil(wide * 8), Math.ceil(deep * 8)).rotateX(-Math.PI / 2)
    .translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
  const { position, uv } = plane.attributes;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, (position.getX(k) + hx) * 0.5, -(position.getZ(k) + hz) * 0.5);
  windowLight(plane, windows, false);
  const mesh = new Mesh(plane, M.floor);
  mesh.name = TAVERN_DECK;
  mesh.position.y = top;
  mesh.receiveShadow = true;
  loft.add(mesh);
  return mesh;
}

/** The upper floor's windows as its boards see them: their heights from it. */
function windowsUp(): WindowWall[] {
  const walls = [
    { side: 'back', at: new Vec3(0, 0, -hz), turn: 0 }, { side: 'front', at: new Vec3(0, 0, hz), turn: Math.PI },
    { side: 'west', at: new Vec3(-hx, 0, 0), turn: Math.PI / 2 }, { side: 'east', at: new Vec3(hx, 0, 0), turn: -Math.PI / 2 },
  ];
  return walls.map(({ side, at, turn }) => ({
    at, turn,
    windows: (HOUSES.tavern.windows ?? []).filter((w) => w.side === side && w.low >= top)
      .map((w) => ({ x: w.x, half: 0.45, low: w.low - top, high: w.high - top })),
  }));
}

/** A partition along x at `z` from `from` to `to`, a room on its `into` side, each of `doors` hung in it. */
function partitionAlong(b: Build, loft: Node, tops: Node, z: number, from: number, to: number, into: 1 | -1, doors: readonly Door[]): void {
  const { M } = b, { thick } = PARTITION, { half, high: tall, head: lintel } = DOORWAY, over = HOUSES.tavern.high - top;
  const edges = [from, ...doors.flatMap((d) => [d.x - half, d.x + half]), to];
  for (let k = 0; k < edges.length; k += 2) {
    wallPiece(M, loft, tops, edges[k], z, edges[k + 1], z, [k > 0, k + 2 < edges.length]);
    keepOff(b, edges[k], z, edges[k + 1], z, 'keep', true, PARTITION_LINE, KEEPS);
  }
  for (const door of doors) {
    const above = tall + lintel;
    box(tops, half * 2, over - above, thick, door.x, top + above, z, M.plaster, false);
    for (const s of [-1, 1]) box(tops, half * 2, 0.14, 0.04, door.x, top + over - 0.16, z + s * (thick / 2 + 0.02), M.timber);
    // (a stud over each post, from the head up: it covers where the plaster over the door meets the wall's beside it)
    for (const s of [-1, 1]) box(tops, DOORWAY.post, over - above - 0.01, thick + 0.07, door.x + s * (half + DOORWAY.inset), top + above, z, M.timber);
    doorFrame(loft, tops, M, door, z, top, into, thick, CUT);
    doorIrons(tops, M, door, z, top, into, thick);
    const { px, pz, ex, ez } = doorLine(door, door.open, into, thick), hung = doorLeaf(M, door, into);
    const foot = doorFoot(M, door, into, CUT);
    hung.name = `${TAVERN_LEAF} ${door.number}`;
    foot.name = `${TAVERN_LEAF_FOOT} ${door.number}`;
    for (const [part, parent] of [[hung, tops], [foot, loft]]) {
      part.position.set(px, top, z + pz);
      part.rotation.y = into * door.hinge * door.open;
      // A swung leaf can fill the camera while the eye is still on the hero's side of the frame.
      keepApart(part, true);
      parent.add(part);
    }
    // (it opens and shuts on the page: its shadow its own, and a line for it standing open and one shut, one of the two
    // kept off at a time, world/tavernDoorsLive.ts)
    for (const swung of [hung, foot]) swung.traverse((part) => { part.userData.noBake = true; });
    const shut = doorLine(door, 0, into, thick);
    keepOff(b, px, z + pz, ex, z + ez, 'keep', true, leafLine(door.number, true), KEEPS);
    keepOff(b, shut.px, z + shut.pz, shut.ex, z + shut.ez, 'keep', true, leafLine(door.number, false), KEEPS);
  }
}

/** how far an end's post stands past its partition's plaster (m) */
const END_PAST = 0.004;

/** A run of partition from (x0, z0) to (x1, z1), along x or z: plaster between posts, boarded to the waist, no post of
 *  its own at an end where a doorway's stands (`framed`: its first end, its last), its trims short of it: the two posts'
 *  faces lay 5 mm apart in each other, and flickered. */
function wallPiece(M: Mats, loft: Node, tops: Node, x0: number, z0: number, x1: number, z1: number, framed = [false, false]): void {
  const long = Math.hypot(x1 - x0, z1 - z0), alongX = z0 === z1, over = HOUSES.tavern.high - top;
  const { thick, board } = PARTITION;
  const [g, high] = [loft, tops].map((into) => {
    const frame = new Node();
    frame.position.set((x0 + x1) / 2, top, (z0 + z1) / 2);
    if (!alongX) frame.rotation.y = Math.PI / 2;
    into.add(frame);
    return frame;
  });
  box(g, long, board, thick, 0, 0, 0, M.plaster, false);
  box(high, long, over - board, thick, 0, board, 0, M.plaster, false);
  const by = FRAME_OUT - DOORWAY.half, a = -long / 2 + (framed[0] ? by : 0), z = long / 2 - (framed[1] ? by : 0);
  for (const s of [-1, 1]) {
    // (the boards run a hair into the doors' posts, the rail stands on the plaster's face: no two faces in one plane)
    box(g, z - a + 0.004, board - 0.002, 0.02, (a + z) / 2, 0, s * (thick / 2 + 0.01), M.panel);
    box(g, z - a, 0.056, 0.05, (a + z) / 2, board - 0.006, s * (thick / 2 + 0.025), M.timber);
    box(g, z - a, 0.1, 0.035, (a + z) / 2, 0, s * (thick / 2 + 0.019), M.timber);
    box(high, long, 0.14, 0.04, 0, over - 0.16, s * (thick / 2 + 0.02), M.timber);
  }
  const posts = Math.max(1, Math.round(long / 1.3));
  for (let k = 0; k <= posts; k++) {
    if ((k === 0 && framed[0]) || (k === posts && framed[1])) continue;
    // (an end's own post stands past the plaster's end, which it covers)
    const x = (k / posts - 0.5) * (long - 0.1 + END_PAST * 2);
    box(g, 0.1, CUT, thick + 0.07, x, 0, 0, M.timber);
    box(high, 0.1, over - 0.01 - CUT, thick + 0.07, x, CUT, 0, M.timber);
  }
}

/** The room's lights told where they shine from upstairs (`LAMPS`), the nearest to each spot below. */
function lampsUp(g: Node): void {
  g.updateMatrixWorld(true);
  const lights: { light: Light; at: Vec3 }[] = [];
  g.traverse((part) => {
    if ((part as Light).isLight) lights.push({ light: part as Light, at: g.worldToLocal(part.getWorldPosition(new Vec3())) });
  });
  for (const { below: [x, z], at, strength, reach } of LAMPS) {
    const free = lights.filter((l) => !l.light.castShadow && !l.light.userData.upstairs && l.at.y < top);
    const near = free.sort((p, q) => Math.hypot(p.at.x - x, p.at.z - z) - Math.hypot(q.at.x - x, q.at.z - z))[0];
    if (!near) throw new Error(`the tavern has no light to go up from ${x}, ${z}`);
    const up: Upstairs = { x: at[0], y: top + at[1], z: at[2], strength, reach };
    near.light.userData.upstairs = up;
  }
}

/** The upper floor built into the room, `T` its tables' and stools' woods. Everything already in the room is the lower
 *  floor's; returns the room's two floors, and the ceiling the camera stays under. */
export function buildTavernLoft(b: Build, high: number, T: Mats, cloths: Cloths, pictures: Pictures): { relief: Relief; camera: Wall } {
  const { g, M } = b, loft = new Node(), tops = new Node();
  for (const o of b.obstacles) o.aloft ??= false;
  for (const seat of b.seats) seat.floor ??= 0;
  lampsUp(g);
  loft.name = TAVERN_LOFT_NAME;
  tops.name = TAVERN_TOPS;
  g.add(loft, tops);
  // --- its floor on joists across the room, beams under them from back to front, a post under the longest ---
  const windows = windowsUp(), [bd, bh] = FLOOR.beam, foot = top - 0.012 - bh;
  const parts = [deck(loft, M, -hx, hx, -hz, head, windows), deck(loft, M, stair.x1, hx, head, hz, windows)];
  const under = top - 0.01 - FLOOR.boards, wellX = (stair.x1 + hx) / 2, wellWide = hx - stair.x1;
  parts.push(box(loft, hx * 2, FLOOR.boards, head + hz, 0, under, (head - hz) / 2, M.panel));
  parts.push(box(loft, wellWide, FLOOR.boards, hz - head, wellX, under, (head + hz) / 2, M.panel));
  const [jw, jh, apart] = FLOOR.joist;
  for (let z = -hz + 0.3; z < hz - 0.1; z += apart) {
    const past = z > head - bd;
    parts.push(box(loft, past ? wellWide : hx * 2, jh, jw, past ? wellX : 0, under - jh, z, M.timber));
  }
  for (const x of GIRDERS) parts.push(box(loft, bd, bh, hz * 2, x, foot, 0, M.timber));
  parts.push(box(loft, bd, bh, hz - head, stair.x1 + bd / 2, foot, (hz + head) / 2, M.timber));
  parts.push(box(loft, stair.x1 + hx + bd, bh, bd, (stair.x1 + bd - hx) / 2, foot, head - bd / 2, M.timber));
  for (const part of parts) b.wall.add(part, false, 'wall', false, undefined, TAVERN_FLOOR_PASSES);
  // Centre the support under the crossbeam on the stair side of the rail, clear of the long table's aisle.
  for (const [x, z, ways] of [[stair.x1 - bd / 2, head - bd / 2, [[1, 0]]], [POST.x, POST.z, [[0, 1], [0, -1]]]] as const) {
    box(g, FLOOR.post, foot, FLOOR.post, x, 0, z, M.timber);
    box(g, FLOOR.post + 0.08, 0.14, FLOOR.post + 0.08, x, 0, z, M.oak);
    b.obstacles.push({ x, z, r: FLOOR.post * 0.75, h: foot, aloft: false });
    for (const [ax, az] of ways) beam(loft, new Vec3(x + ax * 0.06, foot - 0.42, z + az * 0.06), new Vec3(x + ax * 0.46, foot + 0.02, z + az * 0.46), 0.09, 0.09, M.timber);
  }
  // (a brace from each wall under each beam's end, gone with the floor: left behind, it hung in the air)
  for (const x of GIRDERS) for (const s of [-1, 1]) {
    beam(loft, new Vec3(x, foot - 0.5, s * (hz - 0.04)), new Vec3(x, foot + 0.02, s * (hz - 0.55)), 0.1, 0.1, M.timber);
  }
  flight(g, M);
  // --- the railing round the stair's open side, and what keeps a body off it and from under its head ---
  const rails = new Node();
  rails.name = 'tavern loft railings';
  loft.add(rails);
  railing(rails, M, stair.x1, head, stair.x1, corridor.front, top);
  keepApart(rails, true);
  rails.traverse((part) => { part.userData.noBake = true; });
  keepOff(b, stair.x1, head, stair.x1, hz, 'keep', true, "the tavern stair's side", KEEPS);
  keepOff(b, stair.x1, head, stair.x1, stair.foot, 'keep', false, "the tavern stair's side", KEEPS);
  keepOff(b, -hx, head, stair.x1, head, 'keep', false, undefined, KEEPS);
  // --- the corridor's two partitions, the rooms' between them ---
  PARTITIONS.forEach(({ along, at, from, to }, k) => {
    const [low, up] = [loft, tops].map((into) => {
      const line = new Node();
      line.name = partitionName(k);
      into.add(line);
      return line;
    });
    if (along === 'x') {
      const side = at === corridor.back ? 'back' : 'front';
      const doors = rooms.flatMap((r, n) => (r.side === side ? [{ x: r.door, hinge: r.hinge, open: r.open, number: n + 1 }] : []));
      partitionAlong(b, low, up, at, from, to, side === 'back' ? -1 : 1, doors);
      return;
    }
    wallPiece(M, low, up, at, from, at, to);
    keepOff(b, at, from, at, to, 'keep', true, PARTITION_LINE, KEEPS);
  });
  const chimney = new Mesh(shapes.box(2.0, top + 2, 0.68), M.panel);
  chimney.position.set(0.6, (top + 2) / 2, -hz + 0.34);
  intoWall(b, chimney, 'keep', true);
  furnish({ b, loft, tops, T, cloths, pictures, partitionName });
  // Keep each partition's plaster, boards, doors and fittings in its own batch. Otherwise the worker
  // merges them into the floor and the camera fades an empty group (tavernLoftLive.ts).
  for (const half of [loft, tops]) {
    for (const k of PARTITIONS.keys()) keepApart(half.getObjectByName(partitionName(k))!, true);
  }
  // These tops are read again after batching to place a seated hero.
  for (const seat of b.seats) if (seat.floor) {
    for (const part of seat.meshes) part.traverse(node => { node.userData.keepSeatHeight = true; });
  }
  for (const side of ['back', 'front', 'west', 'east'] as const) framing(g, M, side, high, 'tavern', FRAME_CLEAR);
  b.sides.push({ group: loft, outside: { axis: 'y', way: 1, beyond: Infinity } });
  b.sides.push({ group: tops, outside: { axis: 'y', way: 1, beyond: high - 0.05 } });
  return { relief: relief(), camera: cameraCeiling(b, high, 'tavern', LOFT_UNDER) };
}
