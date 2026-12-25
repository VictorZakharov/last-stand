// Each shot must be smooth across the spoken cues.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFlight, flightProblems } from '../page/tourFlight.ts';

const DT = 1 / 30;

/** Samples turning at `rate` deg/s about the vertical, every `DT`, with `snapAt` (index) turned 30 degrees more. */
function turning(rate, count, snapAt = -1) {
  return Array.from({ length: count }, (_, i) => {
    const yaw = ((rate * i * DT) + (i >= snapAt && snapAt >= 0 ? 30 : 0)) * Math.PI / 180;
    return { t: i * DT, pos: [0, 0, 0], dir: [Math.sin(yaw), 0, Math.cos(yaw)], fov: 50, stop: 'a' };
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

test('a teleport across a narration cue is caught even with a steady turn', () => {
  const samples = turning(20, 30);
  for (const sample of samples.slice(15)) {
    sample.stop = 'b';
    sample.pos[0] = 10;
  }
  assert.ok(flightProblems(readFlight(samples, DT)).some(p => p.includes('camera moves')));
});

test('a cut resets the motion history only on the intended frame', () => {
  const samples = turning(20, 30, 15);
  const at = 15 * DT;
  assert.deepEqual(flightProblems(readFlight(samples, DT, [at])), []);
  for (const frame of [14, 16]) {
    assert.ok(flightProblems(readFlight(turning(20, 30, frame), DT, [at])).length);
  }
});
