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
// The board is an inlaid one, in wood (Kenneth, of the last, matte colours with no grain: "we need the materials the
// board, pieces to look more like wood, its too shiny right now. We need the board to be more detailed as well I mean
// look how boring that looks"; its squares read as orange and tan tiles and its frame as a pink-brown slab): its
// squares maple and walnut veneers, the grain across each, turned on every other and cut from its own place in the
// wood, so no two match. A fine brass line runs inside the raised frame of dark walnut, bevelled to
// the squares and rounded over at its edge, the files lettered and the ranks numbered on it (`boardOf`).
// The game itself is the chess screen's (ui/screens/chess), its rules src/chess/rules.ts.
import { boundsOf, CanvasTexture, LitMaterial, Mat4, mergeGeometries, Mesh, Node, SRGBColorSpace, Vec3, type Geometry,
  type Material } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { canvasOf, ctx2d } from '../core/textures';
import { part } from './decorKit';
import { chessPiece, chessWood, Facets } from './chessPieces';
import { chessSkin, HOME_BOARD, setInlays, useSet } from './chessSkins';
import { fittings } from './chessFittings';
import type { Venue } from '../chess/villagers';
import { polishPiece } from './chessFinish';
import { keepApart } from './rooms';
import { mergeChildren } from './stillMerge';
import { type Lamp, lampsBy, shadeMaterial, shadowGeometry, type Stood } from './chessShadows';
import { SEAT, seatTopAt, type Seat, type SeatSpot } from './seatKit';
import { fromFen, START_FEN, other, type Colour, type Kind, type Piece } from '../chess/rules';
import { takenBy } from '../chess/taken';
import { smooth } from '../util';

/** a square's side (m), the frame's breadth round them, the board's thickness and its squares' over it (the pieces'
 *  bases, 2.1 to 2.5 cm across, fill a little over half a square: world/chessPieces.ts) */
export const BOARD = { sq: 0.046, frame: 0.024, thick: 0.012, inlay: 0.002 } as const;
/** the board's woods (tones of the table's grain, world/chessPieces.ts `chessWood`): the light squares' maple, a
 *  honey darker than the white pieces' boxwood so they stand off it, and under what the candle takes to white; the dark
 *  squares' walnut, brown and far enough over the black pieces' ebony; the frame's darker walnut */
const WOODS = { maple: 0xd1a46a, walnut: 0x4c2b18, frame: 0x3c1e10 } as const;
/** how far a tile of the grain reaches across the board (m: a square shows a quarter of one, a dozen of its lines) */
const VENEER = 0.2;
/** Border and stringing widths (m). Both sit flush with the playing surface. */
const BANDS = { border: 0.002, stringing: 0.0012 } as const;
/** how far the frame reaches past the bands round the squares, to its outer edge `BOARD.frame` past the squares
 *  (where the catches go by: `TAKEN`) */
const RAIL = BOARD.frame - BANDS.border - BANDS.stringing;
/** The frame's moulding, (out past the bands, up) (m): its inner wall up from under the squares' top, a bevel up to
 *  its flat top (2.8 mm over the squares, so a piece slid along the a or h file or the first or last rank keeps on
 *  the board), the edge rounded over and down its outside to a chamfered foot on the table. `sharp`: a crease there,
 *  not a round. */
const MOULDING: readonly { out: number; up: number; sharp?: boolean }[] = [
  { out: 0, up: 0.0125, sharp: true }, { out: 0, up: 0.0148, sharp: true }, { out: 0.0012, up: 0.0162 },
  { out: 0.0022, up: 0.0168 }, { out: RAIL - 0.0042, up: 0.0168 }, { out: RAIL - 0.0022, up: 0.0163 },
  { out: RAIL - 0.0008, up: 0.0152 }, { out: RAIL, up: 0.0136 }, { out: RAIL, up: 0.0034, sharp: true },
  { out: RAIL - 0.0006, up: 0.0014, sharp: true }, { out: RAIL - 0.0006, up: 0, sharp: true },
];
/** the files' letters and the ranks' numbers on the frame's flat top: how big, how far over it (a hair, painted on
 *  it as inlaid), their ink, and the atlas they're drawn in once (a cell a glyph, four by four) */
const LETTERS = { size: 0.0085, over: 0.0004, ink: '#e2cfa2', cell: 64 } as const;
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
 * half and no more, its far end over the table's own top (its worn top 0.40 round, the farthest base 0.34 out).
 */
const TAKEN = { off: 0.019, pitch: 0.032, end: 0.241 } as const;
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
 *  carried across the board to its catch (a castling rook uses the set's measured king height instead); a
 *  catch's piece moved along its line to make room */
const LIFT = { move: 0, hop: 0.06, over: 0.1, room: 0.008 } as const;
/** The pieces put back to the start as a game ends (Kenneth: "all pieces move back in orderely fasion smoothly, one by
 *  one, nothing longer then 5 seconds"): each lifted over the others and carried home in `each` s, one setting off
 *  every `apart` s, the board's first rank to its last, closer together where more must go so the last is home by
 *  `most` s. */
const HOME = { each: 0.5, apart: 0.16, most: 4.5 } as const;

/** A piece set down at the end of its glide (`onPieceLanded`). */
export interface Landing {
  /** the piece as it stands now (a pawn promoted: what it became) */
  piece: Piece;
  /** the square it was set down on, or -1: beside the board, in its taker's catch */
  square: number;
  /** a move on the board (castling's rook too), a piece taken carried off it, one of a catch moved along its line to
   *  make room for one taken, or one put back where it starts as a game ends */
  why: 'move' | 'taken' | 'room' | 'home';
}

/** A piece being carried: from where to where (the board's frame), its turn at each end and its lift, what a pawn
 *  becomes as it lands (shown then in its place), what it is as it lands, when it sets off and how long it takes (s),
 *  and whether its landing's been told (put home, each is told as it lands, not all as the last does). */
interface Glide { n: Node; from: Vec3; to: Vec3; lift: number; castle: boolean; becomes: Node | null;
  landing: Landing; at: number; long: number; told: boolean }

export interface ChessTable {
  venue: Venue;
  /** Heights for picking, measured once on the assembled pieces of this set. */
  heights: Record<Kind, number>;
  /** the room's node the board lies in, turned so its own +z points to white's stool */
  board: Node;
  /** where white and black sit (the room's stools: sat facing the board, the table one of their circles) */
  seats: Record<Colour, Seat>;
  wings?: Seat[];
  fourReady?: boolean;
  /** the board's middle and the table top's height (room, m) */
  x: number; z: number; top: number;
  /** the angle round the table white's stool stands at (rad, from +x toward +z) */
  white: number;
  /** the lamps its pieces' shadows fall away from, once its room is shown (world/chessShadows.ts) */
  lamps?: Lamp[];
}

let table: ChessTable | null = null;
/** the pieces made, by side and kind, and which are shown now */
let pool: Map<string, Node[]> = new Map();
/** the pieces standing drawn as one a wood (`drawSet`), and the square of the one drawn on its own to be outlined (-1:
 *  none). A piece a mesh, its parts a draw a wood, the 32 were 44 draws of the tavern's frame whenever it was seen,
 *  "we also dont know the impact to the scene", Victor's review: as one they're two. */
let set: Mesh[] = [];
let apart = -1;
/** the name of the set's mesh of shadows, and each kind's foot, how far out (m: world/chessPieces.ts) */
const SHADOWS = 'chess shadows';
const FOOT: Record<Kind, number> = { p: 0.0125, n: 0.0145, b: 0.0135, r: 0.0145, q: 0.015, k: 0.0155 };
/** the pieces being carried now and how long they've been (s), whether a position is set out (a move can glide from
 *  it), and who's told as each lands */
let glides: Glide[] = [];
type Grasp = (piece: Node, dragging?: boolean) => boolean;
// A drag borrows the real piece. Its square stays authoritative until the
// rules accept a move. The board's regular capture and promotion logic then
// picks up the same node, wherever the hand has carried it.
interface Held {
  n: Node; take: Grasp; origin: Vec3; target: Vec3; lift: number; returning: boolean;
  park: Vec3;
}
let held: Held | null = null;
let grasp: Grasp | undefined;
let glideFor = 0, glideLong = 0;
let setOut = false;
const landed: ((l: Landing) => void)[] = [];

/** The tavern's chess table, once its room is built. */
export const chessTable = (): ChessTable | null => table;

// Every room keeps its own models and position. Only the board in use runs an animation.
const sets = new Map<Venue, { table: ChessTable; pool: Map<string, Node[]>; set: Mesh[] }>();
export const homeBoard = () => sets.get('home')?.table;
/** The chairs drawn up to `room`'s board: the two sides', and the two more where four may play. */
export function chairsAt(room: string | undefined): Seat[] {
  const at = sets.get(room as Venue)?.table;
  if (!at) return [];
  return [at.seats.w, at.seats.b, ...(at.fourReady ? at.wings ?? [] : [])];
}
const initial = fromFen(START_FEN).board;
const owner = (id: Venue) => id === 'library' ? 'hollis' : id === 'merchant' ? 'odo' : id === 'home' ? 'home' : null;

/** Every room's board, pieces and set built (a room's build's, carried to the page: roomPack/carriers.ts). */
export const tablesKept = (): [Venue, { table: ChessTable; pool: Map<string, Node[]>; set: Mesh[] }][] => [...sets];
/** Boards built elsewhere (a worker's build) taken as `buildChessTable` leaves its own: the last one built the
 *  board in use, unless another was in use before it. */
export function keepTables(kept: readonly [Venue, { table: ChessTable; pool: Map<string, Node[]>; set: Mesh[] }][]): void {
  for (const [room, kit] of kept) {
    sets.set(room, kit);
    // (with another board in use it stays so, the new one's set left as built, at its start: `buildChessTable` puts
    // it there again as it hands the board back, `selectTable`, a redraw of 16 ms on the page for nothing)
    if (table && table.venue !== room) continue;
    useSet(owner(room));
    ({ table, pool, set } = kit);
    setOut = false;
    apart = -1;
  }
}

export function selectTable(room: string | null): void {
  const id = room === 'library' || room === 'merchant' || room === 'home' || room === 'castleKeep' ? room : 'tavern';
  const kit = sets.get(id);
  if (!kit || kit.table === table) return;
  if (held) putBack();
  settle();
  if (table) showPosition(initial);
  useSet(owner(id));
  ({ table, pool, set } = kit);
  setOut = false;
  apart = -1;
}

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
 * and black's across it (`stools`: their seats as the room has them, facing the board with the table's circle one of
 * theirs), `updaters` the room's (what it does each frame it's shown).
 */
export function buildChessTable(g: Node, x: number, z: number, top: number, white: number,
  stools: Record<Colour, Seat>, room: Venue = 'tavern', wings?: Seat[], carved?: CarvedSet): void {
  const board = carved?.board ?? new Node();
  board.name = 'chess board';
  board.position.set(x, top, z);
  // (its +z toward white: the angle round the table from +x, turned to the board's yaw)
  board.rotation.y = Math.PI / 2 - white;
  for (const seat of [...Object.values(stools), ...wings ?? []]) {
    if (!seat.entry) {
      seat.sit = SAT.hips;
      seat.entry = { x: seat.ax - seat.faces!.x * 0.48, z: seat.az - seat.faces!.z * 0.48 };
    }
  }
  g.add(board);
  const previous = table?.venue;
  useSet(owner(room));
  const heights = makeSet(board, carved);
  keepApart(board);
  table = { venue: room, board, heights, seats: stools, x, z, top, white, wings, fourReady: room === 'tavern' };
  sets.set(room, { table, pool, set });
  showPosition(initial);
  if (previous && previous !== room) selectTable(previous);
}

/** Carve a room's pieces one at a time. Neither its finish nor its pool
 *  can be left selected across a yield: another table can be in play. */
export interface CarvedSet { board: Node; pieces: Map<string, Node[]> }
export function* carveSet(room: Venue): Generator<void, CarvedSet> {
  const stock = new Map<string, Node[]>();
  const board = new Node(), venue = table?.venue;
  useSet(owner(room));
  try { boardOf(board); }
  finally { useSet(venue ? owner(venue) : null); }
  yield;
  for (const c of ['w', 'b'] as const) for (const k of Object.keys(MADE) as Kind[]) {
    const pieces: Node[] = [];
    stock.set(c + k, pieces);
    for (let i = 0; i < MADE[k]; i++) {
      const previous = table?.venue;
      useSet(owner(room));
      try { pieces.push(carvePiece({ c, k })); }
      finally { useSet(previous ? owner(previous) : null); }
      yield;
    }
  }
  return { board, pieces: stock };
}

function makeSet(board: Node, carved?: CarvedSet): Record<Kind, number> {
  if (!carved) boardOf(board);
  pool = new Map();
  set = [];
  apart = -1;
  glides = [];
  setOut = false;
  const heights = {} as Record<Kind, number>;
  for (const c of ['w', 'b'] as const) for (const k of Object.keys(MADE) as Kind[]) {
    for (let i = 0; i < MADE[k]; i++) {
      const n = takePiece(board, { c, k }, true, carved?.pieces.get(c + k)?.[i]);
      if (i === 0 && c === 'w') {
        // The swan's head stands well above the horse's ears.
        n.updateWorldMatrix(true, true);
        const box = boundsOf(n);
        heights[k] = box.max.y - box.min.y;
      }
    }
  }
  for (const p of pool.values()) for (const n of p) n.visible = false;
  return heights;
}

/**
 * The board laid in `board` (its own frame: +y up, its top's squares `BOARD.thick` to `+ BOARD.inlay` up): the squares,
 * the bands round them, the frame and its letters, batched by material. Its squares stand on nothing (the
 * frame closes them in down to the table), each a veneer as thick as `BOARD.inlay`, and side by side with the bands,
 * so no two faces lie in one plane over each other (the squares were laid on the frame's own slab before, two
 * millimetres over its top).
 */
function boardOf(board: Node): void {
  const skin = chessSkin();
  const { pale: maple, dark: walnut, frame, stringing } = skin
    ? { pale: skin.trim, dark: skin.frame, frame: skin.frame, stringing: skin.trim }
    : boardWoods(false);
  const half = BOARD.sq * 4, at = new Vec3();
  if (skin) part(board, shapes.plane(half * 2, half * 2).rotateX(-Math.PI / 2), skin.field,
    [0, BOARD.thick + BOARD.inlay, 0]);
  // (each square its own cut of the veneer, its grain along the files on the dark squares and along the ranks on the
  // light: from the seat the board reads inlaid, square by square, not painted on one plank)
  else for (let sq = 0; sq < 64; sq++) {
    const file = sq % 8, rank = Math.floor(sq / 8), dark = (file + rank) % 2 === 0;
    squareLocal(sq, at);
    veneer(board, BOARD.sq, BOARD.sq, [at.x, BOARD.thick, at.z], dark ? walnut : maple, !dark, sq);
  }
  boardRim(board, half, half, frame, stringing);
  if (skin && skin.owner !== 'home') {
    const inside = half + BANDS.border + BANDS.stringing;
    setInlays(board, skin, BOARD.sq, inside + RAIL / 2 - 0.001, MOULDING[3].up);
    part(board, lettersOf(inside), lettersMaterial());
  } else fittings(board, BOARD.sq, 8);
  mergeChildren(board);
  // (the board casts no shadow: a centimetre and its two-millimetre squares shadowing themselves striped its top as the
  // light moved, the "z-fighting" of Victor's review; it lies flat on the table, its shadow nothing to miss)
  board.traverse((one) => { (one as Mesh).castShadow = false; });
}

/** A veneer `wide` (along x) by `deep` (along z), `BOARD.inlay` thick, its middle's foot at `at`, its grain along z
 *  (or along x, `across`), cut from the grain at a place of its own (`cut`, any number: it's hashed). */
export function veneer(board: Node, wide: number, deep: number, at: readonly [number, number, number], wood: Material,
  across: boolean, cut: number): void {
  const geo = shapes.box(wide, BOARD.inlay, deep);
  const pos = geo.getAttribute('position'), normal = geo.getAttribute('normal'), uv = geo.getAttribute('uv');
  const du = (cut * 0.618034 + 0.13) % 1, dv = (cut * 0.381966 + 0.71) % 1;
  for (let i = 0; i < uv.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    // (each face's uv its own plane's, in metres: the top's x and z, a side's along it and up)
    const [a, b] = Math.abs(normal.getY(i)) > 0.5 ? [x, z] : Math.abs(normal.getX(i)) > 0.5 ? [y, z] : [y, x];
    const [u, v] = across ? [b, a] : [a, b];
    uv.setXY(i, u / VENEER + du, v / VENEER + dv);
  }
  part(board, geo, wood, [at[0], at[1] + BOARD.inlay / 2, at[2]]);
}

/** The two sizes of Bertram's set share the stain and its response to the candle.
 *  The Homestead takes its ivory and ebony tones from the lacquered set. */
export function boardWoods(home: boolean) {
  const pale = chessWood(home ? HOME_BOARD.ivory : WOODS.maple);
  const dark = chessWood(home ? HOME_BOARD.ebony : WOODS.walnut);
  return { pale, dark, frame: chessWood(home ? HOME_BOARD.frame : WOODS.frame),
    stringing: chessWood(home ? HOME_BOARD.trim : 0xd6a967) };
}

/** The square has no returns. Its end and half-width coincide. */
export function boardRim(root: Node, end: number, half: number, frame: Material, stringing: Material) {
  // Nested bands meet end to end. The tiny inner reveal outlines the field.
  let d = 0;
  for (const [width, mat] of [[BANDS.border, frame], [BANDS.stringing, stringing]] as const) {
    for (const sign of [-1, 1]) for (const across of [true, false]) {
      const strip = (x: number, z: number, length: number) => {
        const p = sign * (z + d + width / 2);
        if (across) veneer(root, length, width, [x, BOARD.thick, p], mat, true, 90 + sign);
        else veneer(root, width, length, [p, BOARD.thick, x], mat, false, 95 + sign);
      };
      strip(0, end, (half + d + (across ? width : 0)) * 2);
      if (end > half) for (const dir of [-1, 1]) strip(dir * ((end + half) / 2 + d + (across ? width : 0)), half, end - half);
    }
    d += width;
  }
  part(root, mouldingOf(end + d, half + d), frame);
}

/** The frame's moulding (`MOULDING`) round the board, its inner wall `inside` out from the middle: a rail a side,
 *  mitred at the corners, each rail's grain along it. */
function mouldingOf(inside: number, waist: number): Geometry {
  const F = new Facets();
  const profile = MOULDING.map((p) => ({ ...p, out: inside + p.out }));
  // (each stretch's normal out of the frame, and each point's: its stretches' between, or its own at a crease)
  const facing = profile.slice(1).map((q, j) => {
    const p = profile[j], du = q.out - p.out, dv = q.up - p.up, l = Math.hypot(du, dv);
    return [-dv / l, du / l] as const;
  });
  const lengths = [0];
  for (let j = 1; j < profile.length; j++) {
    lengths.push(lengths[j - 1] + Math.hypot(profile[j].out - profile[j - 1].out, profile[j].up - profile[j - 1].up));
  }
  const sides = [
    { out: [0, 1], along: [1, 0] }, { out: [0, -1], along: [1, 0] }, { out: [1, 0], along: [0, 1] },
    { out: [-1, 0], along: [0, 1] },
  ] as const;
  sides.forEach(({ out, along }, k) => {
    const du = k * 0.29 + 0.17, dv = k * 0.53 + 0.41;
    for (let j = 0; j < facing.length; j++) {
      const ends = [j, j + 1].map((i) => {
        const own = facing[j], other = facing[i === j ? j - 1 : j + 1];
        const [nd, ny] = profile[i].sharp || !other ? own : [own[0] + other[0], own[1] + other[1]];
        const l = Math.hypot(nd, ny);
        const n = [(out[0] * nd) / l, ny / l, (out[1] * nd) / l] as const;
        return { d: profile[i].out, y: profile[i].up, n, s: lengths[i] };
      });
      const corner = (e: typeof ends[number], t: number) => F.corner(
        [along[0] * t + out[0] * e.d, e.y, along[1] * t + out[1] * e.d], e.n, [e.s / VENEER + du, t / VENEER + dv]);
      const [a, b] = ends;
      const n = facing[j];
      // The cross has a shorter end rail and two returns parallel to it.
      // Offset both ends of each return together for the re-entrant mitre.
      const cut = inside - waist;
      const normal = [out[0] * n[0], n[1], out[1] * n[0]] as const;
      F.quad(corner(a, cut - a.d), corner(a, a.d - cut), corner(b, b.d - cut), corner(b, cut - b.d), normal);
      if (cut > 0) for (const sign of [-1, 1]) {
        const u = { ...a, d: a.d - cut }, v = { ...b, d: b.d - cut };
        F.quad(corner(u, sign * u.d), corner(u, sign * a.d), corner(v, sign * b.d), corner(v, sign * v.d), normal);
      }
    }
  });
  return F.geometry();
}

/** The files' letters and the ranks' numbers on the frame's flat top (`LETTERS`), the frame's inner wall `inside` out:
 *  each side's the right way up for the player it's nearer or on the left of (white reads a to h along the near edge
 *  and 1 to 8 up the left, black the same from across the board), a glyph a quad of the atlas. */
function lettersOf(inside: number): Geometry {
  const F = new Facets(), flat = MOULDING.filter((p) => p.up === MOULDING[3].up);
  const mid = inside + (flat[0].out + flat[flat.length - 1].out) / 2, y = flat[0].up + LETTERS.over;
  const g = LETTERS.size / 2;
  const glyph = (cell: number, x: number, z: number, white: boolean) => {
    // (white's way up is toward black, -z, and its right +x; black's the other way round)
    const s = white ? 1 : -1, col = cell % 4, row = Math.floor(cell / 4), inset = 0.02;
    const u0 = (col + inset) / 4, u1 = (col + 1 - inset) / 4;
    const v0 = 1 - (row + 1 - inset) / 4, v1 = 1 - (row + inset) / 4;
    const at = (r: number, up: number, u: number, v: number) =>
      F.corner([x + s * r * g, y, z - s * up * g], [0, 1, 0], [u, v]);
    F.quad(at(-1, -1, u0, v0), at(1, -1, u1, v0), at(1, 1, u1, v1), at(-1, 1, u0, v1), [0, 1, 0]);
  };
  for (let i = 0; i < 8; i++) {
    const along = (i - 3.5) * BOARD.sq;
    glyph(i, along, mid, true);
    glyph(i, along, -mid, false);
    glyph(8 + i, -mid, -along, true);
    glyph(8 + i, mid, -along, false);
  }
  return F.geometry();
}

/** the letters' material: their atlas painted once, a to h and 1 to 8, in a pale boxwood ink on nothing, what's not
 *  ink cut away (`alphaTest`) so the frame's own grain shows round them */
let letters: LitMaterial | null = null;
function lettersMaterial(): LitMaterial {
  if (letters) return letters;
  const C = LETTERS.cell, canvas = canvasOf(C * 4), context = ctx2d(canvas);
  context.fillStyle = LETTERS.ink;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.font = `bold ${Math.round(C * 0.72)}px Georgia, 'Times New Roman', serif`;
  [...'abcdefgh12345678'].forEach((ch, k) =>
    context.fillText(ch, (k % 4) * C + C / 2, Math.floor(k / 4) * C + C * 0.54));
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  letters = new LitMaterial({ map, alphaTest: 0.5, roughness: 0.7, envMapIntensity: 0.3 });
  return letters;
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

/** Whether any piece is being carried now. */
export const piecesMoving = (): boolean => !!held || glides.length > 0;

export const holdingPiece = () => !!held && !held.returning && !glides.length;

/** Follow the pointer in board coordinates without changing the position or move history. */
export function holdPiece(sq: number, aim: Vec3 | null, side: Colour, take: Grasp): void {
  if (held && !glides.length && (held.take !== take || held.n.userData.place !== sq)) {
    returnPiece();
    return;
  }
  if (!held) {
    const n = pieceOn(sq);
    if (!n || glides.length) return;
    const origin = n.position.clone();
    held = { n, origin, take, target: origin.clone(), lift: 0, returning: false,
      park: new Vec3(Math.sign(origin.x) * 0.16, origin.y, side === 'w' ? 0.155 : -0.155) };
    n.userData.moving = true;
    drawSet();
  }
  if (holdingPiece()) held.target.copy(aim ?? held.origin);
}

function putBack(): void {
  if (!held) return;
  held.n.position.copy(held.origin);
  held.n.userData.moving = false;
  held = null;
  drawSet();
}

export function returnPiece(immediate = false): void {
  if (!held || glides.length) return;
  if (immediate || !held.lift) putBack();
  else held.returning = true;
}

// Lift vertically clear of the tallest piece, then follow the mouse with a
// short, frame-rate-independent ease. Lower only once centred on the square.
export function guidePiece(h: Pick<Held, 'n' | 'origin' | 'lift'>, dt: number, target: Vec3, land: boolean): boolean {
  const p = h.n.position;
  const gap = Math.hypot(target.x - p.x, target.z - p.z);
  if (land && gap < 0.001) {
    h.lift = Math.max(0, h.lift - dt / 0.21);
  } else {
    h.lift = Math.min(1, h.lift + dt / 0.17);
  }
  if (h.lift === 1 || gap < 0.001) {
    const k = gap < 0.001 ? 1 : Math.min(1 - Math.exp(-dt * 24), dt * 1.35 / gap);
    p.x += (target.x - p.x) * k;
    p.z += (target.z - p.z) * k;
  }
  p.y = h.origin.y + 0.108 * smooth(h.lift);
  return gap < 0.001 && (land ? h.lift === 0 : h.lift === 1);
}

/** The piece standing on square `sq` (null: none), to follow as it's carried (the Ghost's hand, ui/screens/chess/
 *  ghostHand.ts): its node's world position is where the piece is, at rest or on its way. */
export function pieceOn(sq: number): Node | null {
  for (const list of pool.values()) for (const n of list) if (standsOn(n, sq)) return n;
  return null;
}

/** `tell` runs once per landing. A capture clears the victim first. A cancelled drag makes no move. */
export function onPieceLanded(tell: (l: Landing) => void): void {
  landed.push(tell);
}

/** Where on `c`'s chair a player sits facing the board: his hips over the stool, his feet in under the table. */
export function chessSpot(c: Colour): SeatSpot | null {
  if (!table) return null;
  return seatSpot(table.seats[c]);
}

export function fourSeats(t = table): Seat[] {
  if (!t?.fourReady || !t.wings) return [];
  return [t.seats.w, t.wings[0], t.seats.b, t.wings[1]];
}

export function seatSpot(seat: Seat): SeatSpot | null {
  const f = seat.faces!;
  const x = seat.ax + f.x * seat.sit, z = seat.az + f.z * seat.sit;
  const top = seatTopAt(seat, x, z);
  if (!Number.isFinite(top)) return null;
  return {
    seat, x, z, fx: seat.entry!.x, fz: seat.entry!.z, yaw: Math.atan2(f.x, f.z),
    hip: top - (seat.floor ?? 0) + SEAT.hipOver, foot: SAT.feet - SAT.hips,
  };
}

/** A piece of `p`'s kind and side from those made (`fresh`: one more made, the room's build). */
function takePiece(board: Node, p: Piece, fresh = false, carved?: Node): Node {
  const key = p.c + p.k;
  const list = pool.get(key) ?? [];
  pool.set(key, list);
  if (!fresh) {
    const free = list.find((n) => !n.userData.used);
    if (free) return free;
  }
  const n = carved ?? carvePiece(p);
  board.add(n);
  list.push(n);
  return n;
}

function carvePiece(p: Piece): Node {
  const n = chessPiece(p.k, p.c === 'w');
  n.name = `chess ${p.c === 'w' ? 'white' : 'black'} ${NAMES[p.k]}`;
  n.userData.piece = { c: p.c, k: p.k };
  n.userData.place = -1;
  // (its parts drawn as one a material, a piece two or three draws; casting no shadow of its own, as small as it is:
  // each in a lamp's shadow maps was a draw a face of them, 32 of them; and it moves: out of the room's merge)
  mergeChildren(n);
  const skin = chessSkin();
  if (skin?.owner === 'home') polishPiece(n, false, skin.black);
  else if (skin) polishPiece(n, skin.owner === 'odo' && p.k === 'n');
  n.traverse((part) => { (part as Mesh).castShadow = false; });
  keepApart(n);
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
  n.rotation.y = p.c === 'w' ? Math.PI : 0;
}

/**
 * The pieces set out as `squares` has them, and each side's catch beside the board (none: every piece put away, the
 * board empty). `glide`: the position is the one set out last with one move more (the caller's word: the same game,
 * a move on), so the move is played out over a time its length sets (`GLIDE`; `onPieceLanded` told as each piece is set down) where the
 * room is shown; `'home'`: the pieces put back as a game ends, one after another (`HOME`); otherwise, and for a new
 * game, a reload, a rejoin or the room built anew, all is set out at once.
 * Answers how long until the last piece is set down (s; 0: set out at once).
 */
export function showPosition(squares: readonly (Piece | null)[] | null, glide: boolean | 'home' = false, hand?: Grasp): number {
  if (!table) return 0;
  if (held && (glide !== true || held.take !== hand)) putBack();
  // Leaving in the middle of a move starts the reset at the piece's actual height
  // and position. Closing a panel never lands a piece ahead of the animation.
  if (glide === 'home' && glides.length) {
    for (const g of glides) {
      g.n.userData.moving = false;
      if (g.becomes) {
        g.becomes.userData.used = g.becomes.userData.waiting = false;
        g.n.userData.place = g.landing.square;
      }
    }
    glides = [];
  } else settle();
  grasp = glide === true ? hand : undefined;
  const want = squares ? wantedAt(squares) : [];
  // The keep worker hands over a fully assembled starting position. The
  // screen notices the new table during the courtyard walk. Rebuilding
  // the same 32 pieces here cloned and transformed them all in one tick.
  // Only adopt an intact, idle set. Rejoins and moves still use the live
  // position, and shadeByLamps updates the shadows on first sight.
  if (table.venue === 'castleKeep' && !setOut && !glide && !held && apart < 0 && squares &&
      set.some(mesh => mesh.name === 'chess set') &&
      squares.length === initial.length && initial.every((p, i) => p?.c === squares[i]?.c && p?.k === squares[i]?.k) &&
      want.every(({ p, place }) => {
        const piece = pieceOn(place)?.userData.piece;
        return piece?.c === p.c && piece.k === p.k;
      })) {
    setOut = true;
    return 0;
  }
  const carried = glide && setOut && shown(table.board) ? carry(want, glide === 'home') : (setAll(want), 0);
  if (held && !glides.some(g => g.n === held?.n)) held = null;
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
function carry(want: readonly Wanted[], home = false): number {
  const board = table!.board;
  const standing: Node[] = [];
  for (const list of pool.values()) for (const n of list) if (n.userData.used && n.userData.place >= 0) standing.push(n);
  const key = (p: Piece): string => p.c + p.k;
  // Leave earlier captures where the hand put them. Fill the next empty slot on the
  // appropriate line instead of shuffling the trophies each time a dearer piece falls.
  // Walk each row in slot order. The pool groups models by kind, so visiting it
  // out of order could borrow an earlier capture and send two men to one spot.
  if (!home) for (const slot of want) {
    const place = slot.place;
    if (place < OFF_BOARD) continue;
    const n = standing.find(s => s.userData.place === place);
    if (!n || key(slot.p) === key(n.userData.piece)) continue;
    const match = want.find(w => w.place > place && (w.place >> 3) === (place >> 3) && key(w.p) === key(n.userData.piece));
    if (match) [slot.p, match.p] = [match.p, slot.p];
  }
  const stays = new Set<Node>();
  const coming: Wanted[] = [];
  for (const w of want) {
    const n = standing.find((s) => !stays.has(s) && s.userData.place === w.place && key(s.userData.piece) === key(w.p)
      && (!home || s.position.distanceTo(placeLocal(w.place, new Vec3())) < 0.0001));
    if (n) stays.add(n);
    else coming.push(w);
  }
  // A late preview may still be returning when a different piece is played.
  if (held && stays.has(held.n)) putBack();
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
    const why: Landing['why'] = home ? 'home' : w.place < OFF_BOARD ? 'move' : from < OFF_BOARD ? 'taken' : 'room';
    const p = n.userData.piece as Piece;
    const castle = why === 'move' && p.k === 'r' && kingMoves;
    const lift = castle ? table!.heights.k + 0.024
      : why === 'taken' || why === 'home' ? LIFT.over : why === 'room' ? LIFT.room
      : p.k === 'n' ? LIFT.over : grasp ? 0.038 : LIFT.move;
    placeLocal(w.place, there);
    glides.push({
      n, from: n.position.clone(), to: there.clone(), lift, castle, becomes,
      landing: { piece: w.p, square: w.place < OFF_BOARD ? w.place : -1, why }, at: 0, long: 0, told: false,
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
  if (home) {
    // (one after another by where each is going, white's first rank to black's last; the ones going furthest no
    // slower, so the order is all that's seen)
    glides.sort((a, b) => a.landing.square - b.landing.square);
    const apart = Math.min(HOME.apart, (HOME.most - HOME.each) / Math.max(1, glides.length - 1));
    glides.forEach((g, i) => { g.at = i * apart; g.long = HOME.each; });
    glideLong = glides.length ? (glides.length - 1) * apart + HOME.each : 0;
    return glides.length;
  }
  // A capture clears the square first. Castling carries the king, then the rook.
  const order = (g: Glide) => g.landing.why === 'move' ? (g.landing.piece.k === 'r' ? 2 : 1) : 0;
  glides.sort((a, b) => order(a) - order(b));
  let far = 0;
  for (const g of glides) if (g.landing.why === 'move') far = Math.max(far, g.from.distanceTo(g.to) / BOARD.sq);
  const duration = Math.min(GLIDE.most, GLIDE.least + GLIDE.aSquare * far);
  glideLong = 0;
  for (const g of glides) {
    g.long = g.castle ? 0.76 : g.landing.why === 'taken' ? 0.72 : grasp ? Math.max(0.52, duration) : duration;
    g.at = glideLong;
    glideLong += g.long;
  }
  return glides.length;
}

/** The pieces carried moved on by `dt` (s): lifted, carried over and set down on an eased arc, and as the last is set
 *  down, each told and the set drawn as one again. */
export function stepGlides(dt: number): void {
  shadeByLamps();
  if (!glides.length && !held) return;
  const current = glides.find(g => !g.told);
  if (held) {
    if (!held.take(held.n, true)) return;
    if (!current) {
      if (held.returning) {
        if (guidePiece(held, dt, held.origin, true)) putBack();
      } else guidePiece(held, dt, held.target, false);
      return;
    }
    // Hold the attacker out of the other hand's way while it clears a capture.
    if (current.n !== held.n) {
      if (!guidePiece(held, dt, held.park, false)) return;
    } else {
      if (!guidePiece(held, dt, current.to, true)) return;
      held = null;
      glideFor = current.at + current.long;
    }
  }
  if (current && grasp && !grasp(current.n)) return;
  glideFor += dt;
  let all = true;
  for (const g of glides) {
    if (g.told) continue;
    if (g.landing.why !== 'home' && g !== current) { all = false; continue; }
    const t = Math.max(0, Math.min(1, (glideFor - g.at) / g.long));
    if (t < 1) all = false;
    // A held piece starts and lands at rest. Lift before crossing the rank,
    // leaving extra vertical travel at each end for the crowded capture rows.
    // Clear the crown before crossing the king, even on the shorter kingside path.
    const lead = g.castle ? 0.25 : g.landing.why === 'taken' ? 0.2 : grasp ? 0.1 : 0;
    const over = lead ? smooth(Math.max(0, Math.min(1, (t - lead) / (1 - 2 * lead))))
      : t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
    const up = grasp || g.castle ? smooth(Math.min(1, Math.min(t, 1 - t) / (g.castle ? lead : 0.3))) : 1 - (2 * t - 1) ** 4;
    g.n.position.lerpVectors(g.from, g.to, over);
    g.n.position.y += g.lift * up;
    if (t >= 1) {
      if (g.landing.why !== 'home') {
        g.n.userData.moving = false;
        glideFor = g.at + g.long;
      }
      g.told = true;
      for (const tell of landed) tell(g.landing);
    }
  }
  if (all) {
    const done = settle();
    drawSet();
    for (const l of done) for (const tell of landed) tell(l);
  }
}

/** Every piece carried set down where it was going, the pawns promoted made what they become: answers each landing
 *  not yet told. */
function settle(): Landing[] {
  grasp = undefined;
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
  return done.filter((g) => !g.told).map((g) => g.landing);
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

/** Where a shadow on the board may run to from (x, z), toward (dx, dz): its frame's outer edge, which stands over it. */
export const toRim = (x: number, z: number, end: number) => (dx: number, dz: number): number =>
  Math.min((end - Math.sign(dx) * x) / Math.max(1e-6, Math.abs(dx)), (end - Math.sign(dz) * z) / Math.max(1e-6, Math.abs(dz)));
/** how far out from the board's middle the table under a piece taken is sure to reach (m) */
const TABLE_TOP = 0.41;

/** The shadows of `pieces`' pieces at rest, by the lamps of the board's room. */
function shadowsOf(t: ChessTable, pieces: Iterable<Node[]>): Geometry {
  const stood: Stood[] = [];
  for (const list of pieces) for (const n of list) {
    if (!n.userData.used || n.userData.moving || n.userData.waiting) continue;
    const { x, y, z } = n.position, k = (n.userData.piece as Piece).k;
    const room = n.userData.place < OFF_BOARD ? toRim(x, z, BOARD.sq * 4 + BOARD.frame - 0.002)
      : () => Math.max(0, TABLE_TOP - Math.hypot(x, z));
    stood.push({ x, y, z, r: FOOT[k], h: t.heights[k], room });
  }
  return shadowGeometry(stood, t.lamps ?? lampsBy(t.board));
}

/** Each board shown for the first time shaded by its room's lamps: a room's builder sets its board out before its
 *  candle is stood by it. */
function shadeByLamps(): void {
  for (const { table: t, pool: pieces, set: drawn } of sets.values()) {
    if (t.lamps || !shown(t.board)) continue;
    t.lamps = lampsBy(t.board);
    const mesh = drawn.find((one) => one.name === SHADOWS);
    if (!mesh) continue;
    mesh.geometry.dispose();
    mesh.geometry = shadowsOf(t, pieces.values());
  }
}

/** A piece's part in a merged mesh of the set (its geometry's `userData.parts`, in the order merged: chessFar.ts): the
 *  kind of piece as the pool keys it, and which of its meshes. */
export interface SetPart { kind: string; mesh: number }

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
  set.length = 0;
  board.updateMatrixWorld(true);
  const toBoard = board.matrixWorld.clone().invert(), placed = new Mat4();
  const parts = new Map<string, { material: Material; geometries: Geometry[]; from: SetPart[] }>();
  for (const [kind, list] of pool) for (const n of list) {
    const alone = standsOn(n, apart), moving = !!n.userData.moving, waiting = !!n.userData.waiting;
    n.visible = moving || (alone && !waiting);
    if (!n.userData.used || moving || waiting) continue;
    if (alone) continue;
    let nth = 0;
    n.traverse((part) => {
      const mesh = part as Mesh;
      if (!mesh.isMesh) return;
      const material = mesh.material as Material, geometry = mesh.geometry;
      const key = `${material.uuid}|${Object.keys(geometry.attributes).sort().join(',')}|${geometry.index ? 'indexed' : 'flat'}`;
      const group = parts.get(key) ?? { material, geometries: [], from: [] };
      parts.set(key, group);
      group.from.push({ kind, mesh: nth++ });
      group.geometries.push(geometry.clone().applyMatrix4(placed.multiplyMatrices(toBoard, mesh.matrixWorld)));
    });
  }
  const lay = (geometry: Geometry, material: Material, name: string): void => {
    const one = new Mesh(geometry, material);
    one.name = name;
    one.castShadow = false;
    keepApart(one);
    board.add(one);
    set.push(one);
  };
  const shadows = shadowsOf(table, pool.values());
  if (shadows.index?.count) lay(shadows, shadeMaterial(), SHADOWS);
  for (const { material, geometries, from } of parts.values()) {
    if (!geometries.length) continue;
    const merged = mergeGeometries(geometries);
    for (const geometry of geometries) geometry.dispose();
    if (!merged) continue;
    merged.userData.parts = from;
    lay(merged, material, 'chess set');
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
