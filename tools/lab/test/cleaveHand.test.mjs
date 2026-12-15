import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handMotion } from '../page/cleaveHand.ts';

test('one hand can stall independently at either clock', () => {
  for (const factor of [1, 4]) {
    const points = Array.from({ length: 18 * factor }, (_, i) => ({ x: 0.1 * i / factor, y: 0, z: 0 }));
    const live = handMotion(points, factor);
    assert.ok(live.ok && Math.abs(live.peak - 6) < 1e-6 && live.accel < 1e-6);
    const frozen = points.slice();
    frozen.fill(points[3 * factor], 3 * factor, 12 * factor);
    assert.ok(handMotion(frozen, factor).still > 0.1);
    assert.equal(handMotion(frozen, factor).ok, false);
    points[8 * factor].x += 0.7;
    const snap = handMotion(points, factor);
    assert.equal(snap.ok, false);
    assert.equal(snap.spike, 8 * factor);
  }
});
