// What each side has taken (taken.ts), read from the position: the start's set less what's left, a promoted pawn
// counted as the pawn it was, and nothing at all at a new game's start.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ChessGame, START_FEN, fromFen, squareAt } from './rules.ts';
import { takenBy } from './taken.ts';

/** what each side has taken on the position of `fen` */
const takenOn = (fen: string) => takenBy(fromFen(fen).board);

/** a game after moves given as from-to pairs ('e2e4', 'b7a8q') */
function after(moves: string, fen = START_FEN): ChessGame {
  const g = new ChessGame(fen);
  for (const mv of moves.split(/\s+/).filter(Boolean)) {
    const text = g.move(squareAt(mv.slice(0, 2)), squareAt(mv.slice(2, 4)), (mv[4] as 'q' | 'n' | undefined));
    assert.ok(text, `${mv} should be legal`);
  }
  return g;
}

test('nothing taken at the start (a new game clears the catch)', () => {
  assert.deepEqual(takenOn(START_FEN), { w: [], b: [] });
});

test('a capture is the taker\'s, a pawn taken en passant too', () => {
  assert.deepEqual(takenBy(after('e2e4 d7d5 e4d5').pos.board), { w: ['p'], b: [] });
  assert.deepEqual(takenBy(after('e2e4 a7a6 e4e5 d7d5 e5d6').pos.board), { w: ['p'], b: [] });
  assert.deepEqual(takenBy(after('e2e4 d7d5 e4d5 d8d5').pos.board), { w: ['p'], b: ['p'] });
});

test('the catch is set out the most valuable first, pawns last', () => {
  // (black without its queen, a rook, a knight and two pawns; white without a bishop)
  assert.deepEqual(takenOn('r1b1kbn1/pp1ppp1p/8/8/8/8/PPPPPPPP/RN1QKBNR w KQq - 0 1'),
    { w: ['q', 'r', 'n', 'p', 'p'], b: ['b'] });
});

test('a pawn promoted is no pawn taken, and taking on the last rank counts the piece taken', () => {
  // (white's pawn on b7 took black's b-pawn on its way: it takes the rook on a8 and becomes a queen)
  const g = after('b7a8q', 'rnbqkbnr/pPpppppp/8/8/8/8/P1PPPPPP/RNBQKBNR w KQkq - 0 1');
  assert.deepEqual(takenBy(g.pos.board), { w: ['r', 'p'], b: [] });
  // (and a knight chosen instead counts the same)
  assert.deepEqual(takenBy(after('b7a8n', 'rnbqkbnr/pPpppppp/8/8/8/8/P1PPPPPP/RNBQKBNR w KQkq - 0 1').pos.board),
    { w: ['r', 'p'], b: [] });
});

test('a promoted piece taken shows as the pawn it was', () => {
  // (white has promoted a pawn (seven left) and its queen of the two is gone: one queen, seven pawns)
  assert.deepEqual(takenOn('1nbqkbnr/pppppppp/8/8/8/8/P1PPPPPP/RNBQKBNR w KQk - 0 1'), { w: ['r'], b: ['p'] });
  // (a pawn made a third knight while both its knights are still on: no pawn taken; one of the three taken: a pawn)
  assert.deepEqual(takenOn('rnbqkbnr/pppppppp/8/8/8/2N5/P1PPPPPP/RNBQKBNR w KQkq - 0 1').b, []);
  assert.deepEqual(takenOn('rnbqkbnr/pppppppp/8/8/8/2N5/P1PPPPPP/RNBQKB1R w KQkq - 0 1').b, ['p']);
});

test('at most fifteen a side, never a king', () => {
  assert.deepEqual(takenOn('4k3/8/8/8/8/8/8/4K3 w - - 0 1'), {
    w: ['q', 'r', 'r', 'b', 'b', 'n', 'n', 'p', 'p', 'p', 'p', 'p', 'p', 'p', 'p'],
    b: ['q', 'r', 'r', 'b', 'b', 'n', 'n', 'p', 'p', 'p', 'p', 'p', 'p', 'p', 'p'],
  });
});
