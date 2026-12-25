import assert from 'node:assert/strict';
import test from 'node:test';
import { keysLines } from '../firstKeys.mjs';

const right = [{ code: 'KeyZ', right: true, took: 560 }, { code: 'KeyM', right: true, took: 80 }];
const handed = [{ code: 'KeyZ', waited: 3 }, { code: 'KeyM', waited: 12 }];

test('keys that do what they should are one line', () => {
  assert.deepEqual(keysLines(right, handed), [
    '2 first keys, 2 handed to the page, 12 ms late at most; the map answered M in 80 ms',
  ]);
});

test('a key that moves the map, and one lost, are named', () => {
  const lines = keysLines([{ ...right[0], right: false }, right[1]], handed.slice(1));
  assert.match(lines[1], /moved as KeyZ/);
  assert.match(lines[2], /never reached/);
});
