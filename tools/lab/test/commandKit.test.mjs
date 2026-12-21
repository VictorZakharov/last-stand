// node/commandKit.mjs: how an A/B pairs two sides' pictures (`picturePairs`): a moment's tiles by their view, and a
// film's frames of one view in turn, never each held to the other side's first.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { picturePairs } from '../node/commandKit.mjs';

/** A moment labelled `label` with a tile for each of `pictures` (`view:png`). */
function moment(label, ...pictures) {
  const tiles = pictures.map((picture) => {
    const [view, png] = picture.split(':');
    return { view, png };
  });
  return { label, tiles };
}

test('pairs one tile a view by its view', () => {
  const before = { moments: [moment('sat', 'front:a', 'left:b')] };
  const after = { moments: [moment('sat', 'left:B', 'front:A')] };
  assert.deepEqual(picturePairs(before, after), [
    { name: 'sat / left', before: 'b', after: 'B' },
    { name: 'sat / front', before: 'a', after: 'A' },
  ]);
});

test('pairs a film\'s frames of one view in turn, each named by its place', () => {
  const before = { moments: [moment('film', 'front:a1', 'front:a2', 'front:a3')] };
  const after = { moments: [moment('film', 'front:b1', 'front:b2', 'front:b3')] };
  assert.deepEqual(picturePairs(before, after).map((pair) => [pair.name, pair.before, pair.after]), [
    ['film / front 1', 'a1', 'b1'],
    ['film / front 2', 'a2', 'b2'],
    ['film / front 3', 'a3', 'b3'],
  ]);
});

test('leaves out frames one side has and the other hasn\'t, and moments only one side took', () => {
  const before = { moments: [moment('film', 'third:a1', 'third:a2'), moment('only before', 'top:x')] };
  const after = { moments: [moment('film', 'third:b1', 'third:b2', 'third:b3'), moment('only after', 'top:y')] };
  assert.deepEqual(picturePairs(before, after).map((pair) => pair.name), ['film / third 1', 'film / third 2']);
});
