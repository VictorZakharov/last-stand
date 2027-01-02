// The village tour leaves before all of it is built only when what's left is sure to be done by its first stop indoors.
import test from 'node:test';
import assert from 'node:assert/strict';
import { sureWithin } from '../../../src/game/tourLeave.ts';

test('a fast device leaves early, a slow one waits', () => {
  // 3.4 s of building: a third done leaves 2.3 s, 5.7 s at a flight's pace
  assert.equal(sureWithin(7.95, 1.13, 0, 1 / 3), true);
  // 20 s of building: it leaves only once about 3 s of it are left
  assert.equal(sureWithin(7.95, 10, 0, 0.5), false);
  assert.equal(sureWithin(7.95, 17, 0, 0.85), true);
});

test('what was done before it began says nothing of its pace', () => {
  assert.equal(sureWithin(7.95, 4, 0.3, 0.45), false);
  assert.equal(sureWithin(7.95, 4, 0.05, 0.45), false);
  assert.equal(sureWithin(7.95, 1, 0.3, 0.6), true);
});

test('no pace is read from too little, and nothing left always leaves', () => {
  assert.equal(sureWithin(7.95, 0.1, 0, 0.9), false);
  assert.equal(sureWithin(7.95, 5, 0.3, 0.3), false);
  assert.equal(sureWithin(7.95, 0, 1, 1), true);
});
