import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fromFen, legalMoves, START_FEN } from './rules.ts';
import { GHOST_LEVEL_IDS, ghostMove, ghostTakesDraw } from './ghost.ts';

const same = (a: { from: number; to: number } | null, b: { from: number; to: number }) =>
  !!a && a.from === b.from && a.to === b.to;

test('every level answers a legal move from the start', () => {
  const pos = fromFen(START_FEN);
  for (const level of GHOST_LEVEL_IDS) {
    const m = ghostMove(pos, level);
    assert.ok(m && legalMoves(pos).some((l) => same(m, l)), level);
  }
});

test('no move where none is legal', () => {
  // (black mated: Rd8#)
  assert.equal(ghostMove(fromFen('3R2k1/5ppp/8/8/8/8/5PPP/6K1 b - - 0 1'), 'shade'), null);
});

test('from the Shade up it mates in one', () => {
  const pos = fromFen('6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1');
  for (const level of ['shade', 'wraith', 'revenant'] as const) {
    for (let i = 0; i < 5; i++) assert.ok(same(ghostMove(pos, level), { from: 3, to: 59 }), level);
  }
});

test('from the Wraith up it takes a queen left hanging', () => {
  // (white's queen on d5, free to the knight on f6)
  const pos = fromFen('rnbqkb1r/pppp1ppp/5n2/3Qp3/4P3/8/PPPP1PPP/RNB1KBNR b KQkq - 0 3');
  for (const level of ['wraith', 'revenant'] as const) assert.ok(same(ghostMove(pos, level), { from: 45, to: 35 }), level);
});

test('it takes a draw only where it stands worse', () => {
  // (black a queen down)
  const pos = fromFen('4k3/8/8/8/8/8/8/3QK3 w - - 0 1');
  assert.equal(ghostTakesDraw(pos, 'b'), true);
  assert.equal(ghostTakesDraw(pos, 'w'), false);
});
