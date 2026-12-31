import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Departures } from '../../../src/net/expeditions.ts';

test('portal reservations are atomic and independent, including stale returns', () => {
  const runs = new Departures();
  const reserve = (key, ...party) =>
    runs.reserve({ key, party, biome: 'forest', wave: 1, seed: 1 }, id => id !== 'away');
  assert.equal(reserve('empty'), false);
  assert.equal(reserve('full', 'a','b','c','d','e'), false);
  assert.equal(reserve('duplicate', 'a','a'), false);
  assert.equal(reserve('busy', 'a','away'), false);
  assert.equal(reserve('first', 'a','b','c','d'), true);
  assert.equal(reserve('race', 'e','a'), false);
  assert.equal(reserve('second', 'e','f','g','h'), true);
  assert.equal(runs.together('e', 'first'), false);
  assert.equal(runs.release('a', 'first'), true);
  assert.equal(reserve('solo', 'a'), true);
  assert.equal(runs.release('a', 'first'), false);
  assert.equal(runs.together('a', 'solo'), true);
  assert.equal(runs.occupied.size, 8);
});
