// The library's study tower and gallery inside (from Kenneth: "add the tower too, to match the outside, remake inside for
// Hollis"): the round tower at the room's corner where the house has it (`LIBRARY_TOWER`), walked into through an arch, a
// stair winding up inside it under its ring of windows to the gallery, a floor of books round three walls of the room
// over the cases (`LIBRARY_GALLERY`). Built as the Ember & Oak's upper floor is (world/tavernLoft.ts): the room's two
// floors are `Relief.upper`, its keep-offs a floor's own, its life on the page world/libraryGalleryLive.ts.
import { DoubleSide, Mesh, Node, Vec3 } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { HOUSES } from '../data/houses';
import { LIBRARY_GALLERY, LIBRARY_TOWER } from '../data/houses/library';
import type { Relief } from './ground';
import { beam, cameraCeiling, FLOOR, intoWall, keepOff, railing } from './homeLoft';
import { outlineOf } from './houseRoof';
import { onePane, pointedWindow } from './pointedWindow';
import { box, drum, keepApart, LANTERN, lantern, onWall, rug, type Build, type Mats } from './rooms';
import type { Wall } from './wall';
import { dressTower } from './libraryDressing';

export const GALLERY_NAME = 'library gallery', GALLERY_DECK = 'library gallery deck';
export const GALLERY_PASSES = "the library's gallery";
/** what the tower's eight faces are named by, each cut away as the eye is past it (`faceTurn`) */
export const faceName = (k: number): string => `library tower face ${k}`;
const T = LIBRARY_TOWER, { top, back, side } = LIBRARY_GALLERY, [hx, hz] = HOUSES.library.half;
const SIDES = 8, STEP = (Math.PI * 2) / SIDES, FACE = 2 * T.out * Math.tan(STEP / 2);
/** which way face `k` looks out (rad about y, 0 toward the front, +z; on toward the east) */
export const faceTurn = (k: number): number => k * STEP;
/** its faces within the room: the east's whole, the arch's to the room's middle, the way out onto the gallery */
const EAST = 2, ARCH = 3, OUT = 4;
/** those three, and how far a face goes each way along itself (m): seen through where one hides the hero */
export const WITHIN = [EAST, ARCH, OUT] as const, FACE_HALF = FACE / 2;
/** the stair: the turn its first step begins at and its last ends at (rad, from the east on toward the front and round by the
 *  west), its steps, its post's radius and how far out its steps reach (m) */
export const WINDING = { from: 0.12, to: (225 / 180) * Math.PI, steps: 15, post: 0.2, out: T.out * 0.97 };
/** the landing at its head goes on to this turn, where a rail and the closet's boards under it stand */
const LANDING = (297 / 180) * Math.PI;
const RISE = top / WINDING.steps, TURN = (WINDING.to - WINDING.from) / WINDING.steps;
const KEEPS = top + 0.95;
/** a wall's thickness, the arch's half width and height, the way out's (m) */
const STONE = 0.3, DOORWAY = { half: 0.78, high: 2.55 }, GATE = { half: 0.62, high: 2.2 };
/** the relief's grid (m): out past the tower */
const RELIEF = { half: 7.4, cell: 0.07 };
/** where the gallery's posts stand (m), clear of the windows, the cases and the Codex, and of the ways into the back's
 *  corners; the west side's front end rests on the tower, a post there closed the way by the ladder */
const POSTS: readonly (readonly [number, number])[] = [
  [-side + 0.3, back], [-1.45, back], [1.45, back], [side - 0.3, back], [side, 0.3], [side, hz - 0.12],
];

/** (x, z)'s turn round the tower's middle (rad, 0 to a whole turn, from the east on toward the front), and how far out. */
function round(x: number, z: number): { turn: number; out: number } {
  const dx = x - T.x, dz = z - T.z, turn = Math.atan2(dz, dx);
  return { turn: turn < 0 ? turn + Math.PI * 2 : turn, out: Math.hypot(dx, dz) };
}
/** the point `out` from the tower's middle at `turn` */
const spot = (turn: number, out: number, y = 0): Vec3 => new Vec3(T.x + Math.cos(turn) * out, y, T.z + Math.sin(turn) * out);
/** whether (x, z) is within the tower's faces, or nearer than `near` to one from outside (m) */
export function inTower(x: number, z: number, near = 0): boolean {
  for (let k = 0; k < SIDES; k++) {
    if ((x - T.x) * Math.sin(faceTurn(k)) + (z - T.z) * Math.cos(faceTurn(k)) > T.out + near) return false;
  }
  return true;
}

/** The height of the floor at (x, z): the gallery's (`up`) or the room's under it, the winding stair's steps on both. */
export function libraryFloorAt(x: number, z: number, up: boolean): number {
  if (!inTower(x, z)) return up ? top : 0;
  const { turn } = round(x, z);
  if (turn < WINDING.from || turn > WINDING.to) return up && turn > Math.PI ? top : 0;
  return Math.min(top, (Math.floor((turn - WINDING.from) / TURN) + 1) * RISE);
}

/** how high the stair's step at `turn` round the tower is (m) */
const libraryStepAt = (turn: number): number => (Math.floor((turn - WINDING.from) / TURN) + 1) * RISE;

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

/** the middle of the way out onto the gallery (x): its face's part within the room */
const gateX = (): number => (-hx + 0.06 + T.x + FACE / 2) / 2;

/** One face of the tower in a frame of its own (x along it from its middle, facing in, +z), its stones broken round
 *  `hole` (its middle, half width, foot and head), if it has one. */
function face(g: Node, M: Mats, k: number, hole?: { x: number; half: number; low: number; high: number }): Node {
  const frame = new Node(), turn = faceTurn(k), wide = FACE + STONE * Math.tan(STEP / 2);
  frame.name = faceName(k);
  frame.position.set(T.x + Math.sin(turn) * T.out, 0, T.z + Math.cos(turn) * T.out);
  frame.rotation.y = turn + Math.PI;
  g.add(frame);
  const put = (x0: number, x1: number, y0: number, y1: number): void => {
    if (x1 - x0 > 0.01 && y1 - y0 > 0.01) box(frame, x1 - x0, y1 - y0, STONE, (x0 + x1) / 2, y0, -STONE / 2, M.stone, false);
  };
  if (!hole) put(-wide / 2, wide / 2, 0, T.high);
  else {
    put(-wide / 2, hole.x - hole.half, 0, T.high);
    put(hole.x + hole.half, wide / 2, 0, T.high);
    put(hole.x - hole.half, hole.x + hole.half, 0, hole.low);
    put(hole.x - hole.half, hole.x + hole.half, hole.high, T.high);
  }
  // (a rib up its corner, its top under the stones' own, and the string courses)
  const rib = box(frame, 0.16, T.high - 0.02, 0.16, FACE / 2, 0, 0.0, M.hearthStone);
  rib.rotation.y = STEP / 2;
  for (const y of [top + 1.28, T.high - 0.16]) box(frame, FACE, 0.12, 0.08, 0, y, 0.04, M.hearthStone);
  return frame;
}

/** The room's materials with the tower's own stone, pale as the house's is outside: the hearth's, dark with soot, left
 *  the stairwell black. */
function paleStone(M: Mats): Mats {
  const stone = M.stone.clone(), dressed = M.hearthStone.clone();
  stone.name = 'library tower stone';
  dressed.name = 'library tower dressed stone';
  stone.color.setRGB(1.5, 1.42, 1.3);
  dressed.color.setRGB(1.25, 1.18, 1.06);
  return { ...M, stone, hearthStone: dressed };
}

/** The tower: its faces, windows, roof, stair and landing. */
function tower(b: Build, g: Node): void {
  const { M } = b, ring = { low: top + 1.45, half: 0.29 }, ringHigh = ring.low + 0.72 + ring.half * Math.sqrt(3);
  const gate = gateX();
  for (let k = 0; k < SIDES; k++) {
    const within = k === EAST || k === ARCH || k === OUT;
    // (facing in, a face's own x runs the other way round)
    const alongRoom = k === OUT ? gate - T.x : 0;
    const frame = k === ARCH ? face(g, M, k, { x: 0, half: DOORWAY.half, low: 0, high: DOORWAY.high })
      : k === OUT ? face(g, M, k, { x: alongRoom, half: GATE.half, low: top - 0.02, high: top + GATE.high })
        : k === EAST ? face(g, M, k) : face(g, M, k, { x: 0, half: ring.half, low: ring.low, high: ringHigh });
    if (!within) {
      pointedWindow(frame, M, 0, ring.low, ringHigh, ring.half);
      b.wall.add(frame, false);
      const way = Math.abs(Math.cos(faceTurn(k))) > 0.5 ? 'z' : 'x';
      b.sides.push({ group: frame, outside: way === 'z' && k !== 5 ? { axis: 'z', way: 1, beyond: T.z + T.out } : { axis: 'x', way: -1, beyond: -(T.x - T.out) } });
    }
    if (k === ARCH) archStones(frame, M, DOORWAY.half, DOORWAY.high, 0);
    if (k === OUT) archStones(frame, M, GATE.half, GATE.high, top, alongRoom);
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
  winding(b, g);
}

/** Dressed stones round a doorway `half` wide each way and `high`, its foot at `y`, both sides of its wall. */
function archStones(frame: Node, M: Mats, half: number, high: number, y: number, x = 0): void {
  const deep = STONE + 0.1, rows = 7;
  for (const s of [-1, 1]) for (let k = 0; k < rows; k++) {
    box(frame, 0.16 + (k & 1) * 0.06, high / rows - 0.008, deep, x + s * (half + 0.05 + (k & 1) * 0.03), y + (k / rows) * high, -STONE / 2, M.hearthStone);
  }
  box(frame, half * 2 + 0.42, 0.2, deep + 0.02, x, y + high, -STONE / 2, M.hearthStone);
  box(frame, 0.2, 0.28, deep + 0.05, x, y + high - 0.01, -STONE / 2, M.hearthStone);
}

/** The winding stair: its post, a wedge of stone a step with a worn oak tread, the landing, its rails. */
function winding(b: Build, g: Node): void {
  const { M } = b, { post, out, steps, from, to } = WINDING;
  drum(g, post, post, T.high, T.x, 0, T.z, M.stone, 20);
  drum(g, post + 0.07, post + 0.1, 0.16, T.x, 0, T.z, M.hearthStone, 20);
  /** a wedge of the stair round from `a` to `c`, from `y0` to `y1` */
  const wedge = (a: number, c: number, y0: number, y1: number, reach: number, material = M.stone): void => {
    const outline: [number, number][] = [[Math.cos(a) * post * 0.8, Math.sin(a) * post * 0.8]];
    for (let k = 0; k <= 3; k++) {
      const turn = a + ((c - a) * k) / 3;
      outline.push([Math.cos(turn) * reach, Math.sin(turn) * reach]);
    }
    outline.push([Math.cos(c) * post * 0.8, Math.sin(c) * post * 0.8], outline[0]);
    const mesh = new Mesh(shapes.extrude(outlineOf(outline), { depth: y1 - y0, bevelEnabled: false }).rotateX(Math.PI / 2), material);
    mesh.position.set(T.x, y1, T.z);
    mesh.castShadow = mesh.receiveShadow = true;
    g.add(mesh);
  };
  for (let k = 0; k < steps; k++) {
    const a = from + k * TURN, y = (k + 1) * RISE;
    wedge(a, a + TURN + 0.05, Math.max(0, y - RISE - 0.16), y - 0.045, out);
    wedge(a - 0.02, a + TURN + 0.03, y - 0.045, y, out, M.oak);
  }
  const quarter = (LANDING - to) / 3;
  for (let k = 0; k < 3; k++) wedge(to + k * quarter, to + (k + 1) * quarter + 0.01, top - 0.16, top, out + 0.05, M.oak);
  // (the closet's boards under the landing's end, the rail over it, and a rope up the wall on iron rings)
  const end = LANDING, inner = spot(end, post), outer = spot(end, T.out);
  const boards = new Node();
  boards.position.set((inner.x + outer.x) / 2, 0, (inner.z + outer.z) / 2);
  boards.rotation.y = -end;
  g.add(boards);
  box(boards, T.out - post, top - 0.16, 0.06, 0, 0, 0, M.panel);
  for (const x of [-0.6, 0, 0.6]) box(boards, 0.07, top - 0.16, 0.1, x, 0, 0, M.timber);
  const rails = new Node();
  rails.name = 'library stair rails';
  g.add(rails);
  railing(rails, M, inner.x, inner.z, outer.x, outer.z, top);
  keepApart(rails, true);
  rails.traverse((part) => { part.userData.noBake = true; });
  for (let k = 0; k < steps; k++) {
    const a = from + (k + 0.5) * TURN, c = a + TURN, y = (k + 1) * RISE + 0.95;
    beam(g, spot(a, out - 0.12, y), spot(c, out - 0.12, y + (k < steps - 1 ? RISE : 0)), 0.035, 0.035, M.leather);
    if (k % 3 === 0) beam(g, spot(a, out - 0.14, y), spot(a, T.out, y), 0.03, 0.03, M.iron);
  }
  keepOff(b, inner.x, inner.z, outer.x, outer.z, 'keep', undefined, undefined, KEEPS);
  // (from the closed side of the closet a body is kept off too: the landing's underside comes low there)
  const tall = new Mesh(shapes.cylinder(post + 0.02, post + 0.02, KEEPS, 12), M.panel);
  tall.position.set(T.x, KEEPS / 2, T.z);
  intoWall(b, tall, 'keep');
  // the walls within the room, and the way out of each floor through them
  const rim = (k: number, holes: readonly (readonly [number, number])[], aloft: boolean): void => {
    const turn = faceTurn(k), at = (x: number): Vec3 => new Vec3(T.x + Math.sin(turn) * T.out + Math.cos(turn) * x, 0, T.z + Math.cos(turn) * T.out - Math.sin(turn) * x);
    const edges = [-FACE / 2, ...holes.flat(), FACE / 2];
    for (let e = 0; e < edges.length; e += 2) {
      const p = at(edges[e]), q = at(edges[e + 1]);
      if (edges[e + 1] - edges[e] > 0.02) keepOff(b, p.x, p.z, q.x, q.z, 'keep', aloft, undefined, KEEPS);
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
  const boards = new Mesh(plane, M.panel);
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

/** A rose window on a side wall's frame over the gallery, as the house's gables have outside: its glass, its ring of
 *  stones, eight spokes and a boss. */
function rose(wall: Node, M: Mats, y: number, r: number): void {
  const g = new Node();
  g.position.set(0, y, 0);
  wall.add(g);
  const glass = new Mesh(onePane(shapes.circle(r, 28)), M.glass);
  glass.position.z = 0.012;
  g.add(glass);
  const stones = 18;
  for (let k = 0; k < stones; k++) {
    const turn = (k / stones) * Math.PI * 2, stone = box(g, (Math.PI * 2 * (r + 0.1)) / stones + 0.02, 0.2, 0.09 + (k & 1) * 0.012, 0, 0, 0, M.hearthStone);
    stone.position.set(Math.sin(turn) * (r + 0.08), Math.cos(turn) * (r + 0.08), 0.045);
    stone.rotation.z = -turn;
  }
  for (let k = 0; k < 4; k++) {
    const spoke = box(g, 0.05, r * 2, 0.04, 0, 0, 0, M.hearthStone);
    spoke.position.set(0, 0, 0.035);
    spoke.rotation.z = (k * Math.PI) / 4;
  }
  for (const [ring, wide] of [[r * 0.45, 0.022], [0.09, 0.05]]) {
    const hoop = new Mesh(shapes.torus(ring, wide, 6, 28), M.hearthStone);
    hoop.position.z = 0.04;
    g.add(hoop);
  }
}

/** The gallery round three walls, its posts, rails and rugs. */
function gallery(b: Build, g: Node): void {
  const { M } = b, south = T.z - T.out, foot = top - 0.01 - FLOOR.boards - 0.12, [bd, bh] = [0.16, 0.2];
  deck(b, g, -hx, hx, -hz, back, true);
  deck(b, g, -hx, -side, back, south, false);
  deck(b, g, side, hx, back, hz, false);
  // (the beam under its edge, its face carved with a bead)
  const edges = [[-side, back, side, back], [-side, back, -side, south], [side, back, side, hz]] as const;
  const rails = new Node();
  rails.name = 'library gallery rails';
  for (const [x0, z0, x1, z1] of edges) {
    const long = Math.hypot(x1 - x0, z1 - z0) + bd, [cx, cz] = [(x0 + x1) / 2, (z0 + z1) / 2], alongX = z0 === z1;
    box(g, alongX ? long : bd, bh + 0.12, alongX ? bd : long, cx, foot - bh, cz, M.timber);
    box(g, alongX ? long : bd + 0.05, 0.05, alongX ? bd + 0.05 : long, cx, foot - bh + 0.04, cz, M.oak);
    railing(rails, M, x0, z0, x1, z1, top);
    keepOff(b, x0, z0, x1, z1, 'keep', true, "the gallery's edge", KEEPS);
  }
  g.add(rails);
  keepApart(rails, true);
  rails.traverse((part) => { part.userData.noBake = true; });
  // (its posts, a turned column on a plinth with a brace either way; the room's own, seen with the gallery gone)
  for (const [x, z] of POSTS) {
    drum(b.g, 0.075, 0.09, foot - bh - 0.3, x, 0.18, z, M.timber, 14);
    box(b.g, 0.26, 0.18, 0.26, x, 0, z, M.oak);
    box(g, 0.24, 0.12, 0.24, x, foot - bh - 0.12, z, M.oak);
    b.obstacles.push({ x, z, r: 0.15, h: foot - bh, aloft: false });
    const ways: [number, number][] = z === back ? [[-1, 0], [1, 0]] : [[0, -1], [0, 1]];
    for (const [ax, az] of ways) {
      if (Math.abs(x + ax * 0.5) > side + 0.1 || z + az * 0.5 > hz) continue;
      beam(g, new Vec3(x + ax * 0.05, foot - bh - 0.5, z + az * 0.05), new Vec3(x + ax * 0.45, foot - bh + 0.02, z + az * 0.45), 0.08, 0.08, M.timber);
    }
  }
  const mats = new Node();
  mats.position.y = top;
  g.add(mats);
  rug(mats, M, 0, (back - hz) / 2 + 0.2, 7.0, 0.85, ['#6e1c18', '#c09050', '#1e2a40'], 97);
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
  tower({ ...b, M: paleStone(M) }, g);
  for (const wall of ['west', 'east'] as const) rose(onWall(g, 'library', wall), M, 4.85, 0.62);
  // (the tower's lantern, on its post in the open of the stairwell: it lights the foot, the turns and the landing)
  lantern(g, M, T.x + WINDING.post, 3.7, T.z, 1, 0, { ...LANTERN, intensity: 44, reach: 12 });
  // (one in the middle of each outer face, over the step under it)
  dressTower(b, [1, 2, 3, 4].map((k) => ({ turn: k * STEP, y: libraryStepAt(k * STEP) + 1.5 })));
  b.sides.push({ group: loft, outside: { axis: 'y', way: 1, beyond: Infinity } });
  return { relief: relief(), camera: cameraCeiling(b, high, 'library') };
}
