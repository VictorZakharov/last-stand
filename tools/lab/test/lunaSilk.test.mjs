import assert from 'node:assert/strict';
import { test } from 'node:test';
import { RING } from '../../../src/data/foes/lunaveil.ts';
import { BAND, dustBand, lunaSilk } from '../../../src/entities/lunaSilk.ts';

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

test('the ring of dust lies flat, as wide as it stings, its gap down +z', () => {
  const points = pointsOf(dustBand());
  const outs = points.map(([x, , z]) => Math.hypot(x, z));
  assert.ok(points.every(([, y]) => y === 0));
  assert.ok(Math.abs(Math.max(...outs) - 1) < 1e-6);
  assert.ok(Math.abs(Math.min(...outs) - (1 - RING.thick)) < 1e-6);
  assert.ok(points.every(([x, , z]) => Math.abs(Math.atan2(x, z)) >= RING.gap - 1e-6));
});

test('it can be shown a step at a time, up to the whole of it', () => {
  assert.equal(dustBand().getIndex().count, BAND.steps * BAND.each);
});

test('a thread runs from its root to its end, no wider than its mesh is asked to be', () => {
  const points = pointsOf(lunaSilk('thread'));
  const along = points.map(([, , z]) => z);
  assert.deepEqual([Math.min(...along), Math.max(...along)], [0, 1]);
  assert.ok(points.every(([x, y]) => Math.abs(x) <= 0.5 && Math.abs(y) <= 0.5));
});
