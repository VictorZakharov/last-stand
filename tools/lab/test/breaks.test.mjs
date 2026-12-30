// Where the kit's lines may end (src/ui/kit/breaks.ts): at a space, never between a number and its unit.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { piecesOf, wordsIn } from '../../../src/ui/kit/breaks.ts';

test('a line may end after any word', () => {
  assert.deepEqual(piecesOf('One more wave'), ['One ', 'more ', 'wave']);
});

test('a number keeps its unit', () => {
  assert.deepEqual(piecesOf('every 0.12 s'), ['every ', '0.12 s']);
  assert.deepEqual(
    piecesOf('up to 2 s: a charge 16 m off, 6.5 m/s'),
    ['up ', 'to ', '2 s: ', 'a ', 'charge ', '16 m ', 'off, ', '6.5 m/s'],
  );
});

test('a number before any other word lets it go', () => {
  assert.deepEqual(piecesOf('5 skulls, 3 more'), ['5 ', 'skulls, ', '3 ', 'more']);
  assert.deepEqual(piecesOf('2 s/m'), ['2 ', 's/m']);
});

test('a long address may end after its dots and signs too', () => {
  assert.deepEqual(piecesOf('mail a.b@c.dev', true), ['mail ', 'a.', 'b@', 'c.', 'dev']);
});

test('words have no space at their ends, and a no-break space is a word', () => {
  assert.deepEqual(wordsIn('  for  8 s  then '), ['for', '8 s', 'then']);
  assert.deepEqual(wordsIn('\u00a0'), ['\u00a0']);
});
