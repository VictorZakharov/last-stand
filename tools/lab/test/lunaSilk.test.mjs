import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GUST, SWOOP } from '../../../src/data/foes/lunaveil.ts';
import { dustPatch, lunaSilk } from '../../../src/entities/lunaSilk.ts';

/** Every point of a geometry, checked to be a number. */
function pointsOf(geometry) {
  const points = geometry.getAttribute('position');
  assert.equal(points.count, geometry.getAttribute('color').count);
  return Array.from({ length: points.count }, (_, i) => {
    const point = [points.getX(i), points.getY(i), points.getZ(i)];
    assert.ok(point.every(Number.isFinite));
    return point;
  });
}

test('her dust\'s mark lies flat and ends exactly where it poisons', () => {
  const points = pointsOf(dustPatch());
  assert.ok(points.every(([, y]) => y === 0));
  assert.ok(Math.abs(Math.max(...points.map(([x, , z]) => Math.hypot(x, z))) - 1) < 1e-6);
});

test('a crest of her wind keeps inside the fan it sweeps', () => {
  for (const [x, y, z] of pointsOf(lunaSilk('gale'))) {
    assert.ok(Math.abs(Math.atan2(x, z)) <= GUST.half);
    assert.ok(Math.hypot(x, z) <= 1.03 && y >= 0);
  }
});

test('her wake runs the whole lane, off both wings alike', () => {
  const points = pointsOf(lunaSilk('wake'));
  const along = points.map(([, , z]) => z);
  assert.deepEqual([Math.min(...along), Math.max(...along)], [0, 1]);
  const [left, right] = [-1, 1].map((side) => points.filter(([x]) => x * side > 0).length);
  assert.equal(left, right);
  assert.ok(points.every(([x]) => Math.abs(x) < SWOOP.wide * 1.5));
});
