// A player's chess rating (rating.ts): Elo's, a win over a stronger player worth more than one over a weaker, practice
// left out by its callers, held between 0 and its most.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GHOST_RATING, RATING, cleanRecord, expected, freshRecord, rated } from './rating.ts';

test('two equal ratings each expect half a point', () => {
  assert.equal(expected(1200, 1200), 0.5);
  assert.ok(expected(1600, 1200) > 0.9);
});

test('a first game moves the rating by up to the early K, and counts the game', () => {
  const won = rated(freshRecord(), RATING.start, 1);
  assert.equal(won.rating, RATING.start + 20);
  assert.deepEqual([won.games, won.won, won.lost, won.drawn], [1, 1, 0, 0]);
  const lost = rated(freshRecord(), RATING.start, 0);
  assert.equal(lost.rating, RATING.start - 20);
  assert.equal(rated(freshRecord(), RATING.start, 0.5).rating, RATING.start);
});

test('beating a stronger player gains more than beating a weaker one', () => {
  const up = rated(freshRecord(), GHOST_RATING.revenant, 1).rating - RATING.start;
  const down = rated(freshRecord(), GHOST_RATING.wisp, 1).rating - RATING.start;
  assert.ok(up > down && down > 0);
});

test('later games move it less', () => {
  const later = { ...freshRecord(), games: 30 };
  assert.equal(rated(later, RATING.start, 1).rating, RATING.start + 12);
});

test('the rating stays in range', () => {
  assert.equal(rated({ ...freshRecord(), rating: 5 }, 5, 0).rating, RATING.least);
  assert.equal(rated({ ...freshRecord(), rating: 2995 }, 2995, 1).rating, RATING.most);
});

test('a record from a save or a partner made sound', () => {
  assert.equal(cleanRecord(null), null);
  assert.equal(cleanRecord({ rating: 'x' }), null);
  assert.deepEqual(cleanRecord({ rating: 9999.4, games: 3.7, won: -1 }), { rating: RATING.most, games: 3, won: 0, lost: 0, drawn: 0 });
});
