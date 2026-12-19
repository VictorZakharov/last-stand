// A geometry's fewer triangles are shared by every geometry holding the same numbers (detailShared.ts): its key is
// the same for the same numbers in other arrays, and differs where any number, size or part differs; what's kept for a
// key is held weakly, and "none worth making" is kept as null.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { contentKey, SharedDetail } from '../../../src/entities/models/detailShared.ts';

/** a hero's piece as its arrays: points, normals and corners */
function piece(shift = 0) {
  const points = new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, shift]);
  const normals = new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1]);
  const corners = new Uint32Array([0, 1, 2]);
  return [points, normals, null, null, corners];
}

test('the same numbers in arrays of their own give one key', () => {
  assert.equal(contentKey(piece()), contentKey(piece()));
});

test('a number moved, a part missing or a size changed gives another key', () => {
  const plain = contentKey(piece());
  assert.notEqual(contentKey(piece(0.001)), plain);
  const noNormals = piece();
  noNormals[1] = null;
  assert.notEqual(contentKey(noNormals), plain);
  assert.notEqual(contentKey([new Float32Array(9), 3]), contentKey([new Float32Array(9), 4]));
});

test('a view into a larger buffer hashes its own bytes alone, aligned or not', () => {
  const buffer = new ArrayBuffer(64);
  const bytes = new Uint8Array(buffer);
  bytes.set([1, 2, 3, 4, 5, 6, 7], 9);
  const unaligned = new Uint8Array(buffer, 9, 7);
  assert.equal(contentKey([unaligned]), contentKey([new Uint8Array([1, 2, 3, 4, 5, 6, 7])]));
  const words = new Float32Array(buffer, 16, 3);
  words.set([1.5, 2.5, 3.5]);
  assert.equal(contentKey([words]), contentKey([new Float32Array([1.5, 2.5, 3.5])]));
});

test('what is kept for a key comes back, none worth making as null, an unknown key as undefined', () => {
  const shared = new SharedDetail();
  const fewer = new Uint32Array([0, 1, 2]);
  shared.set('a', fewer);
  shared.set('b', null);
  assert.equal(shared.get('a'), fewer);
  assert.equal(shared.get('b'), null);
  assert.equal(shared.get('c'), undefined);
  assert.equal(shared.size, 2);
});
