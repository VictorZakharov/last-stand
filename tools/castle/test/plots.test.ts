import assert from 'node:assert/strict';
import { test } from 'node:test';
import { standingOn } from '../../../src/world/castle/plots.ts';

test('planting queries match all footprints across cell edges and outside the garden', () => {
  const circles = [
    { x: -3, z: -3, r: 0, h: 0 },
    { x: 5, z: 3, r: 4.5, h: 1 },
    { x: -6.5, z: 0, r: 0.5, h: 2 },
  ];
  const ground = standingOn(circles);
  for (let x = -12; x <= 12; x += 0.25) for (let z = -9; z <= 9; z += 0.25) {
    const distances = circles.map((c) => Math.sqrt((x - c.x) ** 2 + (z - c.z) ** 2) - c.r);
    assert.equal(ground.nearest(x, z), Math.min(...distances));
    for (const past of [-0.1, 0, 0.03, 2, 6]) {
      assert.equal(ground.on(x, z, past), circles.some((c) =>
        c.r + past > 0 && (x - c.x) ** 2 + (z - c.z) ** 2 < (c.r + past) ** 2));
    }
  }
  assert.equal(standingOn([]).nearest(0, 0), Infinity);
});
