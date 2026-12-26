// The ladder's limit by a hero's height on the screen (page/ladderLimits.ts).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { limitAt } from '../page/ladderLimits.ts';

test('each height pictured has the limit set from its picture', () => {
  assert.deepEqual([400, 200, 100, 50].map(limitAt), [0.03, 0.07, 0.1, 0.13]);
});

test('a height between two pictured takes the shorter one\'s limit', () => {
  assert.equal(limitAt(1000), 0.03);
  assert.equal(limitAt(399), 0.07);
  assert.equal(limitAt(120), 0.1);
  assert.equal(limitAt(8), 0.13);
});
