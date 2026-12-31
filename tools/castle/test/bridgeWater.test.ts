import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GATE } from '../../../src/data/castlePlan.ts';
import { waterRows, WEIR, WET_HALF } from '../../../src/world/castle/bridgeWater.ts';
import { landHigh } from '../../../src/world/castle/pass/lie.ts';

test('both banks and both ends cover the water mesh while the channel stays open under the arch', () => {
  const rows = waterRows();
  let under = false;
  for (const [i, { x, z, y, nx, nz, along }] of rows.entries()) {
    const end = !i || i === rows.length - 1;
    if (i) assert.ok(y > rows[i - 1].y && along > rows[i - 1].along);
    if (!end) assert.ok(y > landHigh(x, z) + 0.65, `blocked at ${x}, ${z}`);
    if (Math.abs(x - GATE.x) < 0.001) {
      assert.ok(y < -1.45 && y > -1.85);
      under = true;
    }
    for (let k = -10; k <= 10; k++) {
      if (!end && Math.abs(k) !== 10) continue;
      const off = WET_HALF * k / 10;
      if (!i && Math.abs(off) < WEIR.half) {
        assert.ok(y > WEIR.foot && y < WEIR.top);
        continue;
      }
      assert.ok(landHigh(x + nx * off, z + nz * off) > y + 0.6, `open edge at ${x}, ${z}, offset ${off}`);
    }
  }
  assert.ok(under && rows.length > 100);
});
