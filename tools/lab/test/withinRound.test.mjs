// `lab castlestands`' reading of a triangle against a round on the floor (page/withinRound.ts).
import assert from 'node:assert/strict';
import test from 'node:test';
import { passesThrough } from '../page/withinRound.ts';

const ROUND = { x: 0, z: 0, r: 0.3, from: 0.05, to: 0.45 };

test('a triangle standing in the round passes through it', () => {
  assert.equal(passesThrough([-0.1, 0, 0, 0.1, 0, 0, 0, 1, 0], 0, ROUND), true);
});

test('one round the whole of it is met too', () => {
  assert.equal(passesThrough([-9, 0.2, -9, 9, 0.2, -9, 0, 0.2, 9], 0, ROUND), true);
});

test('a long slanting one whose box alone takes the round in is not', () => {
  // (from low on one side to high on the other: over the round it's 5 m up)
  assert.equal(passesThrough([-5, 0, 0, 5, 10, 0, 5, 10, 1], 0, ROUND), false);
});

test('what starts over the round, lies on its floor or stands beside it is not', () => {
  assert.equal(passesThrough([-0.1, 1.2, 0, 0.1, 1.2, 0, 0, 2, 0], 0, ROUND), false);
  assert.equal(passesThrough([-9, 0, -9, 9, 0, -9, 0, 0, 9], 0, ROUND), false);
  assert.equal(passesThrough([0.5, 0, 0, 0.7, 0, 0, 0.6, 1, 0], 0, ROUND), false);
});
