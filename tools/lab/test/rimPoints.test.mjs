// The points along a sheet's rim (page/rimPoints.ts): `ui --states villageMapUnfold`'s line along the map's
// panels read where their pictures are clear paper.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ENDS_LEFT, insideQuad, rimPoints } from '../page/rimPoints.ts';

test('a rim is read a pixel apart along all but its ends', () => {
  const points = rimPoints([{ from: { x: 0, y: 7 }, to: { x: 100, y: 7 } }]);
  const kept = Math.floor(100 * (1 - 2 * ENDS_LEFT)) + 1;
  assert.ok(Math.abs(points.length - kept) <= 2);
  for (const point of points) {
    assert.equal(point.y, 7);
    assert.ok(point.x >= 100 * ENDS_LEFT && point.x <= 100 * (1 - ENDS_LEFT));
  }
});

test('a point says the way across its rim', () => {
  const [first] = rimPoints([{ from: { x: 0, y: 7 }, to: { x: 100, y: 7 } }]);
  assert.equal(Math.abs(first.across.x), 0);
  assert.equal(Math.abs(first.across.y), 1);
});

test('every rim is read, whichever way it runs', () => {
  const across = { from: { x: 0, y: 0 }, to: { x: 100, y: 0 } };
  const back = { from: { x: 0, y: 100 }, to: { x: 0, y: 0 } };
  assert.equal(rimPoints([across, back]).length, rimPoints([across]).length * 2);
});

/** A square's corners in order round it. */
const square = (left, top, side) => [
  { x: left, y: top }, { x: left + side, y: top }, { x: left + side, y: top + side }, { x: left, y: top + side },
];

test('a point inside a quad is inside it, either way round', () => {
  assert.ok(insideQuad({ x: 5, y: 5 }, square(0, 0, 10)));
  assert.ok(insideQuad({ x: 5, y: 5 }, square(0, 0, 10).reverse()));
  assert.ok(!insideQuad({ x: 15, y: 5 }, square(0, 0, 10)));
});

test('a rim another panel covers is left out', () => {
  const rim = { from: { x: 0, y: 5 }, to: { x: 100, y: 5 } };
  const own = square(0, 0, 100);
  const all = rimPoints([rim], [own]).length;
  const covered = rimPoints([rim], [own, square(0, 0, 50)]).length;
  assert.ok(all > 0 && covered < all * 0.7);
});

test('a rim seen edge on is too short to read', () => {
  assert.equal(rimPoints([{ from: { x: 0, y: 0 }, to: { x: 4, y: 0 } }]).length, 0);
});
