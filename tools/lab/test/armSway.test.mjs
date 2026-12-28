// The arms' swing at a run (src/entities/models/armSway.ts, `ArmSway`): one smooth swing out of the thighs' uneven one,
// in time with it, as far at any frame rate, each joint down the arm after the one above it by the lag asked for.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ArmSway } from '../../../src/entities/models/armSway.ts';

/** strides swung before the swing is read */
const SETTLES = 6;
const TURN = Math.PI * 2;

/** A thigh's swing, as the legs' solver leaves it: stopped at its ends for part of the stride. */
const thighs = (phase) => Math.max(-1, Math.min(1, 1.25 * Math.cos(phase)));

/** The swing over a stride, at `frames` a stride, after it has settled; each joint `lag` behind. */
function strideOf(frames, lag = 0) {
  const sway = new ArmSway();
  sway.rest(0, thighs(0));
  const read = [];
  for (let frame = 1; frame <= (SETTLES + 1) * frames; frame++) {
    const phase = (frame / frames) * TURN;
    sway.follow(phase, thighs(phase));
    if (frame > SETTLES * frames) read.push(sway.late(lag));
  }
  return read;
}

/** How far behind the stride a swing is (rad), by its first harmonic. */
function lagOf(read) {
  const at = (frame) => ((frame + 1) / read.length) * TURN;
  const sum = (wave) => read.reduce((total, value, frame) => total + value * wave(at(frame)), 0);
  return Math.atan2(sum(Math.sin), sum(Math.cos));
}

test('the arms swing in time with the thighs, about as far', () => {
  const read = strideOf(38);
  assert.ok(Math.abs(lagOf(read)) < 0.15, `behind by ${lagOf(read).toFixed(2)} rad`);
  assert.ok(Math.max(...read) > 0.95 && Math.max(...read) < 1.15, `reaches ${Math.max(...read).toFixed(2)}`);
});

test('an arm turns round smoothly where the thighs stop dead', () => {
  const bend = (read) => Math.max(...read.map((value, i) =>
    Math.abs(value - 2 * read[(i + 1) % read.length] + read[(i + 2) % read.length])));
  const legs = Array.from({ length: 38 }, (_, frame) => thighs((frame / 38) * TURN));
  assert.ok(bend(strideOf(38)) < 0.5 * bend(legs));
});

test('a joint follows by the lag asked, whatever the frame rate', () => {
  for (const frames of [19, 38, 90]) {
    const behind = lagOf(strideOf(frames, 0.7)) - lagOf(strideOf(frames));
    assert.ok(Math.abs(behind - 0.7) < 0.05, `at ${frames} frames a stride: ${behind.toFixed(2)} rad`);
  }
});

test('the swing reaches as far at 30 frames a second as at 144', () => {
  const far = (frames) => Math.max(...strideOf(frames));
  assert.ok(Math.abs(far(19) - far(90)) < 0.06, `${far(19).toFixed(2)} and ${far(90).toFixed(2)}`);
});

test('standing still, the swing stays where the pose has it', () => {
  const sway = new ArmSway();
  sway.rest(1, 0.3);
  sway.follow(1, 0.3);
  assert.equal(sway.late(0), 0.3);
});
