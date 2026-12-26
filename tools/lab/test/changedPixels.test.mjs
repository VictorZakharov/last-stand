// Two pictures of one box told apart pixel by pixel (page/changedPixels.ts): `quest`'s card read as the pixels it
// changes on the frame, a frame's grain left out.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHANGED_BY, changedPixels, pixelsApart } from '../page/changedPixels.ts';

/** A picture of `colours`, a pixel each ([r, g, b], opaque). */
const picture = (colours) => ({ data: colours.flatMap(([r, g, b]) => [r, g, b, 255]) });

test('the same picture changes no pixel', () => {
  const one = picture([[10, 20, 30], [200, 150, 90]]);
  assert.equal(changedPixels(one, one), 0);
});

test('a grain within the limit is no change', () => {
  const one = picture([[100, 100, 100]]);
  const grain = picture([[100 + CHANGED_BY / 3, 100 + CHANGED_BY / 3, 100]]);
  assert.equal(changedPixels(one, grain), 0);
});

test('a pixel past the grain counts, its alpha never', () => {
  const dark = picture([[16, 14, 13], [16, 14, 13], [16, 14, 13]]);
  const lit = picture([[255, 200, 90], [16, 14, 13], [230, 220, 200]]);
  assert.equal(changedPixels(dark, lit), 2);
  const seeThrough = { data: [16, 14, 13, 0] };
  assert.equal(changedPixels(picture([[16, 14, 13]]), seeThrough), 0);
});

test('the pixels apart are those with a channel past the levels asked, each by its number', () => {
  const one = picture([[10, 10, 10], [50, 50, 50], [90, 90, 90]]);
  const next = picture([[12, 10, 10], [50, 50, 47], [90, 120, 90]]);
  assert.deepEqual(pixelsApart(one, next, 2), { at: [1, 2], most: 30 });
  assert.deepEqual(pixelsApart(one, one, 0), { at: [], most: 0 });
});

test('a rounding within the levels is no pixel apart, though the most says it', () => {
  assert.deepEqual(pixelsApart(picture([[10, 10, 10]]), picture([[11, 9, 10]]), 2), { at: [], most: 1 });
});
