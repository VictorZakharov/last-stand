import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hullOf } from '../../../src/world/solids.ts';

test('dense rectangular cases keep their exact corners and projecting trim', () => {
  const corners = [{ x: -3, z: -1 }, { x: 3, z: -1 }, { x: 3, z: 1 }, { x: -3, z: 1 }];
  const inside = Array.from({ length: 12000 }, (_, i) => ({
    x: (i % 99) / 18 - 2.7, z: (i % 103) / 56 - 0.91,
  }));
  for (const edge of [corners, [...corners, { x: 0, z: 1.02 }]]) {
    // The small input takes the unculled path. Repeat every corner as
    // furniture meshes do at seams and along the height of the sides.
    const expected = hullOf(edge);
    assert.deepEqual(hullOf([...edge, ...inside, ...edge]), expected);
    assert.deepEqual(hullOf([...inside, ...edge].reverse()), expected);
  }
});
