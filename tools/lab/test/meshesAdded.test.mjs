// The line of the meshes handed to the engine (`page/meshesAdded.ts`).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { meshesAddedLine } from '../page/meshesAdded.ts';

test('no meshes say nothing', () => {
  assert.equal(meshesAddedLine(new Map()), '');
});

test('the names are listed by their bytes, the most first', () => {
  const sums = new Map([
    ['small', { count: 5, vertices: 50, bytes: 1048576 }],
    ['large', { count: 2, vertices: 900, bytes: 3 * 1048576 }],
  ]);
  const line = meshesAddedLine(sums);
  assert.equal(line, 'the engine took 7 meshes, 4.0 MB; most: large 2 (3.0 MB), small 5 (1.0 MB)');
});
