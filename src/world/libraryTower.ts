// The library's study tower and gallery inside (from Kenneth: "add the tower too, to match the outside, remake inside for
// Hollis"): the round tower at the room's corner where the house has it (`LIBRARY_TOWER`), walked into through an arch, a
// stair winding up inside it under its ring of windows to the gallery, a floor of books round three walls of the room
// over the cases (`LIBRARY_GALLERY`). Built as the Ember & Oak's upper floor is (world/tavernLoft.ts): the room's two
// floors are `Relief.upper`, its keep-offs a floor's own, its life on the page world/libraryGalleryLive.ts.
import { DoubleSide, Mesh, Node, Outline, Path, Vec3 } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { HOUSES } from '../data/houses';
import { LIBRARY_GALLERY } from '../data/houses/library';
import { archEdge, type Arch, DRESSED, dressedStone, Mason, mortared, type Section, WALLING } from './dressedStone';
import type { Relief } from './ground';
import { beam, cameraCeiling, FLOOR, intoWall, keepOff, railing } from './homeLoft';
import {
  ARCH, doorArch, DOORWAY, EAST, FACE, faceName, faceTurn, GATE, gateX, libraryFloorAt, libraryStepAt, OUT, ROSE, SIDES, spot,
  STEP, STONE, T, WINDING,
} from './libraryTowerPlan';
import { windingStair } from './libraryStair';
import { onePane, pointedWindow } from './pointedWindow';
import { box, drum, keepApart, LANTERN, lantern, onWall, rug, type Build, type Mats } from './rooms';
import type { Wall } from './wall';
import { dressTower } from './libraryDressing';

export const GALLERY_NAME = 'library gallery', GALLERY_DECK = 'library gallery deck';
export const GALLERY_PASSES = "the library's gallery";
const { top, back, side } = LIBRARY_GALLERY, [hx, hz] = HOUSES.library.half;
/** a body is kept off the tower's walls and the gallery's edge this high (m) */
const KEEPS = top + 0.95;
/** how far in from its walls' inner faces a body is kept off them (m) */
const INNER = 0.04;
/** the relief's grid (m): out past the tower */
const RELIEF = { half: 7.4, cell: 0.07 };
/** where the gallery's posts stand (m), clear of the windows, the cases and the Codex, and of the ways into the back's
 *  corners; its sides' front ends rest in the walls, the west's in the tower's (a post there closed the way by the
 *  ladder) and the east's in the front wall (one there stood before a window), and the east's own stands beside the
 *  hearth (before its middle, it hid the fire), a body's room from the desk and from the back's last post both: 5 cm
 *  nearer the desk, no one could walk up to the fire (`lab librarygallery`) */
const POSTS: readonly (readonly [number, number])[] = [
  [-side + 0.3, back], [-1.45, back], [1.45, back], [side - 0.3, back], [side, -1.2],
];

function relief(): Relief {
  const { half, cell } = RELIEF, n = Math.round((2 * half) / cell) + 1, heights = new Float32Array(n * n), upper = new Float32Array(n * n);
  for (let k = 0; k < n * n; k++) {
    const x = (k % n) * cell - half, z = Math.floor(k / n) * cell - half;
    heights[k] = libraryFloorAt(x, z, false);
    upper[k] = libraryFloorAt(x, z, true);
  }
  // (its way up as the walk planner takes it: from the arch round by the west to the way out onto the gallery)
  const mid = (WINDING.post + WINDING.out) / 2 + 0.1, stair: [number, number][] = [];
  const point = (turn: number, out: number): void => {
    const at = spot(turn, out);
    stair.push([at.x, at.z]);
  };
  point(-STEP, mid);
  for (let k = 0; k <= 9; k++) point(WINDING.from + ((WINDING.to - WINDING.from) * k) / 9, mid);
  point(WINDING.to + 0.45, mid);
  stair.push([gateX(), T.z - T.out - 0.7]);
  return { half, cell, n, heights, dais: false, upper: { heights: upper, from: top / 2, top, stair } };
}

/** the stones of a doorway through the tower's wall: its two faces a chamfer in from its arris, and its reveal */
const DOOR_STONES: Section = [[0.17, -0.02], [0.17, 0.04], [0.15, 0.058], [0.035, 0.058], [-0.03, 0], [-0.03, -STONE], [0.035, -STONE - 0.058],
  [0.15, -STONE - 0.058], [0.17, -STONE - 0.04], [0.17, -STONE + 0.02]];
/** what lies behind them, a hair within their faces: dark in their joints */
const DOOR_BACKING: Section = [[0.15, -0.02], [0.15, 0.034], [0.138, 0.052], [0.036, 0.052], [-0.027, -0.002], [-0.027, -STONE + 0.002],
  [0.036, -STONE - 0.052], [0.138, -STONE - 0.052], [0.15, -STONE - 0.034], [0.15, -STONE + 0.02]];
/** a string course round the tower inside, and how high its two stand (m): under the windows' sills, and under the roof */
const COURSE: Section = [[0, -0.02], [0, 0.024], [0.03, 0.05], [0.085, 0.05], [0.12, 0.022], [0.12, -0.02]];
const COURSES = [top + 1.21, T.high - 0.16];
/** the cornice round it in the room, which the ceiling's beams come down on: its section, and its foot (m; the beams'
 *  underside is 0.26 under the ceiling, `shell`). With none a beam ran into the bare wall and its stone broke off there. Its
 *  points from its head down: a block's end is laid as a fan from the first, which must see all the others */
const CORNICE: Section = [[0.128, -0.02], [0.128, 0.092], [0.086, 0.092], [0.07, 0.075], [0.028, 0.03], [0, 0.022], [0, -0.02]];
const CORNICE_FOOT = HOUSES.library.high - 0.26 - 0.13;
/** the foot of the hole the way out onto the gallery is cut by: under the deck, clear of its underside's plane */
const GATE_FOOT = top - 0.074;
/** a shaft up each corner of it, eight-sided, its foot and its head */
const SHAFT = { r: 0.05, foot: 0.085, high: 0.17 };
/** The one beside the way out onto the gallery, stood in the corner its stones run into (its middle in from the corner
 *  along both faces, m): there they went into the next face's blocks, and their cut edge stepped in and out up the wall. */
const NOOK = { r: 0.06, foot: 0.078, high: 0.12, inFrom: 0.045 };
/** the stones round its high windows */
const HIGH_WINDOWS: Arch = { half: 0.29, spring: top + 2.17, lean: 2 }, HIGH_SILL = top + 1.45;
/** The courses its walls are laid in, one on all its faces: a joint over each opening's point and at the gallery's foot,
 *  so each opening's stones cover where the blocks beside them are cut, and one behind the string course's middle and
 *  the cornice's (at the edge of one, a joint was a black slot along it). */
const ROWS = ((): [number, number][] => {
  const breaks = [0, DOORWAY.high + 0.08, GATE_FOOT, COURSES[0] + 0.06, top + GATE.high + 0.08, CORNICE_FOOT + 0.09, T.high];
  return breaks.slice(1).flatMap((to, k) => {
    const from = breaks[k], count = Math.max(1, Math.round((to - from) / 0.36));
    return Array.from({ length: count }, (_, r): [number, number] => [from + ((to - from) * r) / count, from + ((to - from) * (r + 1)) / count]);
  });
})();

/** One face of the tower in a frame of its own (x along it from its middle, facing in, +z): its wall in one piece,
 *  mitred with its neighbours' at its ends, left open at `hole` (its middle, its foot and its arch), if it has one; the
 *  blocks it's laid in, on the room's side too where it's `within` the room; and its string courses, broken by a
 *  doorway's stones. */
function face(g: Node, M: Mats, k: number, within: boolean, hole?: { x: number; low: number; arch: Arch }): Node {
  const frame = new Node(), turn = faceTurn(k), half = FACE / 2, slope = Math.tan(STEP / 2);
  frame.name = faceName(k);
  frame.position.set(T.x + Math.sin(turn) * T.out, 0, T.z + Math.cos(turn) * T.out);
  frame.rotation.y = turn + Math.PI;
  g.add(frame);
  const wall = new Outline(), curve = hole ? archEdge(hole.arch, 12) : [];
  /** the hole's edge, from its foot on the right up over its point and down its left side */
  const round = hole ? [[hole.arch.half, hole.low], ...curve, ...curve.slice(0, -1).reverse().map(([x, y]) => [-x, y]), [-hole.arch.half, hole.low]]
    .map(([x, y]): [number, number] => [hole.x + x, y]) : [];
  const through = (outline: Path, points: [number, number][]): void =>
    points.forEach(([x, y], i) => { if (i) outline.lineTo(x, y); else outline.moveTo(x, y); });
  // (a doorway at the floor is a notch in its foot, any other a hole)
  const notch = hole?.low === 0;
  through(wall, [[half, 0], [half, T.high], [-half, T.high], [-half, 0], ...(notch ? [...round].reverse() : []), [half, 0]]);
  if (hole && !notch) {
    const open = new Path();
    through(open, [...round, round[0]]);
    wall.holes.push(open);
  }
  const stones = shapes.extrude(wall, { depth: STONE, bevelEnabled: false }).translate(0, 0, -STONE), { position, normal, uv } = stones.attributes;
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    // (the stone's courses laid from the wall's own foot, whatever is cut from it)
    const [u, v] = Math.abs(normal.getZ(i)) > 0.5 ? [x, y] : Math.abs(normal.getX(i)) > 0.5 ? [z, y] : [x, z];
    uv.setXY(i, u * 0.5, v * 0.5);
    if (Math.abs(x) > half - 1e-4) position.setX(i, x - Math.sign(x) * z * slope);
  }
  const mesh = new Mesh(mortared(stones), dressedStone(M));
  mesh.castShadow = mesh.receiveShadow = true;
  frame.add(mesh);
  const blocks = new Mason(800 + k, WALLING), open = hole && { ...hole, low: hole.low === HIGH_SILL ? HIGH_SILL - 0.06 : hole.low };
  blocks.courses(half, ROWS, 0, 1, -slope, open);
  if (within) blocks.courses(half + STONE * slope, ROWS, -STONE, -1, slope, open);
  blocks.lay(frame, dressedStone(M)).castShadow = false;
  // (a course broken by a doorway runs in under its stones)
  const mason = new Mason(400 + k), past = hole ? hole.arch.half + 0.15 : 0;
  for (const y of COURSES) {
    const broken = hole && hole.low < y + 0.12 && hole.arch.spring > y - 0.12;
    const along = (t: number) => (d: number, z: number): [number, number, number] => [Math.max(-half + z * slope, Math.min(half - z * slope, t)), y + d, z];
    for (const [from, to] of broken ? [[-half, hole.x - past], [hole.x + past, half]] : [[-half, half]]) {
      if (to - from > 0.03) mason.run(COURSE, from, to, 0.42, along);
    }
  }
  if (within) {
    const wide = half + STONE * slope;
    const along = (t: number) => (d: number, z: number): [number, number, number] => [t * (1 + (z * slope) / wide), CORNICE_FOOT + d, -STONE - z];
    // (its ends a hair short of the mitre, the plane the wall's own end lies in)
    mason.run(CORNICE, -wide + 0.0006, wide - 0.0006, 0.5, along);
  }
  // (the shaft up its corner, its middle a hair in from the corner)
  const { r, foot: footR, high } = k === OUT ? NOOK : SHAFT;
  const [cx, cz] = k === OUT ? [half + NOOK.inFrom, NOOK.inFrom] : [half - 0.02 * Math.sin(STEP / 2), 0.02 * Math.cos(STEP / 2)];
  const eight = (r: number): Section => Array.from({ length: 8 }, (_, i) => [Math.cos(((i + 0.5) / 8) * Math.PI * 2) * r, Math.sin(((i + 0.5) / 8) * Math.PI * 2) * r]);
  const up = (y: number) => (d: number, z: number): [number, number, number] => [cx + d, y, cz + z];
  // (over the lower doorway's stones; the way out's from the landing up)
  const foot = k === ARCH ? COURSES[0] + 0.1 : k === OUT ? top : 0;
  if (k !== ARCH) mason.run(eight(footR), foot, foot + high, high, up, true);
  mason.run(eight(r), k === ARCH ? foot : foot + high, T.high - 0.01, 0.75, up, true);
  mason.lay(frame, dressedStone(M));
  return frame;
}

/** the tower's dressed stone, paler than the room's as the house's is outside */
const PALE = 0xccc0aa;
/** The room's materials with the tower's own stone, pale as the house's is outside: the hearth's, dark with soot, left
 *  the stairwell black. */
function paleStone(M: Mats): Mats {
  const pale = { ...M };
  dressedStone(pale, PALE).name = 'library tower dressed stone';
  return pale;
}

/** The dressed stones of a doorway, both sides of its wall and through it, and on the upper floor the step it stands on. */
function archStones(frame: Node, M: Mats, arch: Arch, foot: number, x: number): void {
  // (their joints near black: the stair's candles, which cast no shadow, lit the ends of the stones from within, and on
  // the room's dim side each joint was a bright line)
  const mason = new Mason(900 + Math.round(foot), DRESSED, 0.04), wide = arch.half + 0.02;
  mason.surround(DOOR_STONES, x, foot, arch, 5, 4, 3);
  const backing = new Mason(910, [0.18, 0.18]);
  backing.backing(DOOR_BACKING, x, foot + 0.008, arch, 12);
  backing.lay(frame, dressedStone(M)).castShadow = false;
  if (foot) for (const s of [-1, 1]) {
    const [from, to] = [x + (s < 0 ? -wide : 0.003), x + (s < 0 ? -0.003 : wide)];
    mason.solid([[from, 0.035], [to, 0.035], [to, -STONE - 0.035], [from, -STONE - 0.035]], foot - 0.05, foot + 0.012);
  }
  mason.lay(frame, dressedStone(M));
}

/** The tower: its faces, windows, roof, stair and landing. */
function tower(b: Build, g: Node): void {
  const { M } = b, gate = doorArch(GATE, top), door = doorArch(DOORWAY);
  for (let k = 0; k < SIDES; k++) {
    const within = k === EAST || k === ARCH || k === OUT;
    // (facing in, a face's own x runs the other way round)
    const alongRoom = k === OUT ? gateX() - T.x : 0;
    const hole = k === ARCH ? { x: 0, low: 0, arch: door } : k === OUT ? { x: alongRoom, low: GATE_FOOT, arch: gate }
      : within ? undefined : { x: 0, low: HIGH_SILL, arch: HIGH_WINDOWS };
    const frame = face(g, M, k, within, hole);
    if (!within) {
      pointedWindow(frame, M, 0, HIGH_SILL, HIGH_WINDOWS);
      b.wall.add(frame, false);
      const way = Math.abs(Math.cos(faceTurn(k))) > 0.5 ? 'z' : 'x';
      b.sides.push({ group: frame, outside: way === 'z' && k !== 5 ? { axis: 'z', way: 1, beyond: T.z + T.out } : { axis: 'x', way: -1, beyond: -(T.x - T.out) } });
    }
    if (k === ARCH) archStones(frame, M, door, 0, 0);
    if (k === OUT) archStones(frame, M, gate, top - 0.01, alongRoom);
    if (k === OUT || k === ARCH) {
      // (as he comes out on the gallery the camera is still in the gate: its stones filled the view)
      const wall = T.z - T.out;
      b.sides.push({ group: frame, gone: true, outside: { axis: 'z', way: 1, beyond: wall - 0.6, and: [
        { axis: 'z', way: -1, beyond: -(wall + 1) }, { axis: 'x', way: -1, beyond: -(T.x + T.out) }, { axis: 'y', way: 1, beyond: top + 0.6 },
      ] } });
    }
  }
  // its roof: boards up to a point, a ring beam at their foot
  const cap = new Node(), corner = 1 / Math.cos(STEP / 2);
  cap.name = 'library tower roof';
  g.add(cap);
  const cone = new Mesh(shapes.cone((T.out + STONE) * corner, 2.1, SIDES, 1, true).rotateY(STEP / 2), M.panel);
  // (seen from within)
  (cone.material = M.panel.clone()).side = DoubleSide;
  cone.position.set(T.x, T.high + 1.05, T.z);
  cap.add(cone);
  b.sides.push({ group: cap, outside: { axis: 'y', way: 1, beyond: HOUSES.library.high - 0.05 } });
  windingStair(b, g);
  keepWithin(b);
}

/** Bodies kept off the tower's walls within the room, their whole thickness (kept off their inner faces alone, a hero
 *  outside stood 26 cm into the stone: `lab roomsolids library`), but where each floor's way goes through them. */
function keepWithin(b: Build): void {
  // (a face's outer side is longer than its inner by this each end, where it meets the next's)
  const mitre = STONE * Math.tan(STEP / 2);
  const rim = (k: number, holes: readonly (readonly [number, number])[], aloft: boolean): void => {
    const turn = faceTurn(k), out = T.out + (STONE - INNER) / 2, edges = [-FACE / 2 - mitre, ...holes.flat(), FACE / 2 + mitre];
    for (let e = 0; e < edges.length; e += 2) {
      const long = edges[e + 1] - edges[e], x = (edges[e] + edges[e + 1]) / 2;
      if (long < 0.02) continue;
      const slab = new Mesh(shapes.box(long, KEEPS, STONE + INNER), b.M.panel);
      slab.position.set(T.x + Math.sin(turn) * out + Math.cos(turn) * x, KEEPS / 2, T.z + Math.cos(turn) * out - Math.sin(turn) * x);
      slab.rotation.y = turn;
      intoWall(b, slab, 'keep', aloft);
    }
  };
  // (`at`'s x runs with the room's for the back face reversed: its turn is half round)
  const gate = -(gateX() - T.x);
  rim(EAST, [], false); rim(EAST, [], true); rim(ARCH, [], true); rim(OUT, [], false);
  rim(ARCH, [[-DOORWAY.half, DOORWAY.half]], false);
  rim(OUT, [[gate - GATE.half, gate + GATE.half]], true);
}

/** The gallery's boards over x0..x1, z0..z1 on joists, met by the arrows' wall but from under it. */
function deck(b: Build, g: Node, x0: number, x1: number, z0: number, z1: number, joistsAlongX: boolean): void {
  const { M } = b, wide = x1 - x0, deep = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  const plane = shapes.plane(wide, deep).rotateX(-Math.PI / 2), { position, uv } = plane.attributes;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, (position.getX(k) + cx + hx) * 0.5, -(position.getZ(k) + cz + hz) * 0.5);
  // (the room's own floorboards: the panels' wood, its grain two metres to a tile, read as corrugated iron)
  const boards = new Mesh(mortared(plane, 1), M.floor);
  boards.name = GALLERY_DECK;
  boards.position.set(cx, top, cz);
  boards.receiveShadow = true;
  g.add(boards);
  const parts = [boards, box(g, wide, FLOOR.boards, deep, cx, top - 0.01 - FLOOR.boards, cz, M.panel)];
  const under = top - 0.01 - FLOOR.boards - 0.12, along = joistsAlongX ? deep : wide;
  for (let at = 0.3; at < along - 0.1; at += FLOOR.joist[2]) {
    parts.push(joistsAlongX ? box(g, wide, 0.12, 0.09, cx, under, z0 + at, M.timber) : box(g, 0.09, 0.12, deep, x0 + at, under, cz, M.timber));
  }
  for (const part of parts) b.wall.add(part, false, 'wall', false, undefined, GALLERY_PASSES);
}

/** the rose's rim, a ring of dressed stones, and its spokes and inner ring, as sections off the wall */
const RIM: Section = [[-0.03, -0.02], [-0.03, 0.03], [0.01, 0.078], [0.115, 0.078], [0.15, 0.045], [0.15, -0.02]];
const SPOKE: Section = [[-0.024, 0], [-0.024, 0.032], [-0.01, 0.052], [0.01, 0.052], [0.024, 0.032], [0.024, 0]];

/** A rose window on a side wall's frame over the gallery, as the house's gables have outside: its glass, its ring of
 *  stones, eight spokes and a boss. */
function rose(wall: Node, M: Mats, y: number, r: number): void {
  const g = new Node();
  g.position.set(0, y, 0);
  wall.add(g);
  const glass = new Mesh(onePane(shapes.circle(r, 28)), M.glass);
  glass.position.z = 0.012;
  g.add(glass);
  const mason = new Mason(1212), at = (turn: number, radius: number) => (d: number, z: number): [number, number, number] =>
    [Math.sin(turn) * (radius + d), Math.cos(turn) * (radius + d), z];
  const hoop = (section: Section, radius: number, stones: number, bends: number): void => {
    const each = (Math.PI * 2) / stones, gap = stones > 1 ? 0.0025 / radius : 0;
    for (let k = 0; k < stones; k++) mason.block(section, Array.from({ length: bends + 1 }, (_, i) => at(k * each + gap + ((each - gap * 2) * i) / bends, radius)));
  };
  hoop(RIM, r, 16, 3);
  // (its spokes from its boss out to the rim, clear of one another at the boss)
  for (let k = 0; k < 8; k++) {
    const turn = (k / 8) * Math.PI * 2, [s, c] = [Math.sin(turn), Math.cos(turn)];
    const along = (t: number) => (d: number, z: number): [number, number, number] => [s * t + c * d, c * t - s * d, z];
    mason.block(SPOKE, [along(0.062), along(r)]);
  }
  hoop(SPOKE.map(([d, z]): [number, number] => [d, z + 0.004]), r * 0.47, 8, 4);
  // (its boss, closed over the spokes' ends: as a ring, what lay behind showed through its middle as a broken black disc)
  const boss: Section = [[-0.068, 0.066], [-0.04, 0.084], [-0.012, 0.074], [0.03, 0.078], [0.055, 0.05], [0.055, 0]];
  hoop(boss, 0.07, 1, 16);
  mason.lay(g, dressedStone(M));
}

/** The gallery round three walls, its posts, rails and rugs. */
function gallery(b: Build, g: Node): void {
  const { M } = b, inner = T.z - T.out, south = inner - STONE / 2, foot = top - 0.01 - FLOOR.boards - 0.12, [bd, bh] = [0.16, 0.2];
  deck(b, g, -hx, hx, -hz, back, true);
  deck(b, g, -hx, -side, back, south, false);
  deck(b, g, side, hx, back, hz, false);
  // (its west side ends in the middle of the tower's stone, not in the plane of either of its faces)
  // (the beam under its edge, its face carved with a bead: the sides' end at the back's, or the two lay in one plane at
  // the corners and flickered from under them, #1795)
  const edges = [[-side, back, side, back], [-side, back, -side, south], [side, back, side, hz]] as const;
  const rails = new Node();
  rails.name = 'library gallery rails';
  for (const [x0, z0, x1, end] of edges) {
    const alongX = z0 === end, cx = (x0 + x1) / 2;
    for (const [wide, high, up, m] of [[bd, bh + 0.12, 0, M.timber], [bd + 0.05, 0.05, 0.04, M.oak]] as const) {
      // (each into the stone a little further than the other)
      const from = z0 + wide / 2 - 0.004, z1 = end - (m === M.oak ? 0.006 : 0);
      if (alongX) box(g, x1 - x0 + wide, high, wide, cx, foot - bh + up, z0, m);
      else box(g, wide - 0.002, high - 0.004, z1 - from, cx, foot - bh + up + 0.002, (from + z1) / 2, m);
    }
    // (the sides' a hair over the back's, whose bars they cross at the corners, and from the back's own corner posts)
    railing(rails, M, x0, z0, x1, end, top + (alongX ? 0 : 0.002), alongX ? 0 : 1);
    keepOff(b, x0, z0, x1, end === south ? inner : end, 'keep', true, "the gallery's edge", KEEPS);
  }
  g.add(rails);
  keepApart(rails, true);
  rails.traverse((part) => { part.userData.noBake = true; });
  // (its posts, a turned column on a plinth with a brace either way; the room's own, seen with the gallery gone)
  for (const [x, z] of POSTS) {
    drum(b.g, 0.075, 0.09, foot - bh - 0.3, x, 0.18, z, M.timber, 14);
    box(b.g, 0.22, 0.18, 0.22, x, 0, z, M.oak);
    box(g, 0.22, 0.12, 0.22, x, foot - bh - 0.12, z, M.timber);
    b.obstacles.push({ x, z, r: 0.12, h: foot - bh, aloft: false });
    const ways: [number, number][] = z === back ? [[-1, 0], [1, 0]] : [[0, -1], [0, 1]];
    for (const [ax, az] of ways) {
      if (Math.abs(x + ax * 0.5) > side + 0.1 || z + az * 0.5 > hz) continue;
      beam(g, new Vec3(x + ax * 0.05, foot - bh - 0.5, z + az * 0.05), new Vec3(x + ax * 0.45, foot - bh + 0.02, z + az * 0.45), 0.08, 0.08, M.timber);
    }
  }
  const mats = new Node();
  mats.position.y = top;
  g.add(mats);
  rug(mats, M, 0, (back - hz) / 2 + 0.2, 7.0, 0.85, ['#6e1c18', '#c09050', '#1e2a40'], 97, 2);
}

/** The tower and the gallery built into the room; `cases` fills the gallery's walls (its group, its floor's height).
 *  Everything already in the room is the lower floor's. Returns the room's two floors, and the ceiling the camera
 *  stays under. */
export function buildLibraryGallery(b: Build, high: number, cases: (g: Node) => void): { relief: Relief; camera: Wall } {
  const { g, M } = b, loft = new Node();
  for (const o of b.obstacles) o.aloft ??= false;
  for (const seat of b.seats) seat.floor ??= 0;
  loft.name = GALLERY_NAME;
  g.add(loft);
  gallery(b, loft);
  cases(loft);
  // (the chimney's breast goes up through it)
  const breast = { half: 1.02, out: hx - 0.26 };
  keepOff(b, breast.out, -breast.half, breast.out, breast.half, 'keep', true, undefined, KEEPS);
  for (const s of [-1, 1]) keepOff(b, breast.out, s * breast.half, hx, s * breast.half, 'keep', true, undefined, KEEPS);
  const pale = { ...b, M: paleStone(M) };
  tower(pale, g);
  // (the east's, outside, is behind the chimney's breast)
  rose(onWall(g, 'library', 'west'), M, ROSE, 0.62);
  // (the tower's lantern, on its post in the open of the stairwell: it lights the foot, the turns and the landing)
  lantern(g, M, T.x + WINDING.post, 3.7, T.z, 1, 0, { ...LANTERN, intensity: 44, reach: 12 });
  // (one in the middle of each outer face, over the step under it)
  dressTower(pale, [1, 2, 3, 4].map((k) => ({ turn: k * STEP, y: libraryStepAt(k * STEP) + 1.5 })));
  b.sides.push({ group: loft, outside: { axis: 'y', way: 1, beyond: Infinity } });
  return { relief: relief(), camera: cameraCeiling(b, high, 'library') };
}
