// Label atlas memory and growth through screen changes and repeated shelf exhaustion.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { growForShelf, sideForLabels, MAX_SIDE } from '../../../src/ui/overlay/atlasSize.ts';

test('a small label missing its shelf costs 9 MiB more, then DPI growth uses its own size', () => {
  const initial = sideForLabels(1, 0);
  const floor = growForShelf(initial, 2040, 16, 2);
  assert.equal((floor ** 2 - initial ** 2) * 4, 9 * 1024 ** 2);
  assert.equal(sideForLabels(2, floor), 3072);
  assert.equal(sideForLabels(1, floor), 2560);
});

test('a second overflow still grows, even after the old single doubling', () => {
  assert.equal(growForShelf(4096, 4094, 1024, 2), 5120);
  assert.equal(growForShelf(7680, 7679, 1024, 2), MAX_SIDE);
  assert.equal(sideForLabels(9, 0), MAX_SIDE);
});

test('space for relocated pixels is temporary', () => {
  assert.equal(sideForLabels(1, 2560, 3500 ** 2), 3584);
  assert.equal(sideForLabels(1, 2560, 0), 2560);
});
