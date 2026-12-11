// The tour's camera readings (page/tourFlight.ts): a steady turn reads its rate, a snap shows as a spike, and a jump under
// black is left out.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFlight, flightProblems } from '../page/tourFlight.ts';

const DT = 1 / 30;

/** Samples turning at `rate` deg/s about the vertical, every `DT`, with `snapAt` (index) turned 30 degrees more. */
function turning(rate, count, snapAt = -1, black = false) {
  return Array.from({ length: count }, (_, i) => {
    const yaw = ((rate * i * DT) + (i >= snapAt && snapAt >= 0 ? 30 : 0)) * Math.PI / 180;
    return { t: i * DT, pos: [0, 0, 0], dir: [Math.sin(yaw), 0, Math.cos(yaw)], fov: 50, black: black && i === snapAt, stop: 'a' };
  });
}

test('a steady turn reads its rate and no spike', () => {
  const r = readFlight(turning(20, 30), DT).get('a');
  assert.ok(Math.abs(r.turn - 20) < 0.1);
  assert.ok(r.accel < 1);
  assert.deepEqual(flightProblems(readFlight(turning(20, 30), DT)), []);
});

test('a snap is caught', () => {
  assert.ok(flightProblems(readFlight(turning(20, 30, 15), DT)).length > 0);
});

test('a jump under black is left out', () => {
  const samples = turning(20, 30, 15);
  samples[14].black = true;
  samples[15].black = true;
  assert.deepEqual(flightProblems(readFlight(samples, DT)), []);
});
