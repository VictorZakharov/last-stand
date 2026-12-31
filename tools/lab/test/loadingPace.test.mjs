import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadingFraction, loadingTarget, TRAVEL_MS } from '../../../src/ui/loadingPace.ts';
import { barOf } from '../../stalls/analyze.mjs';

// Saved visit with a long lobby step, in milliseconds from navigation.
const steps = [
  [3695, 'Forging the arena'], [6042, 'Raising the walls'], [8374, 'Kindling the lamps'],
  [11882, 'Summoning the hero'], [15262, 'Conjuring spells'], [15385, 'Warming the hearth'],
  [16386, 'Setting the square'], [16392, 'Lighting the lobby'],
];

test('the loading bar keeps moving through a long lobby step and reserves the finish', () => {
  for (const exit of [0, 1200]) {
    let target = 0.025;
    const frames = [];
    for (let now = steps[0][0]; now < 23907 - exit; now += TRAVEL_MS) {
      const [start, step] = steps.findLast(([at]) => at <= now);
      const elapsed = now + TRAVEL_MS;
      const done = now > 17500 ? 1 : 0;
      const estimate = loadingFraction(step, true, elapsed - 3043, elapsed - start, done, exit);
      const next = loadingTarget(target, estimate);
      // Sample the linear CSS glide on the same scale as the browser harness.
      for (let ms = 0; ms < TRAVEL_MS; ms += 10) {
        frames.push({ at: now + ms, bar: target + (next - target) * ms / TRAVEL_MS });
      }
      assert.ok(next < 1);
      target = next;
    }
    assert.ok(target > 0.93);
    const { still, back } = barOf(frames);
    assert.equal(back, 0);
    assert.ok(still <= 250, `bar stood still for ${still} ms`);
  }
});

test('a revised estimate keeps the bar moving and a completed batch leaves room for more work', () => {
  assert.ok(loadingTarget(0.6, 0.4) > 0.6);
  assert.ok(loadingTarget(0.6, 1) < 0.68);
});
