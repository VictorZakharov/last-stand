// The tavern's chess table (Kenneth: "a way to play a board game like chess ... at the tavern at a table, the round one"):
// a board laid on the small round table in the middle of the room, its pieces a Staunton set of their own
// (world/chessPieces.ts), and two of its stools set facing each other across it, white's and black's, the
// third left to whoever watches. The board's squares and frame stand still with the room; the pieces are made as the
// room is built, every kind of each side and a spare queen or two, hidden until a game shows them (built with the room,
// the warm-up compiles them with it: nothing compiles mid-game), and set out from a position (`showPosition`).
// The game itself is the chess screen's (ui/screens/chess), its rules src/chess/rules.ts.
import { Mat4, mergeGeometries, Mesh, Node, Vec3, type Geometry, type Material } from '../engine/api/index.ts';
import type { Obstacle } from '../types';
import { fineMats, slab } from './decorKit';
import { chessPiece } from './chessPieces';
import { keepApart } from './rooms';
import { mergeChildren } from './props';
import { SEAT, seatTopAt, type Seat, type SeatSpot } from './seats';
import type { Colour, Kind, Piece } from '../chess/rules';

/** a square's side (m), the frame's breadth round them, the board's thickness and its squares' over it (the pieces'
 *  bases, 2.1 to 2.5 cm across, fill a little over half a square: world/chessPieces.ts) */
export const BOARD = { sq: 0.046, frame: 0.024, thick: 0.012, inlay: 0.002 } as const;
/** how far a sat player's feet come in under the table from his stool (m), and how far over its middle his hips are */
const SAT = { feet: 0.3, hips: 0.03 } as const;

const NAMES: Record<Kind, string> = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
/** how many of each kind each side has made with the room: a game's own and a queen or two more for promotions (any
 *  other promotion made as it comes: the same materials and shapes as these, nothing new to compile) */
const MADE: Record<Kind, number> = { p: 8, n: 2, b: 2, r: 2, q: 3, k: 1 };

export interface ChessTable {
  /** the room's node the board lies in, turned so its own +z points to white's stool */
  board: Node;
  /** where white and black sit (seats of their own, not the room's: sat facing the board, their feet under the table) */
  seats: Record<Colour, Seat>;
  /** the board's middle and the table top's height (room, m) */
  x: number; z: number; top: number;
  /** the angle round the table white's stool stands at (rad, from +x toward +z) */
  white: number;
}

let table: ChessTable | null = null;
/** the pieces made, by side and kind, and which are shown now */
let pool: Map<string, Node[]> = new Map();
/** the pieces standing drawn as one a wood (`drawSet`), and the square of the one drawn on its own to be outlined (-1:
 *  none). A piece a mesh, its parts a draw a wood, the 32 were 44 draws of the tavern's frame whenever it was seen,
 *  "we also dont know the impact to the scene", Victor's review: as one they're two. */
let set: Mesh[] = [];
let apart = -1;

/** The tavern's chess table, once its room is built. */
export const chessTable = (): ChessTable | null => table;

/** A square's middle on the board's top in the board's own frame: file a-h along -x to +x as white sees it, rank 1
 *  nearest white (+z). */
function squareLocal(sq: number, out: Vec3): Vec3 {
  const file = sq % 8, rank = Math.floor(sq / 8);
  return out.set((file - 3.5) * BOARD.sq, BOARD.thick + BOARD.inlay, (3.5 - rank) * BOARD.sq);
}

/** A square's middle on the board's top in the world. */
export function squareWorld(sq: number, out = new Vec3()): Vec3 {
  if (!table) return out.set(0, 0, 0);
  table.board.updateWorldMatrix(true, false);
  return table.board.localToWorld(squareLocal(sq, out));
}

/** The board's middle in the world, a little over its top. */
export function boardWorld(out = new Vec3()): Vec3 {
  if (!table) return out.set(0, 0, 0);
  table.board.updateWorldMatrix(true, false);
  return table.board.localToWorld(out.set(0, BOARD.thick, 0));
}

/** A colour's side of the board in the world (a unit vector on the floor, from the board out toward its stool). */
export function sideOf(c: Colour): { x: number; z: number } {
  const a = (table?.white ?? 0) + (c === 'w' ? 0 : Math.PI);
  return { x: Math.cos(a), z: Math.sin(a) };
}

/**
 * The board and its pieces laid on the round table at (`x`, `z`) in room `g`, white's stool at angle `white` round it
 * and black's across it (`stools`: their seats as the room has them, for their circles and tops), `tableAt` the table's
 * own circle (let nearer as a player sits at it).
 */
export function buildChessTable(g: Node, x: number, z: number, top: number, white: number,
  stools: Record<Colour, Seat>, tableAt: Obstacle): void {
  const F = fineMats();
  const board = new Node();
  board.name = 'chess board';
  board.position.set(x, top, z);
  // (its +z toward white: the angle round the table from +x, turned to the board's yaw)
  board.rotation.y = Math.PI / 2 - white;
  g.add(board);
  const wide = BOARD.sq * 8 + BOARD.frame * 2;
  // (a rosewood frame round walnut and sand squares: on walnut and sand the ivory and the ebony both stand out)
  slab(board, wide, BOARD.thick, wide, [0, 0, 0], F.rosewood);
  const at = new Vec3();
  for (let sq = 0; sq < 64; sq++) {
    const file = sq % 8, rank = Math.floor(sq / 8);
    squareLocal(sq, at);
    slab(board, BOARD.sq, BOARD.inlay, BOARD.sq, [at.x, BOARD.thick, at.z], (file + rank) % 2 === 0 ? F.walnut : F.sand);
  }
  // (the board casts no shadow: a centimetre and its two-millimetre squares shadowing themselves striped its top as the
  // light moved, the "z-fighting" of Victor's review; it lies flat on the table, its shadow nothing to miss)
  board.traverse((part) => { (part as Mesh).castShadow = false; });
  pool = new Map();
  set = [];
  apart = -1;
  for (const c of ['w', 'b'] as const) for (const k of Object.keys(MADE) as Kind[]) {
    for (let i = 0; i < MADE[k]; i++) takePiece(board, { c, k }, true);
  }
  for (const p of pool.values()) for (const n of p) n.visible = false;
  const seats = {} as Record<Colour, Seat>;
  for (const c of ['w', 'b'] as const) {
    const a = white + (c === 'w' ? 0 : Math.PI);
    const s = stools[c];
    // (facing the board, the table's circle his too: sat, he's let as near it as his hips are)
    seats[c] = { ...s, circles: [...s.circles, tableAt], faces: { x: -Math.cos(a), z: -Math.sin(a) }, near: 0 };
  }
  table = { board, seats, x, z, top, white };
}

/** Where on `c`'s chair a player sits facing the board: his hips over the stool, his feet in under the table. */
export function chessSpot(c: Colour): SeatSpot | null {
  if (!table) return null;
  const seat = table.seats[c], f = seat.faces!;
  const x = seat.ax + f.x * SAT.hips, z = seat.az + f.z * SAT.hips;
  const top = seatTopAt(seat, x, z);
  if (!Number.isFinite(top)) return null;
  return {
    seat, x, z, fx: seat.ax + f.x * SAT.feet, fz: seat.az + f.z * SAT.feet, yaw: Math.atan2(f.x, f.z),
    hip: top + SEAT.hipOver, foot: SAT.feet - SAT.hips,
  };
}

/** A piece of `p`'s kind and side from those made (`fresh`: one more made, the room's build). */
function takePiece(board: Node, p: Piece, fresh = false): Node {
  const key = p.c + p.k;
  const list = pool.get(key) ?? [];
  pool.set(key, list);
  if (!fresh) {
    const free = list.find((n) => !n.userData.used);
    if (free) return free;
  }
  const n = chessPiece(p.k, p.c === 'w');
  n.name = `chess ${p.c === 'w' ? 'white' : 'black'} ${NAMES[p.k]}`;
  // (its parts drawn as one a material, a piece two or three draws; casting no shadow of its own, as small as it is:
  // each in a lamp's shadow maps was a draw a face of them, 32 of them; and it moves: out of the room's merge)
  mergeChildren(n);
  n.traverse((part) => { (part as Mesh).castShadow = false; });
  keepApart(n);
  board.add(n);
  list.push(n);
  return n;
}

/** The pieces set out as `squares` has them (none: every piece put away, the board empty). */
export function showPosition(squares: readonly (Piece | null)[] | null): void {
  if (!table) return;
  for (const list of pool.values()) for (const n of list) { n.userData.used = false; }
  const at = new Vec3();
  if (squares) {
    for (let sq = 0; sq < 64; sq++) {
      const p = squares[sq];
      if (!p) continue;
      const n = takePiece(table.board, p);
      n.userData.used = true;
      squareLocal(sq, at);
      n.position.copy(at);
      // (each piece's front, the bishop's slit, toward the other side; but the knights side on to both stools,
      // looking along their rank to the board's middle, so from either seat the horse's head is seen in profile and
      // not end on: Kenneth's, of the first set, "we need better models for the chess pieces")
      n.rotation.y = p.k === 'n' ? (at.x < 0 ? Math.PI / 2 : -Math.PI / 2) : p.c === 'w' ? Math.PI : 0;
    }
  }
  drawSet();
}

/** Whether piece `n`, standing, stands on square `sq`. */
function standsOn(n: Node, sq: number): boolean {
  if (!n.userData.used || sq < 0) return false;
  const at = squareLocal(sq, new Vec3());
  return Math.abs(n.position.x - at.x) < 1e-4 && Math.abs(n.position.z - at.z) < 1e-4;
}

/** The pieces standing drawn as one mesh a wood (and a shape's kind of geometry), made again from where they stand:
 *  each piece itself hidden, but the one on `apart`'s square, shown on its own to be outlined. */
function drawSet(): void {
  if (!table) return;
  const board = table.board;
  for (const m of set) {
    m.removeFromParent();
    m.geometry.dispose();
  }
  set = [];
  board.updateMatrixWorld(true);
  const toBoard = board.matrixWorld.clone().invert(), placed = new Mat4();
  const parts = new Map<string, { material: Material; geometries: Geometry[] }>();
  for (const list of pool.values()) for (const n of list) {
    const alone = standsOn(n, apart);
    n.visible = alone;
    if (!n.userData.used || alone) continue;
    n.traverse((part) => {
      const mesh = part as Mesh;
      if (!mesh.isMesh) return;
      const material = mesh.material as Material, geometry = mesh.geometry;
      const key = `${material.uuid}|${Object.keys(geometry.attributes).sort().join(',')}|${geometry.index ? 'indexed' : 'flat'}`;
      const group = parts.get(key) ?? { material, geometries: [] };
      parts.set(key, group);
      group.geometries.push(geometry.clone().applyMatrix4(placed.multiplyMatrices(toBoard, mesh.matrixWorld)));
    });
  }
  for (const { material, geometries } of parts.values()) {
    const merged = mergeGeometries(geometries);
    for (const geometry of geometries) geometry.dispose();
    if (!merged) continue;
    const one = new Mesh(merged, material);
    one.name = 'chess set';
    one.castShadow = false;
    keepApart(one);
    board.add(one);
    set.push(one);
  }
  board.updateMatrixWorld(true);
}

/** The piece standing on `sq` drawn on its own, its meshes given (to outline it), the rest drawn as one; -1: none apart,
 *  every piece drawn as one. */
export function pieceApart(sq: number): Node[] {
  if (!table) return [];
  if (sq !== apart) {
    apart = sq;
    drawSet();
  }
  const meshes: Node[] = [];
  for (const list of pool.values()) for (const n of list) {
    if (standsOn(n, sq)) n.traverse((m) => { if ((m as { isMesh?: boolean }).isMesh) meshes.push(m); });
  }
  return meshes;
}
