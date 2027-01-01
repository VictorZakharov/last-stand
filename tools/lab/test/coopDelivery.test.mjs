import assert from 'node:assert/strict';
import { test } from 'node:test';
import { deliveryLines } from '../node/coopLink.mjs';

test('worker delivery needs two moving partners, ordered clocks and real load', () => {
  const walk = () => [false, true].flatMap(busy =>
    Array.from({ length: 20 }, () => ({ busy, page: 2, draw: 5, task: busy ? 9 : 1 })));
  const first = walk(), second = walk();
  const lines = deliveryLines([first, second]);
  assert.match(lines[1], /8 ms page load, 40 reports, worker to page 2.00 \/ 2.00 ms/);
  assert.throws(() => deliveryLines([first, second.filter(row => !row.busy)]), /too few/);
  second[25].task = 1;
  assert.throws(() => deliveryLines([first, second]), /invalid/);
  first[0].draw = 1;
  assert.throws(() => deliveryLines([first, walk()]), /invalid/);
});
