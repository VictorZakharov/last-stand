// A point inside a closed shape by the parity of a ray's crossings (page/trialsInside.ts), on a cube of 12 triangles.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pointInside } from '../page/trialsInside.ts';

/** A cube from -1 to 1 on each axis, its 12 triangles' corners in a row. */
function cube() {
  const corner = (i) => [i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1];
  const faces = [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]];
  return faces.flatMap(([a, b, c, d]) => [a, b, c, a, c, d].flatMap(corner));
}

test('a point at the middle, and off a face, of a cube', () => {
  const shape = cube();
  assert.equal(pointInside(shape, 0, 0, 0), true);
  assert.equal(pointInside(shape, 0.9, -0.9, 0.9), true);
  assert.equal(pointInside(shape, 1.1, 0, 0), false);
  assert.equal(pointInside(shape, 0, 0, -3), false);
});

test('a point on a face\'s diagonal, where an axis ray would meet two triangles at once', () => {
  assert.equal(pointInside(cube(), 0.25, 0.25, 0.5), true);
  assert.equal(pointInside(cube(), 0, 0, 1.5), false);
});
