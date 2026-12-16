import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ChessCommentary } from './hollis.ts';
import { ChessGame, squareAt, type Colour } from './rules.ts';

function table(hero: Colour, fen?: string) {
  const game = new ChessGame(fen), voice = new ChessCommentary();
  function hear() {
    const line = voice.hear(game, hero);
    assert.equal(voice.hear(game, hero), null, 'same frame repeated');
    return line;
  }
  assert.equal(hear(), hero === 'w' ? 'white' : 'black');
  return { game, hear, play(moves: string) {
    return moves.split(' ').map(m => {
      assert.ok(game.move(squareAt(m.slice(0, 2)), squareAt(m.slice(2))), m);
      return hear();
    });
  } };
}

test('Hollis speaks from his side of the board and gives mate priority', () => {
  for (const side of ['w', 'b'] as const) {
    const t = table(side);
    assert.deepEqual(t.play('f2f3 e7e5 g2g4 d8h4'), [null, null, null, side === 'w' ? 'mate' : 'lost']);
    const u = table(side);
    assert.equal(u.play('e2e4 d7d5 f1b5').at(-1), side === 'w' ? 'checked' : 'check');
  }
});
test('Hollis recognises each ending even without another move', () => {
  const t = table('b');
  t.game.resign('b');
  assert.equal(t.hear(), 'resign');
  const u = table('w');
  u.game.agreeDraw();
  assert.equal(u.hear(), 'accept');
  assert.equal(u.game.ending?.winner, null);
  const v = table('w');
  assert.equal(v.play('g1f3 g8f6 f3g1 f6g8 g1f3 g8f6 f3g1 f6g8').at(-1), 'draw');
});
test('a refusal speaks once per offer, even during a move or twice on the same turn', () => {
  const voice = new ChessCommentary(), game = new ChessGame();
  for (const offer of [true, false, true, false]) {
    assert.equal(voice.hear(game, 'w', offer), offer ? 'decline' : null);
  }
  assert.ok(game.move(squareAt('e2'), squareAt('e4')));
  assert.equal(voice.hear(game, 'w', true), 'decline');
  assert.equal(voice.hear(game, 'w'), null);
  assert.equal(game.ending, null);
});

test('Hollis spots captures, promotions and castling and leaves quiet moves alone', () => {
  assert.deepEqual(table('b').play('e2e4 d7d5 e4d5 d8d5'), [null, null, 'take', null]);
  assert.deepEqual(table('w').play('e2e4 d7d5 e4d5 d8d5'), [null, null, null, 'trade']);
  assert.deepEqual(table('w', 'k7/8/8/8/3q4/8/3R4/7K w - - 0 1').play('d2d4'), ['queen']);
  assert.deepEqual(table('w', 'k7/8/8/8/3r4/8/3R4/7K w - - 0 1').play('d2d4'), ['brilliant']);
  assert.deepEqual(table('w', '7k/P7/8/8/8/8/8/7K w - - 0 1').play('a7a8'), ['promote']);
  assert.deepEqual(table('w', 'k7/8/8/8/8/8/8/4K2R w K - 0 1').play('e1g1'), ['castle']);
});
