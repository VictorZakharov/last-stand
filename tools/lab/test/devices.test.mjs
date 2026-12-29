// The devices `perf --device` plays (node/devices.mjs): each one's GPU played by this one drawing its screen at more
// pixels, its own size in css px kept, so the page lays out as it does there.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEVICES, errorsOfItsOwn, readTimes, screenPlaying } from '../node/devices.mjs';

/** Pixels a screen draws: its css size times its ratio, each way. */
const pixelsOf = (screen) => screen.width * screen.ratio * screen.height * screen.ratio;

/** The devices drawn here at all of their work, and those at a part of it (`drawn`). */
const whole = Object.entries(DEVICES).filter(([, device]) => !device.drawn);
const inPart = Object.entries(DEVICES).filter(([, device]) => device.drawn);

test('a device is played at its gpu factor times its own pixels, its css size kept', () => {
  assert.ok(whole.length > 0);
  for (const [name, device] of whole) {
    assert.equal(readTimes(device), 1, name);
    const played = screenPlaying(device);
    assert.equal(played.width, device.screen.width, name);
    assert.equal(played.height, device.screen.height, name);
    const times = pixelsOf(played) / pixelsOf(device.screen);
    assert.ok(Math.abs(times - device.gpu) / device.gpu < 0.01, `${name}: ${times} times its pixels`);
  }
});

test('partial draws keep phone layout or desktop pixel ratio and recover the full GPU factor', () => {
  assert.ok(inPart.length > 0);
  for (const [name, device] of inPart) {
    const played = screenPlaying(device);
    if (name === 'phone' || name === 'phone-hot') {
      assert.deepEqual(played, { width: 832, height: 384, ratio: 6 }, name);
    } else assert.equal(played.ratio, device.screen.ratio, name);
    const times = pixelsOf(played) / pixelsOf(device.screen);
    assert.ok(Math.abs(times - device.drawn) / device.drawn < 0.01, `${name}: ${times} times its pixels`);
    assert.ok(Math.abs(times * readTimes(device) - device.gpu) / device.gpu < 0.01, name);
  }
});

test('an atlas filled only by the pixels a device is played at is no error of its own', () => {
  const full = 'lab: overlay: the label atlas is full (8192 px, 68% of it shown now, 94x745 wanted)';
  const other = 'TypeError: hero is null';
  assert.deepEqual(errorsOfItsOwn([full, other], DEVICES.phone), { own: [other], ofPixels: [full] });
  assert.deepEqual(errorsOfItsOwn([full, other], undefined), { own: [full, other], ofPixels: [] });
  for (const [name, device] of inPart) {
    const own = device.keepLayout ? [] : [full];
    assert.deepEqual(errorsOfItsOwn([full], device).own, own, name);
  }
});

test('every device fits the 4070 Ti\'s largest drawing buffer (16384 a side)', () => {
  for (const [name, device] of Object.entries(DEVICES)) {
    const played = screenPlaying(device);
    assert.ok(played.width * played.ratio <= 16384 && played.height * played.ratio <= 16384, name);
  }
});
