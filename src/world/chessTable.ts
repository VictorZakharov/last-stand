// The tavern's chess table (Kenneth: "a way to play a board game like chess ... at the tavern at a table, the round one"):
// a board laid on the small round table in the middle of the room, its pieces a Staunton set of their own
// (world/chessPieces.ts), and two of its stools set facing each other across it, white's and black's, the
// third left to whoever watches. The board's squares and frame stand still with the room; the pieces are made as the
// room is built, every kind of each side and a spare queen or two, hidden until a game shows them (built with the room,
// the warm-up compiles them with it: nothing compiles mid-game), and set out from a position (`showPosition`). A move
// is played out on the board (Kenneth: "have the chess pieces actually move to the postion physically, not just
// teleporting"): the piece lifted a little, carried over to its square and set down, a knight hopping higher; and what
// it took carried off the board to its taker's catch, set out upright beside the board's h-file edge, each side's by
// its own half ("when you eat a piece, have it placed on the side of the board, see orange circles"), read from the
// position itself (src/chess/taken.ts), so a reload, a rejoin or a new game finds it as the game stands.
// The game itself is the chess screen's (ui/screens/chess), its rules src/chess/rules.ts.
import { Mat4, mergeGeometries, Mesh, Node, Vec3, type Geometry, type Material } from '../engine/api/index.ts';
import type { Obstacle } from '../types';
import { fineMats, slab } from './decorKit';
import { chessPiece } from './chessPieces';
import { keepApart } from './rooms';
import { mergeChildren, type Updater } from './props';
import { SEAT, seatTopAt, type Seat, type SeatSpot } from './seats';
import { other, type Colour, type Kind, type Piece } from '../chess/rules';
import { takenBy } from '../chess/taken';

/** a square's side (m), the frame's breadth round them, the board's thickness and its squares' over it (the pieces'
 *  bases, 2.1 to 2.5 cm across, fill a little over half a square: world/chessPieces.ts) */
export const BOARD = { sq: 0.046, frame: 0.024, thick: 0.012, inlay: 0.002 } as const;
/** how far a sat player's feet come in under the table from his stool (m), and how far over its middle his hips are */
const SAT = { feet: 0.3, hips: 0.03 } as const;

const NAMES: Record<Kind, string> = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
/** how many of each kind each side has made with the room: a game's own and a queen or two more for promotions (any
 *  other promotion made as it comes: the same materials and shapes as these, nothing new to compile) */
const MADE: Record<Kind, number> = { p: 8, n: 2, b: 2, r: 2, q: 3, k: 1 };
/**
 * Where each side's catch stands (m, the board's frame): on the table's top past the board's h-file edge (+x, the
 * screen's right in the top view from white's side, where Kenneth circled it), in two lines along that edge, the pawns'
 * `off` past the frame and the pieces' a `pitch` further out (the bases 2.1 to 2.5 cm across), each piece a `pitch`
 * along its line from `end`, the end of the side's own half nearest its stool, toward the board's middle: white's
 * catch beside ranks 1 to 4, black's beside 5 to 8. Eight pawns and seven pieces at most a side: each line fills its
 * half and no more, its far end over the table's own top (its worn top 0.40 round, the farthest base 0.33 out).
 */
const TAKEN = { off: 0.016, pitch: 0.026, end: 0.198 } as const;
/** the first place past the squares: places 0 to 63 are the squares, then each side's catch (`takenPlace`) */
const OFF_BOARD = 64;

/** How long a move takes to play out on the board (s): `least` and `aSquare` for each square the piece moved goes (its
 *  straight way's length over a square's), at `most`; what it took carried off with it in the same time. A pawn's
 *  step is 0.34 s, e2-e4 0.4 (all a move took before), a rook's file 0.7: the slide heard (`sfx.chessSlide`) lasts as
 *  long as the piece is moving (Kenneth: "make sure somehow that it lasts the entire way when the piece is moved"). */
const GLIDE = { least: 0.28, aSquare: 0.06, most: 0.75 } as const;
/** how high a piece is lifted as it's carried (m, its foot over where it'd stand): a move's none, slid along the
 *  board on its felt (a straight line, the way clear: "a friction sounding thing" as it goes, from Kenneth); a
 *  knight's hop, over a bishop or a queen beside its way (5.1 and 5.7 cm tall); over everything, a piece taken
 *  carried across the board to its catch and a castling rook over its king as he moves (7.7 cm, lifted a move's); a
 *  catch's piece moved along its line to make room */
const LIFT = { move: 0, hop: 0.06, over: 0.1, room: 0.008 } as const;

/** A piece set down at the end of its glide (`onPieceLanded`). */
export interface Landing {
  /** the piece as it stands now (a pawn promoted: what it became) */
  piece: Piece;
  /** the square it was set down on, or -1: beside the board, in its taker's catch */
  square: number;
  /** a move on the board (castling's rook too), a piece taken carried off it, or one of a catch moved along its line
   *  to make room for one taken */
  why: 'move' | 'taken' | 'room';
}

/** A piece being carried: from where to where (the board's frame), its turn at each end and its lift, what a pawn
 *  becomes as it lands (shown then in its place), and what it is as it lands. */
interface Glide { n: Node; from: Vec3; to: Vec3; yaw0: number; yaw1: number; lift: number; becomes: Node | null;
  landing: Landing }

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
/** the pieces being carried now and how long they've been (s), whether a position is set out (a move can glide from
 *  it), and who's told as each lands */
let glides: Glide[] = [];
let glideFor = 0, glideLong = 0;
let setOut = false;
const landed: ((l: Landing) => void)[] = [];

/** The tavern's chess table, once its room is built. */
export const chessTable = (): ChessTable | null => table;

/** A square's middle on the board's top in the board's own frame: file a-h along -x to +x as white sees it, rank 1
 *  nearest white (+z). */
function squareLocal(sq: number, out: Vec3): Vec3 {
  const file = sq % 8, rank = Math.floor(sq / 8);
  return out.set((file - 3.5) * BOARD.sq, BOARD.thick + BOARD.inlay, (3.5 - rank) * BOARD.sq);
}

/** The place in `by`'s catch (`TAKEN`) on its pawns' line (0) or its pieces' (1), `along` it (0 nearest `by`'s
 *  stool). */
const takenPlace = (by: Colour, line: number, along: number): number => OFF_BOARD + (by === 'w' ? 0 : 16) + line * 8 + along;

/** A place's middle in the board's own frame: a square's on the board's top, a catch's on the table's top beside it. */
function placeLocal(place: number, out: Vec3): Vec3 {
  if (place < OFF_BOARD) return squareLocal(place, out);
  const i = place - OFF_BOARD, by = i < 16 ? 1 : -1, line = (i & 15) >> 3, along = i & 7;
  return out.set(BOARD.sq * 4 + BOARD.frame + TAKEN.off + line * TAKEN.pitch, 0, by * (TAKEN.end - along * TAKEN.pitch));
}

/** The way a piece faces at a place in the board's frame (rad about the vertical): each piece's front, the bishop's
 *  slit, toward the other side; but the knights side on to both stools, looking along their rank to the board's
 *  middle, so from either seat the horse's head is seen in profile and not end on (Kenneth's, of the first set, "we
 *  need better models for the chess pieces"); a knight taken looks across to the board. */
const facing = (p: Piece, x: number): number => (p.k === 'n' ? (x < 0 ? Math.PI / 2 : -Math.PI / 2) : p.c === 'w' ? Math.PI : 0);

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
 * own circle (let nearer as a player sits at it), `updaters` the room's (what it does each frame it's shown).
 */
export function buildChessTable(g: Node, x: number, z: number, top: number, white: number,
  stools: Record<Colour, Seat>, tableAt: Obstacle, updaters: Updater[]): void {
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
  glides = [];
  setOut = false;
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
  // (a move played out while the room is shown, as its fires and the keeper are: from outside it the board is set out
  // as it stands, `showPosition`)
  updaters.push((dt) => stepGlides(dt));
}

/** Where each side's catch may stand, in the room (m, as the table's own middle is given): a mug put down on the
 *  table is kept off them (world/houses/tavern.ts). */
export function takenSpots(): { x: number; z: number }[] {
  if (!table) return [];
  // (the board turned `PI/2 - white` about the vertical: its own +z toward white's stool)
  const turn = Math.PI / 2 - table.white, c = Math.cos(turn), s = Math.sin(turn), at = new Vec3();
  const spots: { x: number; z: number }[] = [];
  for (let place = OFF_BOARD; place < OFF_BOARD + 32; place++) {
    placeLocal(place, at);
    spots.push({ x: table.x + at.x * c + at.z * s, z: table.z - at.x * s + at.z * c });
  }
  return spots;
}

/** `tell` called as each piece carried is set down (one call a piece: a capture's mover and what it took land
 *  together, as long after the move is shown as `showPosition` answered); none for a position set out at once. */
export function onPieceLanded(tell: (l: Landing) => void): void {
  landed.push(tell);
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
  n.userData.piece = { c: p.c, k: p.k };
  n.userData.place = -1;
  // (its parts drawn as one a material, a piece two or three draws; casting no shadow of its own, as small as it is:
  // each in a lamp's shadow maps was a draw a face of them, 32 of them; and it moves: out of the room's merge)
  mergeChildren(n);
  n.traverse((part) => { (part as Mesh).castShadow = false; });
  keepApart(n);
  board.add(n);
  list.push(n);
  return n;
}

/** A piece wanted at a place: on a square, or in its taker's catch beside the board. */
interface Wanted { p: Piece; place: number }

/** Every piece where `squares` has it, and what each side has taken in its catch (src/chess/taken.ts): each line the
 *  most valuable first from its side's end, the pawns' line nearer the board. */
function wantedAt(squares: readonly (Piece | null)[]): Wanted[] {
  const want: Wanted[] = [];
  for (let sq = 0; sq < 64; sq++) {
    const p = squares[sq];
    if (p) want.push({ p, place: sq });
  }
  const taken = takenBy(squares);
  for (const by of ['w', 'b'] as const) {
    let pawns = 0, pieces = 0;
    for (const k of taken[by]) {
      want.push({ p: { c: other(by), k }, place: k === 'p' ? takenPlace(by, 0, pawns++) : takenPlace(by, 1, pieces++) });
    }
  }
  return want;
}

/** Piece `n` standing at `place`, at rest. */
function standAt(n: Node, place: number): void {
  const p = n.userData.piece as Piece;
  n.userData.used = true;
  n.userData.place = place;
  n.userData.moving = false;
  n.userData.waiting = false;
  placeLocal(place, n.position);
  n.rotation.y = facing(p, n.position.x);
}

/**
 * The pieces set out as `squares` has them, and each side's catch beside the board (none: every piece put away, the
 * board empty). `glide`: the position is the one set out last with one move more (the caller's word: the same game,
 * a move on), so the move is played out over a time its length sets (`GLIDE`; `onPieceLanded` told as each piece is set down) where the
 * room is shown; otherwise, and for a new game, a reload, a rejoin or the room built anew, all is set out at once.
 * Answers how long until the last piece is set down (s; 0: set out at once).
 */
export function showPosition(squares: readonly (Piece | null)[] | null, glide = false): number {
  if (!table) return 0;
  // (a move still under way set down where it was going, untold: the move after it is the one heard)
  settle();
  const want = squares ? wantedAt(squares) : [];
  const carried = glide && setOut && shown(table.board) ? carry(want) : (setAll(want), 0);
  setOut = !!squares;
  drawSet();
  return carried ? glideLong : 0;
}

/** Every piece put away, and `want` set out afresh at once. */
function setAll(want: readonly Wanted[]): void {
  for (const list of pool.values()) for (const n of list) {
    n.userData.used = false;
    n.userData.place = -1;
    n.userData.moving = false;
    n.userData.waiting = false;
  }
  for (const w of want) standAt(takePiece(table!.board, w.p), w.place);
}

/**
 * `want` reached from where the pieces stand by carrying them (answers how many are carried): each piece already where
 * it's wanted stays; each other wanted place takes the piece of its kind that's leaving its place nearest it (the
 * piece moved, castling's king and rook, a catch's piece moved along to make room), else one of its side's leaving
 * that becomes it as it lands (a pawn promoted; a piece promoted and then taken, its catch's pawn); what's left leaving
 * is put away, and a place nothing can come to is set out at once.
 */
function carry(want: readonly Wanted[]): number {
  const board = table!.board;
  const standing: Node[] = [];
  for (const list of pool.values()) for (const n of list) if (n.userData.used && n.userData.place >= 0) standing.push(n);
  const key = (p: Piece): string => p.c + p.k;
  const stays = new Set<Node>();
  const coming: Wanted[] = [];
  for (const w of want) {
    const n = standing.find((s) => !stays.has(s) && s.userData.place === w.place && key(s.userData.piece) === key(w.p));
    if (n) stays.add(n);
    else coming.push(w);
  }
  const leaving = standing.filter((n) => !stays.has(n));
  if (!coming.length && !leaving.length) return 0;
  const at = new Vec3(), there = new Vec3();
  /** the piece leaving its place nearest `w`'s of those `fits` takes, taken off the list */
  const nearest = (w: Wanted, fits: (n: Node) => boolean): Node | null => {
    placeLocal(w.place, at);
    let best: Node | null = null, bestD = Infinity;
    for (const n of leaving) {
      if (!fits(n)) continue;
      const d = n.position.distanceTo(at);
      if (d < bestD) { bestD = d; best = n; }
    }
    if (best) leaving.splice(leaving.indexOf(best), 1);
    return best;
  };
  const kingMoves = coming.some((w) => w.p.k === 'k' && w.place < OFF_BOARD);
  const glide = (n: Node, w: Wanted, becomes: Node | null): void => {
    const from = n.userData.place as number;
    const why: Landing['why'] = w.place < OFF_BOARD ? 'move' : from < OFF_BOARD ? 'taken' : 'room';
    const p = n.userData.piece as Piece;
    const lift = why === 'taken' || (p.k === 'r' && kingMoves) ? LIFT.over : why === 'room' ? LIFT.room
      : p.k === 'n' ? LIFT.hop : LIFT.move;
    placeLocal(w.place, there);
    const yaw0 = n.rotation.y, yaw1 = facing(w.p, there.x);
    glides.push({
      n, from: n.position.clone(), to: there.clone(), lift, becomes,
      // (turned the shorter way round: a knight crossing the board's middle turns half round to look along its rank)
      yaw0, yaw1: yaw0 + (((yaw1 - yaw0 + Math.PI * 3) % (Math.PI * 2)) - Math.PI),
      landing: { piece: w.p, square: w.place < OFF_BOARD ? w.place : -1, why },
    });
    n.userData.moving = true;
    if (becomes) {
      // (the pawn carried leaves the position, what it becomes waits hidden at its place till it's set down)
      n.userData.place = -1;
      standAt(becomes, w.place);
      becomes.userData.waiting = true;
    } else n.userData.place = w.place;
  };
  const unmet: Wanted[] = [];
  for (const w of coming) {
    const n = nearest(w, (s) => key(s.userData.piece) === key(w.p));
    if (n) glide(n, w, null);
    else unmet.push(w);
  }
  for (const w of unmet) {
    const n = nearest(w, (s) => (s.userData.piece as Piece).c === w.p.c);
    if (n) glide(n, w, takePiece(board, w.p));
    else standAt(takePiece(board, w.p), w.place);
  }
  for (const n of leaving) {
    n.userData.used = false;
    n.userData.place = -1;
  }
  glideFor = 0;
  // (as long as the longest way a piece moved on the board goes: a piece taken, or a catch's, carried in that time too)
  let far = 0;
  for (const g of glides) if (g.landing.why === 'move') far = Math.max(far, g.from.distanceTo(g.to) / BOARD.sq);
  glideLong = Math.min(GLIDE.most, GLIDE.least + GLIDE.aSquare * far);
  return glides.length;
}

/** The pieces carried moved on by `dt` (s): lifted, carried over and set down on an eased arc, and as the last is set
 *  down, each told and the set drawn as one again. */
function stepGlides(dt: number): void {
  if (!glides.length) return;
  glideFor += dt;
  const t = Math.min(1, glideFor / glideLong);
  // (carried on an ease in and out, lifted ahead of it: a quarter of the way through it's two thirds up and has gone
  // a twentieth of the way over, so it rises off its square before it moves and comes down onto the other)
  const over = t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2, up = 1 - (2 * t - 1) ** 4;
  for (const g of glides) {
    g.n.position.lerpVectors(g.from, g.to, over);
    g.n.position.y += g.lift * up;
    g.n.rotation.y = g.yaw0 + (g.yaw1 - g.yaw0) * over;
  }
  if (t >= 1) {
    const done = settle();
    drawSet();
    for (const l of done) for (const tell of landed) tell(l);
  }
}

/** Every piece carried set down where it was going, the pawns promoted made what they become: answers each landing. */
function settle(): Landing[] {
  if (!glides.length) return [];
  const done = glides;
  glides = [];
  for (const g of done) {
    g.n.userData.moving = false;
    if (g.becomes) {
      g.n.userData.used = false;
      g.n.visible = false;
      g.becomes.userData.waiting = false;
    } else standAt(g.n, g.n.userData.place);
  }
  return done.map((g) => g.landing);
}

/** Whether `n` is drawn: it and every node over it shown (the room shown where the player is). */
function shown(n: Node | null): boolean {
  for (; n; n = n.parent) if (!n.visible) return false;
  return true;
}

/** Whether piece `n` stands on square `sq` (or is being carried there). */
function standsOn(n: Node, sq: number): boolean {
  return sq >= 0 && !!n.userData.used && n.userData.place === sq;
}

/** The pieces at rest drawn as one mesh a wood (and a shape's kind of geometry), made again from where they stand, on
 *  the board and in the catches beside it: each piece itself hidden, but the one on `apart`'s square, shown on its own
 *  to be outlined, and those being carried, each drawn on its own till it's set down (a move is a piece or two, a
 *  capture three or four, drawn so while it moves). */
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
    const alone = standsOn(n, apart), moving = !!n.userData.moving, waiting = !!n.userData.waiting;
    n.visible = moving || (alone && !waiting);
    if (!n.userData.used || alone || moving || waiting) continue;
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

/** The piece standing on `sq` (or being carried there) drawn on its own, its meshes given (to outline it), the rest
 *  drawn as one; -1: none apart, every piece drawn as one. */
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
