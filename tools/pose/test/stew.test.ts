import assert from 'node:assert/strict';
import test from 'node:test';
import { current, HANDLE, SOUP_Y, spoonPath, stirring, stirCues, TAKE_SPOON } from '../../../src/world/stew.ts';

function lipClearance(path: ReturnType<typeof spoonPath>) {
  const { x, y, z, pitch, roll } = path;
  const dx = -Math.sin(roll), dy = Math.cos(pitch) * Math.cos(roll), dz = Math.sin(pitch) * Math.cos(roll);
  let min = Infinity;
  // Distance to the centreline of the fired lip, less wood and clay radii.
  for (let k = 0; k <= 100; k++) {
    const u = k * HANDLE / 100;
    const r = Math.hypot(x + dx * u, z + dz * u);
    min = Math.min(min, Math.hypot(r - 0.146, y + dy * u - 0.949) - 0.018);
  }
  return min;
}

test('The handle rests at the rim and clears the clay through every turn', () => {
  const parked = spoonPath(0, 12, false);
  assert.ok(lipClearance(parked) < 0.002);
  assert.ok(lipClearance({ ...parked, pitch: -1.06 }) < -0.006);
  for (const child of [true, false]) {
    assert.deepEqual(spoonPath(12, 12, child), parked);
    for (let frame = 0; frame <= 12 * 60; frame++) {
      const path = spoonPath(frame / 60, 12, child);
      const gap = lipClearance(path);
      assert.ok(gap >= -0.0005, 'handle clips by ' + (-gap * 1000) + ' mm at frame ' + frame);
      assert.ok(path.y < SOUP_Y && path.y > 0.86);
      assert.ok(Math.hypot(path.x, path.z) < 0.09);
    }
  }
});

for (const duration of [3, 5, 12]) {
  test('Supper stays still until the cook has the spoon, ' + duration + ' seconds', () => {
    const expected: number[] = [];
    stirCues(0, duration, duration, t => expected.push(t));
    assert.equal(expected.length, duration === 12 ? 6 : duration === 5 ? 2 : 1);
    for (const hz of [12, 30, 60, 120]) {
      const heard: number[] = [];
      for (let frame = 0; frame <= hz * duration; frame++) {
        const t = frame / hz;
        stirCues(t - 1 / hz, t, duration, at => heard.push(at));
        const { strength } = stirring(t, duration);
        if (t <= TAKE_SPOON || t >= duration - TAKE_SPOON) {
          assert.equal(strength, 0);
          assert.equal(current(t, duration), 0);
        }
        const angle = current(t, duration);
        const delta = angle - current(t - 1 / hz, duration);
        assert.ok(Math.abs(Math.atan2(Math.sin(delta), Math.cos(delta))) < 13 / hz);
      }
      assert.deepEqual(heard, expected);
    }
    for (const at of expected) {
      assert.ok(stirring(at, duration).strength > 0.99);
      assert.ok(at + 0.46 < duration - TAKE_SPOON);
    }
  });
}
