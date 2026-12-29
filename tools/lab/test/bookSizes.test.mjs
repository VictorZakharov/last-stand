// The books Brother Hollis opens in the sweep (page/bookSizes.ts): one at each end of each size, none twice.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Vec3 } from '../../../src/engine/api/index.ts';
import { endsOfSizes } from '../page/bookSizes.ts';

const book = (...size) => ({ spot: 0, book: { size: new Vec3(...size) } });

test('each end of each size is opened, and the middling books are not', () => {
  const books = [
    book(0.02, 0.25, 0.2), book(0.07, 0.26, 0.21), book(0.04, 0.17, 0.19), book(0.04, 0.32, 0.18), book(0.04,
      0.24, 0.12),
    book(0.04, 0.23, 0.25), book(0.05, 0.25, 0.2),
  ];
  assert.deepEqual(endsOfSizes(books).map(({ which }) => which),
    ['thinnest', 'thickest', 'shortest', 'tallest', 'narrowest', 'widest']);
});

test('a book at two ends is opened once', () => {
  const both = book(0.02, 0.17, 0.2);
  const ends = endsOfSizes([both, book(0.05, 0.3, 0.2)]);
  assert.equal(ends.filter((end) => end.book === both.book).length, 1);
  assert.match(ends[0].which, /thinnest, shortest/);
});
