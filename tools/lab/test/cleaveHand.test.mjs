import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handMotion, spreadOf } from '../page/cleaveHand.ts';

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

test('a crossing can pass through parallel, a mirrored guard or sustained pairing cannot', () => {
  for (const factor of [1, 4]) {
    const angles = Array(60 * factor).fill(85);
    const read = () => spreadOf(angles, factor);
    angles.fill(15, 8 * factor, 11 * factor);
    assert.ok(read().ok && read().seconds === 0.05);
    angles.fill(0, 11 * factor, 14 * factor);
    assert.ok(!read().ok && read().start === 8 * factor);
    angles.fill(90);
    angles[0] = 20;
    assert.equal(read().ok, false);
    angles.fill(90);
    for (let i = 0; i < 5; i++) angles.fill(24, (2 + i * 10) * factor, (4 + i * 10) * factor);
    assert.equal(read().ok, false);
  }
  assert.equal(spreadOf([], 1).ok, false);
});
