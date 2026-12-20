import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadingFraction } from '../../../src/ui/loadingPace.ts';

test('the midpoint includes the time to reveal the game on first and saved visits', () => {
  // First paint to reveal, with the lamps starting after 3.74 and 3.25 s.
  for (const [saved, wait, lamps] of [[false, 9280, 3740], [true, 8580, 3250]]) {
    const half = wait / 2;
    const bar = loadingFraction('Kindling the lamps', saved, false, half, half - lamps, 0, 1200);
    assert.ok(Math.abs(bar - 0.5) < 0.06, `halfway through ${wait} ms reached ${bar}`);
    const plain = loadingFraction('Kindling the lamps', saved, false, half, half - lamps, 0, 0);
    assert.ok(plain > bar);
  }
});

test('the estimate adapts to a slower village and reserves completion for the real finish', () => {
  const at = (ms, age, webgl = false, done = 0) =>
    loadingFraction('Kindling the lamps', true, webgl, ms, age, done, 1200);
  assert.ok(at(6800, 400) < at(6800, 3600));
  assert.ok(at(4000, 800, true) < at(4000, 800));
  assert.ok(at(4000, 800, true, 0.9) > at(4000, 800, true));
  assert.ok(at(60000, 56000) < 1);
});

test('late model workers move the first-visit midpoint into the longer hero step', () => {
  // A 16.52 s boot first painted at 1.36 s and began summoning at 7.24 s.
  const at = (elapsed, pending) =>
    loadingFraction('Summoning the hero', false, false, elapsed, elapsed - 5880, 0, 1200, pending);
  assert.ok(at(6200, true) < 0.5);
  assert.ok(Math.abs(at(7580, true) - 0.5) < 0.04);
  assert.ok(at(7580, false) > at(7580, true));
});
