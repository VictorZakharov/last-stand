// Telling the villagers' voices apart: the sums, with no recording heard (`alike.ts`).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { apart, spreadsOf, toldApart } from '../alike.ts';

const LOW = [[1, 10], [1.2, 11], [0.8, 9]];
const HIGH = [[3, 20], [3.2, 21], [2.8, 19]];

test('a take is nearer the voice it is in', () => {
  const spreads = spreadsOf([LOW, HIGH]);
  const take = [1.1, 10.5];
  assert.ok(apart(take, [1, 10], spreads) < apart(take, [3, 20], spreads));
});

test('every recording is told to be its speaker\'s, itself left out', () => {
  const { right, all, own } = toldApart([LOW, HIGH], 1, spreadsOf([LOW, HIGH]));
  assert.equal(right, 6);
  assert.equal(all, 6);
  assert.equal(own.length, 3);
});

test('a recording in the other man\'s voice is told', () => {
  const mixed = [...LOW, [3, 20]];
  const { right, all } = toldApart([mixed, HIGH], 0, spreadsOf([LOW, HIGH]));
  assert.equal(all - right, 1);
});
