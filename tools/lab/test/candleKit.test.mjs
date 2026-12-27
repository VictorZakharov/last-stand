// Check the tavern's table tapers and the shortest candle on the mantel, without booting the village.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LitMaterial, Node } from '../../../src/engine/api/index.ts';
import { CHAMBERSTICK, taperWax } from '../../../src/world/candleKit.ts';

for (const height of [0.13, 0.16, 0.18, 0.2]) {
  test(`melted wax at ${height} m fits the chamberstick and has an uneven rim`, () => {
    const taper = new Node();
    taperWax(taper, new LitMaterial(), height, false, 'near');
    const [body, ...runs] = taper.children;
    assert.equal(runs.length, 5);
    const shoulder = [];
    const points = body.geometry.attributes.position;
    for (let i = 0; i < points.count; i++) {
      const r = Math.hypot(points.getX(i), points.getZ(i));
      const y = points.getY(i);
      if (y < CHAMBERSTICK.rim) assert.ok(r < CHAMBERSTICK.bore);
      if (Math.abs(r - 0.019) < 0.00001) shoulder.push(y);
    }
    assert.ok(Math.max(...shoulder) - Math.min(...shoulder) > 0.004);
    for (const run of runs) {
      run.geometry.computeBoundingBox();
      const { min, max } = run.geometry.boundingBox;
      assert.ok(min.y > CHAMBERSTICK.rim - CHAMBERSTICK.floor);
      assert.ok(max.y > height - 0.01 && max.y < height);
    }
  });
}
