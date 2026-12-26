// Surfaces drawn over each other (page/coplanar.ts): faces of two parts in one plane, facing the same way.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { eachPairOnce, overlapsOf } from '../page/coplanar.ts';

/** a square 1 cm a side at height `y`, facing up (`up`) or down, as two triangles */
function square(y, up = true) {
  const a = [0, y, 0];
  const b = [0.01, y, 0];
  const c = [0.01, y, 0.01];
  const d = [0, y, 0.01];
  const faces = up ? [a, d, c, a, c, b] : [a, b, c, a, c, d];
  return faces.flat();
}

/** `squares`' triangles and each one's part (a square a part) */
function scene(...squares) {
  const triangles = squares.flat();
  const parts = squares.flatMap((s, part) => Array.from({ length: s.length / 9 }, () => part));
  return [triangles, parts];
}

test('two squares in one plane facing one way overlap', () => {
  const found = overlapsOf(...scene(square(0), square(0.0001)));
  assert.equal(found.length, 2);
  assert.ok(Math.abs(found[0].area - 0.0001) < 1e-9);
});

test('squares apart by more than the gap do not', () => {
  assert.equal(overlapsOf(...scene(square(0), square(0.001))).length, 0);
});

test('squares back to back do not', () => {
  assert.equal(overlapsOf(...scene(square(0), square(0, false))).length, 0);
});

test('one part\'s own faces do not', () => {
  const [triangles] = scene(square(0), square(0));
  assert.equal(overlapsOf(triangles, [0, 0, 0, 0]).length, 0);
});

test('a small part on a large one is found, whichever comes first', () => {
  const large = square(0).map((v, i) => (i % 3 === 1 ? v : v * 100));
  const small = square(0.0001).map((v, i) => (i % 3 === 1 ? v : v + 0.2));
  const onlyOneWay = overlapsOf(...scene(large, small));
  assert.deepEqual(onlyOneWay.map(({ a, b }) => [a, b]), [[1, 0]]);
  assert.equal(eachPairOnce(onlyOneWay).length, 1);
  assert.equal(eachPairOnce(overlapsOf(...scene(square(0), square(0.0001)))).length, 1);
});
