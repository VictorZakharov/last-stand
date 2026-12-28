import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PAIL_LITRES, WaterLevel } from '../../../src/world/castle/waterLevel.ts';

test('the trough gains only what reaches it and can run dry', () => {
  for (const hz of [15, 30, 60, 120]) {
    const water = new WaterLevel(70, 0.18, 0);
    water.pour(1, 0.32);
    assert.equal(water.litres, 0);
    for (const side of [-1, 1]) for (let i = 0; i <= hz; i++) {
      water.pour(side, i / hz);
      const once: number = water.litres;
      water.pour(side, i / hz);
      assert.equal(water.litres, once);
    }
    assert.ok(Math.abs(water.litres - 2 * PAIL_LITRES) < 1e-8);
    water.draw(10);
    assert.ok(Math.abs(water.litres - 21.8) < 1e-8);
    water.draw(500);
    assert.equal(water.litres, 0);
    water.pour(-1, 0);
    water.pour(-1, 0.4955);
    assert.ok(Math.abs(water.litres - PAIL_LITRES / 2) < 1e-8);
  }
});
