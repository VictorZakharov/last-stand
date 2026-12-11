// How smoothly a camera went from shot to shot (page/flightSmooth.ts): a cut, a damp's glide and an eased flight.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LURCH_MOST, STEP_MOST, roughness, smoothness } from '../page/flightSmooth.ts';

/** A point `x` along a line. */
const along = (x) => ({ x, y: 0, z: 0 });
/** Frames easing in and out from 0 to `to` over `frames`, still after. */
const eased = (to, frames, still = 10) => [...Array(frames + 1 + still).keys()].map((i) => {
  const t = Math.min(1, i / frames);
  return along(to * t * t * (3 - 2 * t));
});

test('an eased flight is smooth', () => {
  const read = smoothness(eased(3, 30));
  assert.ok(Math.abs(read.way - 3) < 1e-9);
  assert.ok(read.longest < STEP_MOST);
  assert.ok(read.lurch < LURCH_MOST);
  assert.deepEqual(roughness('the camera', read), []);
});

test('a cut is a jump', () => {
  const read = smoothness([along(0), along(0), along(3), along(3), along(3)]);
  assert.equal(read.longest, 1);
  assert.equal(read.longestAt, 2);
  assert.equal(roughness('the camera', read).length, 2);
});

test('a damp that sets off at full speed lurches', () => {
  const points = [along(0)];
  let x = 0;
  for (let i = 0; i < 90; i++) {
    x += (3 - x) * (1 - Math.exp(-2.6 / 60));
    points.push(along(x));
  }
  const read = smoothness(points);
  assert.ok(read.longest < STEP_MOST);
  assert.ok(read.lurch > LURCH_MOST);
  assert.equal(read.lurchAt, 1);
});

test('a point that never moved reads nothing wrong', () => {
  const read = smoothness([along(1), along(1), along(1)]);
  assert.equal(read.way, 0);
  assert.deepEqual(roughness('the camera', read), []);
});
