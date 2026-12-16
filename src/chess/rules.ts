// The rules of chess, as plain data and nothing of the game's: the board, the legal moves, a move's notation, and how
// a game ends by the rules (checkmate, stalemate, the same position three times, fifty moves without a capture or a
// pawn's move, or too little left on the board to mate). The table at the tavern plays by it (net/chessMatch.ts), each
// player's game alike from the same moves, so both always agree on the board and on how it ended. Tested under Node
// (`rules.test.ts`, `npm run chess:test`).

/** white or black */
export type Colour = 'w' | 'b';
/** pawn, knight, bishop, rook, queen, king */
export type Kind = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
export interface Piece { readonly c: Colour; readonly k: Kind }

/** A square is 0 to 63: its rank times 8 plus its file, a1 0, h1 7, a8 56 (white's back rank is rank 0). */
export type Square = number;

export interface Position {
  /** 64 squares, a piece or null */
  board: (Piece | null)[];
  /** whose move it is */
  turn: Colour;
  /** the castlings still allowed: a subset of 'KQkq' in that order ('' none) */
  castling: string;
  /** the square a pawn just passed over by its double step (a capture en passant lands there), -1 none */
  ep: Square;
  /** half moves since the last capture or pawn's move (fifty moves each is 100) */
  halfmove: number;
  /** the move's number, 1 at the start, counted up after black's move */
  fullmove: number;
}

export interface Move { from: Square; to: Square; promo?: Kind }

/** How a game ended: who won (null a draw) and why. */
export interface Ending {
  winner: Colour | null;
  why: 'checkmate' | 'resigned' | 'stalemate' | 'repetition' | 'fifty' | 'material' | 'agreed';
}

export const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

export const other = (c: Colour): Colour => (c === 'w' ? 'b' : 'w');
export const fileOf = (sq: Square): number => sq & 7;
export const rankOf = (sq: Square): number => sq >> 3;
/** 'e4' for 28 */
export const squareName = (sq: Square): string => 'abcdefgh'[fileOf(sq)] + String(rankOf(sq) + 1);
/** 28 for 'e4' (-1: not a square) */
export function squareAt(name: string): Square {
  if (!/^[a-h][1-8]$/.test(name)) return -1;
  return (Number(name[1]) - 1) * 8 + 'abcdefgh'.indexOf(name[0]);
}
/** whether a square is a dark one (a1 is) */
export const darkSquare = (sq: Square): boolean => (fileOf(sq) + rankOf(sq)) % 2 === 0;

const KNIGHT = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];
const KING = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
const STRAIGHT = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const DIAGONAL = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
const PROMOTIONS: Kind[] = ['q', 'r', 'b', 'n'];

/** The square `df` files and `dr` ranks from `sq` (-1: off the board). */
function step(sq: Square, df: number, dr: number): Square {
  const f = fileOf(sq) + df, r = rankOf(sq) + dr;
  return f < 0 || f > 7 || r < 0 || r > 7 ? -1 : r * 8 + f;
}

// --- the position as text (FEN) ---------------------------------------------------------------------

const LETTERS: Record<Kind, string> = { p: 'p', n: 'n', b: 'b', r: 'r', q: 'q', k: 'k' };

/** A position from its FEN (throws on one that isn't). */
export function fromFen(fen: string): Position {
  const [rows, turn, castling, ep, half, full] = fen.trim().split(/\s+/);
  const ranks = rows?.split('/') ?? [];
  if (ranks.length !== 8) throw new Error(`not a position: ${fen}`);
  const board: (Piece | null)[] = new Array(64).fill(null);
  ranks.forEach((row, i) => {
    const r = 7 - i;
    let f = 0;
    for (const ch of row) {
      if (/[1-8]/.test(ch)) f += Number(ch);
      else {
        const k = ch.toLowerCase() as Kind;
        if (!(k in LETTERS) || f > 7) throw new Error(`not a position: ${fen}`);
        board[r * 8 + f++] = { c: ch === k ? 'b' : 'w', k };
      }
    }
    if (f !== 8) throw new Error(`not a position: ${fen}`);
  });
  if (turn !== 'w' && turn !== 'b') throw new Error(`not a position: ${fen}`);
  return {
    board, turn,
    castling: castling && castling !== '-' ? 'KQkq'.split('').filter((c) => castling.includes(c)).join('') : '',
    ep: ep && ep !== '-' ? squareAt(ep) : -1,
    halfmove: Number(half ?? 0) || 0,
    fullmove: Number(full ?? 1) || 1,
  };
}

/** The position's FEN. */
export function toFen(pos: Position): string {
  const rows: string[] = [];
  for (let r = 7; r >= 0; r--) {
    let row = '', empty = 0;
    for (let f = 0; f < 8; f++) {
      const p = pos.board[r * 8 + f];
      if (!p) { empty++; continue; }
      if (empty) { row += empty; empty = 0; }
      row += p.c === 'w' ? p.k.toUpperCase() : p.k;
    }
    rows.push(row + (empty ? empty : ''));
  }
  const ep = pos.ep >= 0 ? squareName(pos.ep) : '-';
  return `${rows.join('/')} ${pos.turn} ${pos.castling || '-'} ${ep} ${pos.halfmove} ${pos.fullmove}`;
}

// --- attacks and moves -------------------------------------------------------------------------------

/** Whether a piece of `by` attacks `sq`. */
export function attacked(pos: Position, sq: Square, by: Colour): boolean {
  const b = pos.board;
  const is = (s: Square, k: Kind) => s >= 0 && b[s]?.c === by && b[s]?.k === k;
  // (a pawn of `by` attacks from one rank behind, as it moves)
  const back = by === 'w' ? -1 : 1;
  if (is(step(sq, -1, back), 'p') || is(step(sq, 1, back), 'p')) return true;
  if (KNIGHT.some(([df, dr]) => is(step(sq, df, dr), 'n'))) return true;
  if (KING.some(([df, dr]) => is(step(sq, df, dr), 'k'))) return true;
  const slides = (dirs: number[][], kinds: Kind[]) => dirs.some(([df, dr]) => {
    for (let s = step(sq, df, dr); s >= 0; s = step(s, df, dr)) {
      const p = b[s];
      if (p) return p.c === by && kinds.includes(p.k);
    }
    return false;
  });
  return slides(STRAIGHT, ['r', 'q']) || slides(DIAGONAL, ['b', 'q']);
}

/** The square of `c`'s king (-1: none, a position set up without one). */
export const kingOf = (pos: Position, c: Colour): Square => pos.board.findIndex((p) => p?.c === c && p.k === 'k');

/** Whether `c`'s king is in check. */
export function inCheck(pos: Position, c: Colour): boolean {
  const k = kingOf(pos, c);
  return k >= 0 && attacked(pos, k, other(c));
}

/** The moves of the piece on `from` by how it moves, before whether they leave its own king in check. */
export function pseudoMoves(pos: Position, from: Square): Move[] {
  const b = pos.board, p = b[from];
  if (!p || p.c !== pos.turn) return [];
  const out: Move[] = [];
  const enemy = (s: Square) => s >= 0 && !!b[s] && b[s]!.c !== p.c;
  const free = (s: Square) => s >= 0 && !b[s];
  if (p.k === 'p') {
    const dir = p.c === 'w' ? 1 : -1, last = p.c === 'w' ? 7 : 0, home = p.c === 'w' ? 1 : 6;
    const add = (to: Square) => {
      if (rankOf(to) === last) for (const promo of PROMOTIONS) out.push({ from, to, promo });
      else out.push({ from, to });
    };
    const one = step(from, 0, dir);
    if (free(one)) {
      add(one);
      const two = step(from, 0, 2 * dir);
      if (rankOf(from) === home && free(two)) out.push({ from, to: two });
    }
    for (const df of [-1, 1]) {
      const to = step(from, df, dir);
      if (enemy(to) || (to >= 0 && to === pos.ep)) add(to);
    }
    return out;
  }
  const jumps = p.k === 'n' ? KNIGHT : p.k === 'k' ? KING : null;
  if (jumps) {
    for (const [df, dr] of jumps) {
      const to = step(from, df, dr);
      if (free(to) || enemy(to)) out.push({ from, to });
    }
  } else {
    const dirs = p.k === 'r' ? STRAIGHT : p.k === 'b' ? DIAGONAL : [...STRAIGHT, ...DIAGONAL];
    for (const [df, dr] of dirs) {
      for (let to = step(from, df, dr); to >= 0; to = step(to, df, dr)) {
        if (free(to)) out.push({ from, to });
        else { if (enemy(to)) out.push({ from, to }); break; }
      }
    }
  }
  if (p.k === 'k') {
    // castling: the king and the rook unmoved (the rights), the squares between them empty, and the king not in check
    // nor passing over or landing on a square attacked
    const base = p.c === 'w' ? 0 : 56, them = other(p.c);
    const [short, long] = p.c === 'w' ? ['K', 'Q'] : ['k', 'q'];
    const rook = (s: Square) => b[s]?.c === p.c && b[s]?.k === 'r';
    if (from === base + 4 && !attacked(pos, from, them)) {
      if (pos.castling.includes(short) && rook(base + 7) && free(base + 5) && free(base + 6)
        && !attacked(pos, base + 5, them) && !attacked(pos, base + 6, them)) out.push({ from, to: base + 6 });
      if (pos.castling.includes(long) && rook(base) && free(base + 1) && free(base + 2) && free(base + 3)
        && !attacked(pos, base + 3, them) && !attacked(pos, base + 2, them)) out.push({ from, to: base + 2 });
    }
  }
  return out;
}

/** The rook's part of a legal castle, given the moving piece and the king's move. */
export function castlingRook(piece: Piece | null, move: Move): Move | null {
  if (piece?.k !== 'k' || Math.abs(move.to - move.from) !== 2) return null;
  return { from: move.from + (move.to > move.from ? 3 : -4), to: (move.from + move.to) / 2 };
}

/** Resolve board input only. Move history and the wire always use the king's landing square. */
export function boardDestination(game: ChessGame, from: Square, target: Square): Square | null {
  const piece = game.pos.board[from];
  return game.legal(from).find(m => m.to === target || castlingRook(piece, m)?.from === target)?.to ?? null;
}

/** The position after `move`, which must be one of `legalMoves(pos)` (it isn't checked here). */
export function play(pos: Position, move: Move): Position {
  const board = pos.board.slice();
  const p = board[move.from]!;
  const captured = board[move.to];
  board[move.from] = null;
  board[move.to] = move.promo && p.k === 'p' ? { c: p.c, k: move.promo } : p;
  // en passant: the pawn passed takes the one behind the square it lands on
  if (p.k === 'p' && move.to === pos.ep && !captured) board[move.to + (p.c === 'w' ? -8 : 8)] = null;
  // castling: the rook comes round the king
  const rook = castlingRook(p, move);
  if (rook) {
    board[rook.to] = board[rook.from];
    board[rook.from] = null;
  }
  // castling rights lost: a king moved, or a rook moved from its corner or was taken there
  let castling = pos.castling;
  const drop = (letters: string) => { for (const l of letters) castling = castling.replace(l, ''); };
  if (p.k === 'k') drop(p.c === 'w' ? 'KQ' : 'kq');
  const corners: Record<number, string> = { 0: 'Q', 7: 'K', 56: 'q', 63: 'k' };
  if (corners[move.from] !== undefined) drop(corners[move.from]);
  if (corners[move.to] !== undefined) drop(corners[move.to]);
  const double = p.k === 'p' && Math.abs(move.to - move.from) === 16;
  return {
    board,
    turn: other(pos.turn),
    castling,
    ep: double ? (move.from + move.to) / 2 : -1,
    halfmove: p.k === 'p' || captured ? 0 : pos.halfmove + 1,
    fullmove: pos.fullmove + (pos.turn === 'b' ? 1 : 0),
  };
}

/** The legal moves of the side to move (of the piece on `from` alone, if given). */
export function legalMoves(pos: Position, from?: Square): Move[] {
  const froms = from === undefined ? [...Array(64).keys()] : [from];
  const out: Move[] = [];
  for (const f of froms) {
    for (const m of pseudoMoves(pos, f)) if (!inCheck(play(pos, m), pos.turn)) out.push(m);
  }
  return out;
}

/** The legal move from `from` to `to` (promoting to `promo`, a queen if not said), or null if there's none. */
export function findMove(pos: Position, from: Square, to: Square, promo?: Kind): Move | null {
  const matches = legalMoves(pos, from).filter((m) => m.to === to);
  if (!matches.length) return null;
  return matches.find((m) => !m.promo || m.promo === (promo ?? 'q')) ?? null;
}

/** Whether the move from `from` to `to` is a pawn's that promotes (the player then picks the piece). */
export const promotes = (pos: Position, from: Square, to: Square): boolean =>
  legalMoves(pos, from).some((m) => m.to === to && !!m.promo);

// --- notation ---------------------------------------------------------------------------------------

/** The move in the usual short notation (SAN): 'e4', 'Nxf3', 'exd5', 'O-O', 'e8=Q+', 'Qh7#'. */
export function san(pos: Position, move: Move): string {
  const p = pos.board[move.from]!;
  const after = play(pos, move);
  const mate = inCheck(after, after.turn) ? (legalMoves(after).length ? '+' : '#') : '';
  if (p.k === 'k' && Math.abs(move.to - move.from) === 2) return (move.to > move.from ? 'O-O' : 'O-O-O') + mate;
  const takes = !!pos.board[move.to] || (p.k === 'p' && move.to === pos.ep);
  let text = '';
  if (p.k === 'p') {
    if (takes) text = 'abcdefgh'[fileOf(move.from)];
  } else {
    text = p.k.toUpperCase();
    // which of two alike pieces: its file if that tells them apart, else its rank, else both
    const rivals = legalMoves(pos).filter((m) => m.to === move.to && m.from !== move.from
      && pos.board[m.from]?.k === p.k);
    if (rivals.length) {
      const sameFile = rivals.some((m) => fileOf(m.from) === fileOf(move.from));
      const sameRank = rivals.some((m) => rankOf(m.from) === rankOf(move.from));
      if (!sameFile) text += 'abcdefgh'[fileOf(move.from)];
      else if (!sameRank) text += String(rankOf(move.from) + 1);
      else text += squareName(move.from);
    }
  }
  if (takes) text += 'x';
  text += squareName(move.to);
  if (move.promo) text += '=' + move.promo.toUpperCase();
  return text + mate;
}

// --- a game ----------------------------------------------------------------------------------------

/** The position for the threefold rule: the pieces, whose move, the castlings, and en passant only when a pawn could
 *  take that way (FIDE's "same position"). */
export function repetitionKey(pos: Position): string {
  const ep = pos.ep >= 0 && legalMoves(pos).some((m) => m.to === pos.ep && pos.board[m.from]?.k === 'p') ? pos.ep : -1;
  return `${toFen(pos).split(' ').slice(0, 3).join(' ')} ${ep}`;
}

/** Whether neither side has enough left to mate by any moves: kings alone, a king and one bishop or knight against a
 *  king, or kings and bishops all on squares of one colour. */
export function deadPosition(pos: Position): boolean {
  const rest = pos.board.map((p, sq) => ({ p, sq })).filter(({ p }) => p && p.k !== 'k');
  if (rest.length === 0) return true;
  if (rest.length === 1 && (rest[0].p!.k === 'n' || rest[0].p!.k === 'b')) return true;
  if (rest.every(({ p }) => p!.k === 'b')) {
    const dark = rest.map(({ sq }) => darkSquare(sq));
    return dark.every((d) => d === dark[0]);
  }
  return false;
}

/** A game from its start: the position as it stands, the moves made (and as written), how often each position stood,
 *  and how it ended (null: still on). Every game at the table is made of its moves alone, so two games given the same
 *  moves stand the same. */
export class ChessGame {
  pos: Position;
  readonly moves: Move[] = [];
  readonly sans: string[] = [];
  ending: Ending | null = null;
  private readonly seen = new Map<string, number>();

  constructor(fen = START_FEN) {
    this.pos = fromFen(fen);
    this.count();
    this.judge();
  }

  /** whose move it is */
  get turn(): Colour { return this.pos.turn; }

  /** The legal moves now (none once the game is over). */
  legal(from?: Square): Move[] { return this.ending ? [] : legalMoves(this.pos, from); }

  /** Makes the move from `from` to `to` (a promotion to `promo`, a queen if not said) if it's legal; returns its
   *  notation, or null if it isn't (nothing changes). */
  move(from: Square, to: Square, promo?: Kind): string | null {
    if (this.ending) return null;
    const m = findMove(this.pos, from, to, promo);
    if (!m) return null;
    const text = san(this.pos, m);
    this.pos = play(this.pos, m);
    this.moves.push(m);
    this.sans.push(text);
    this.count();
    this.judge();
    return text;
  }

  /** `c` gives up: the other side wins. */
  resign(c: Colour): void { if (!this.ending) this.ending = { winner: other(c), why: 'resigned' }; }

  /** Both players agreed to a draw. */
  agreeDraw(): void { if (!this.ending) this.ending = { winner: null, why: 'agreed' }; }

  /** the last move made (null: none yet) */
  get last(): Move | null { return this.moves[this.moves.length - 1] ?? null; }

  private count(): void {
    const key = repetitionKey(this.pos);
    this.seen.set(key, (this.seen.get(key) ?? 0) + 1);
  }

  /** How the rules end the game as it stands (left as it is if already over). */
  private judge(): void {
    if (this.ending) return;
    if (!legalMoves(this.pos).length) {
      this.ending = inCheck(this.pos, this.pos.turn)
        ? { winner: other(this.pos.turn), why: 'checkmate' }
        : { winner: null, why: 'stalemate' };
    } else if (deadPosition(this.pos)) this.ending = { winner: null, why: 'material' };
    else if ((this.seen.get(repetitionKey(this.pos)) ?? 0) >= 3) this.ending = { winner: null, why: 'repetition' };
    else if (this.pos.halfmove >= 100) this.ending = { winner: null, why: 'fifty' };
  }
}

/** The ending in words, for the side `me` (null: a watcher): 'You won by checkmate', 'White won: black resigned'. */
export function endingText(e: Ending, me: Colour | null = null): string {
  const DRAWS: Record<string, string> = {
    stalemate: 'Draw by stalemate', repetition: 'Draw: the same position three times',
    fifty: 'Draw: fifty moves without a capture or a pawn move', material: 'Draw: too little left to mate',
    agreed: 'Draw agreed',
  };
  if (!e.winner) return DRAWS[e.why];
  const name = (c: Colour) => (c === 'w' ? 'White' : 'Black');
  if (me) {
    const won = e.winner === me;
    if (e.why === 'resigned') return won ? 'You won: they resigned' : 'You resigned';
    return won ? 'You won by checkmate' : 'Checkmate: you lost';
  }
  return e.why === 'resigned' ? `${name(e.winner)} won: ${name(other(e.winner)).toLowerCase()} resigned`
    : `${name(e.winner)} won by checkmate`;
}
