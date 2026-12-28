import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pack, unpack } from './pack.ts';

test('row links, arena links and ordinary lists round-trip without sharing an array', () => {
  const cells = [[0], [1], [0], [-1], [-129], [2], [300], [301], [7], [302], [[303]], [304],
    [2 ** 39], [2 ** 39 + 1], [2 ** 40], [-(2 ** 40)], [1.5], ['x'], [], [3, 4], null, false, 45];
  const decoded = unpack(pack(cells));
  assert.deepEqual(decoded, cells);
  assert.notEqual(decoded[0], decoded[2]);
  assert.equal(pack(decoded), pack(cells));
});

test('one byte each for sequential links, and old single-item lists still decode', () => {
  const links = Array.from({ length: 700 }, (_, i) => [i]);
  assert.ok(pack(links).length < 950);
  assert.deepEqual(unpack(pack(links)), links);
  // Previous format for [[0],[1],[-1]].
  assert.deepEqual(unpack('7.ExE4ETkRNwAA'), [[0], [1], [-1]]);
});
