// What each side has taken in a game, read from the position alone (Kenneth: "when you eat a piece, have it placed on
// the side of the board"): the tavern's table sets each side's catch beside its own half of the board
// (world/chessTable.ts), and set out from the position it is right after a reload, a rejoin or a new game, where a
// list of the captures as they came would have to be kept and sent. What a side lacks against the start's set is what
// the other took: a pawn promoted is a pawn gone and a piece more, so each piece over the start's count is a pawn
// that went up the board, not one taken.
import { other, type Colour, type Kind, type Piece } from './rules.ts';

/** each kind's count in a side's set at the start */
export const START_SET: Readonly<Record<Kind, number>> = { p: 8, n: 2, b: 2, r: 2, q: 1, k: 1 };
/** the kinds a side can take, the most valuable first (the order its catch is set out in) */
export const TAKEN_ORDER: readonly Kind[] = ['q', 'r', 'b', 'n', 'p'];

/** Each side's catch on `board` (64 squares, a1 first): the kinds of the other side's pieces it has taken, the most
 *  valuable first (a king never). */
export function takenBy(board: readonly (Piece | null)[]): Record<Colour, Kind[]> {
  const count: Record<Colour, Record<Kind, number>> = {
    w: { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 },
    b: { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 },
  };
  for (const p of board) if (p) count[p.c][p.k]++;
  const taken = { w: [] as Kind[], b: [] as Kind[] };
  for (const c of ['w', 'b'] as const) {
    const left = count[c];
    // (the pieces over the start's count: pawns promoted, still on the board as what they became)
    let promoted = 0;
    for (const k of ['n', 'b', 'r', 'q'] as const) promoted += Math.max(0, left[k] - START_SET[k]);
    const lost: Record<Kind, number> = {
      p: Math.max(0, START_SET.p - left.p - promoted),
      n: Math.max(0, START_SET.n - left.n), b: Math.max(0, START_SET.b - left.b),
      r: Math.max(0, START_SET.r - left.r), q: Math.max(0, START_SET.q - left.q), k: 0,
    };
    const by = taken[other(c)];
    for (const k of TAKEN_ORDER) for (let i = 0; i < lost[k]; i++) by.push(k);
  }
  return taken;
}
