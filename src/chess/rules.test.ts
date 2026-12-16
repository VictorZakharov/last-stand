// The rules of chess (rules.ts): the moves counted from known positions to a depth (perft, the counts every chess
// program is checked against), and each way a game ends.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  boardDestination, ChessGame, START_FEN, deadPosition, endingText, fromFen, legalMoves, play, promotes, san, squareAt, toFen,
  type Position,
} from './rules.ts';

/** the leaf positions `depth` moves deep */
function perft(pos: Position, depth: number): number {
  if (depth === 0) return 1;
  const moves = legalMoves(pos);
  if (depth === 1) return moves.length;
  let n = 0;
  for (const m of moves) n += perft(play(pos, m), depth - 1);
  return n;
}

/** a game after moves given as from-to pairs ('e2e4', 'e7e8q') */
function after(moves: string, fen = START_FEN): ChessGame {
  const g = new ChessGame(fen);
  for (const mv of moves.split(/\s+/).filter(Boolean)) {
    const text = g.move(squareAt(mv.slice(0, 2)), squareAt(mv.slice(2, 4)), (mv[4] as 'q' | undefined));
    assert.ok(text, `${mv} should be legal`);
  }
  return g;
}

test('perft from the start: 20, 400, 8902', () => {
  const pos = fromFen(START_FEN);
  assert.equal(perft(pos, 1), 20);
  assert.equal(perft(pos, 2), 400);
  assert.equal(perft(pos, 3), 8902);
});

test('perft of "Kiwipete" (castling, en passant, promotion, pins): 48, 2039', () => {
  const pos = fromFen('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1');
  assert.equal(perft(pos, 1), 48);
  assert.equal(perft(pos, 2), 2039);
});

test('perft of the en passant pin position: 14, 191, 2812', () => {
  const pos = fromFen('8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1');
  assert.equal(perft(pos, 1), 14);
  assert.equal(perft(pos, 2), 191);
  assert.equal(perft(pos, 3), 2812);
});

test('perft of the promotion position: 6, 264, 9467', () => {
  const pos = fromFen('r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1');
  assert.equal(perft(pos, 1), 6);
  assert.equal(perft(pos, 2), 264);
  assert.equal(perft(pos, 3), 9467);
});

test('perft of a position with a promotion into check: 44, 1486', () => {
  const pos = fromFen('rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8');
  assert.equal(perft(pos, 1), 44);
  assert.equal(perft(pos, 2), 1486);
});

test('a FEN read and written again is the same', () => {
  for (const fen of [START_FEN, 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1',
    'rnbqkbnr/pp1ppppp/8/2p5/4P3/8/PPPP1PPP/RNBQKBNR w KQkq c6 0 2']) assert.equal(toFen(fromFen(fen)), fen);
});

test('the fool\'s mate ends the game, black the winner', () => {
  const g = after('f2f3 e7e5 g2g4 d8h4');
  assert.deepEqual(g.ending, { winner: 'b', why: 'checkmate' });
  assert.equal(g.sans.at(-1), 'Qh4#');
  assert.equal(g.legal().length, 0);
  assert.equal(g.move(squareAt('a2'), squareAt('a3')), null, 'no move after the end');
});

test('a stalemate is a draw', () => {
  const g = new ChessGame('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1');
  assert.deepEqual(g.ending, { winner: null, why: 'stalemate' });
});

test('the same position three times is a draw', () => {
  const g = after('g1f3 g8f6 f3g1 f6g8 g1f3 g8f6 f3g1');
  assert.equal(g.ending, null, 'twice is not yet');
  g.move(squareAt('f6'), squareAt('g8'));
  assert.deepEqual(g.ending, { winner: null, why: 'repetition' });
});

test('fifty moves each without a capture or a pawn move is a draw', () => {
  const g = new ChessGame('8/8/8/4k3/8/8/R7/4K3 w - - 99 80');
  assert.equal(g.ending, null);
  g.move(squareAt('a2'), squareAt('a3'));
  assert.deepEqual(g.ending, { winner: null, why: 'fifty' });
});

test('too little to mate is a draw: lone kings, a minor piece, bishops all on one colour', () => {
  assert.ok(deadPosition(fromFen('8/8/8/4k3/8/8/8/4K3 w - - 0 1')));
  assert.ok(deadPosition(fromFen('8/8/8/4k3/8/8/8/2N1K3 w - - 0 1')));
  assert.ok(deadPosition(fromFen('8/8/8/4k3/8/8/5b2/2B1K3 w - - 0 1')), 'c1 and f2 are both dark');
  assert.ok(!deadPosition(fromFen('8/8/8/4k3/8/8/4b3/2B1K3 w - - 0 1')), 'bishops on both colours can mate');
  assert.ok(!deadPosition(fromFen('8/8/8/4k3/8/8/8/1NN1K3 w - - 0 1')), 'two knights are left to play on');
  assert.ok(!deadPosition(fromFen('8/8/8/4k3/8/8/P7/4K3 w - - 0 1')));
  const g = after('e1d2', '4k3/8/8/8/8/8/3q4/4K3 w - - 0 1');
  assert.deepEqual(g.ending, { winner: null, why: 'material' }, 'the king taking the last piece leaves kings alone');
});

test('a capture en passant takes the pawn passed, and only right away', () => {
  const g = after('e2e4 a7a6 e4e5 d7d5');
  assert.equal(g.move(squareAt('e5'), squareAt('d6')), 'exd6');
  assert.equal(g.pos.board[squareAt('d5')], null);
  const late = after('e2e4 a7a6 e4e5 d7d5 a2a3 a6a5');
  assert.equal(late.move(squareAt('e5'), squareAt('d6')), null);
});

test('only a legal castle can target a friendly rook and it records one normal king move', () => {
  for (const color of ['w', 'b']) for (const short of [true, false]) {
    const game = new ChessGame(`r3k2r/8/8/8/8/8/8/R3K2R ${color} KQkq - 0 1`);
    const sq = (file: string) => squareAt(file + (color === 'w' ? '1' : '8'));
    const king = sq('e'), rook = sq(short ? 'h' : 'a'), end = sq(short ? 'g' : 'c');
    assert.equal(game.move(king, rook), null);
    assert.equal(boardDestination(game, rook, king), null);
    assert.equal(boardDestination(game, king, end), end);
    const to = boardDestination(game, king, rook);
    assert.equal(to, end);
    assert.equal(game.move(king, to), short ? 'O-O' : 'O-O-O');
    assert.equal(game.moves.length, 1);
    assert.equal(game.last?.to, end);
    assert.equal(game.pos.board[end]?.k, 'k');
    assert.equal(game.pos.board[sq(short ? 'f' : 'd')]?.k, 'r');
    assert.equal(game.pos.board[king], null);
    assert.equal(game.pos.board[rook], null);
  }
});

test('targeting friendly pieces cannot bypass blockers, lost rights or check', () => {
  const e1 = squareAt('e1'), h1 = squareAt('h1');
  for (const game of [new ChessGame(), ...['4r2k', '5r1k', '6rk'].map(row =>
    new ChessGame(row + '/8/8/8/8/8/8/4K2R w K - 0 1')), new ChessGame('7k/8/8/8/8/8/8/4K2R w - - 0 1')]) {
    assert.equal(boardDestination(game, e1, h1), null);
  }
  assert.equal(boardDestination(new ChessGame(), e1, squareAt('f1')), null);
  assert.equal(boardDestination(new ChessGame(), squareAt('b1'), squareAt('d2')), null);
});

test('castling: both sides, never out of, through or into check', () => {
  const open = 'r3k2r/p7/8/8/8/8/8/R3K2R w KQkq - 0 1';
  assert.equal(after('e1g1', open).sans[0], 'O-O');
  assert.equal(after('e1c1', open).pos.board[squareAt('d1')]?.k, 'r');
  // a rook on f8 watches f1: no short castling
  assert.equal(new ChessGame('5r1k/8/8/8/8/8/8/R3K2R w KQ - 0 1').move(squareAt('e1'), squareAt('g1')), null);
  // in check: no castling at all
  assert.equal(new ChessGame('4r2k/8/8/8/8/8/8/R3K2R w KQ - 0 1').move(squareAt('e1'), squareAt('c1')), null);
  // the king moved and back: no more castling
  const g = after('e1f1 a7a6 f1e1 a6a5', open);
  assert.equal(g.pos.castling, 'kq');
  assert.equal(g.move(squareAt('e1'), squareAt('g1')), null);
});

test('a pawn promotes to the piece picked, a queen if none is', () => {
  const fen = '8/P6k/8/8/8/8/8/4K3 w - - 0 1';
  assert.ok(promotes(fromFen(fen), squareAt('a7'), squareAt('a8')));
  assert.equal(after('a7a8', fen).pos.board[squareAt('a8')]?.k, 'q');
  const knight = new ChessGame(fen);
  assert.equal(knight.move(squareAt('a7'), squareAt('a8'), 'n'), 'a8=N');
});

test('the notation tells two alike pieces apart', () => {
  const pos = fromFen('4k3/8/8/8/8/8/8/N3K2N w - - 0 1');
  assert.equal(san(pos, { from: squareAt('a1'), to: squareAt('b3') }), 'Nb3');
  const two = fromFen('4k3/8/8/8/8/8/8/R4RK1 w - - 0 1');
  assert.equal(san(two, { from: squareAt('a1'), to: squareAt('d1') }), 'Rad1');
  const ranks = fromFen('7k/R7/8/8/8/8/8/R3K3 w - - 0 1');
  assert.equal(san(ranks, { from: squareAt('a1'), to: squareAt('a5') }), 'R1a5');
});

test('a move not legal changes nothing', () => {
  const g = new ChessGame();
  assert.equal(g.move(squareAt('e2'), squareAt('e5')), null);
  assert.equal(g.move(squareAt('e7'), squareAt('e5')), null, 'not black\'s move');
  assert.equal(g.moves.length, 0);
  assert.equal(toFen(g.pos), START_FEN);
});

test('a pinned piece can\'t move off its line', () => {
  const g = new ChessGame('4k3/4r3/8/8/8/8/4N3/4K3 w - - 0 1');
  assert.equal(g.legal(squareAt('e2')).length, 0);
});

test('resigning and a draw agreed end the game', () => {
  const r = new ChessGame();
  r.resign('w');
  assert.deepEqual(r.ending, { winner: 'b', why: 'resigned' });
  assert.equal(endingText(r.ending!, 'w'), 'You resigned');
  assert.equal(endingText(r.ending!, 'b'), 'You won: they resigned');
  assert.equal(endingText(r.ending!), 'Black won: white resigned');
  const d = new ChessGame();
  d.agreeDraw();
  assert.deepEqual(d.ending, { winner: null, why: 'agreed' });
  d.resign('b');
  assert.deepEqual(d.ending, { winner: null, why: 'agreed' }, 'an ended game stays ended');
});

test('two games given the same moves stand the same', () => {
  const moves = 'e2e4 e7e5 g1f3 b8c6 f1b5 a7a6 b5c6 d7c6 e1g1';
  assert.equal(toFen(after(moves).pos), toFen(after(moves).pos));
  assert.deepEqual(after(moves).sans, ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6', 'Bxc6', 'dxc6', 'O-O']);
});
