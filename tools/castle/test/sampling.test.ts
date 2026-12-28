import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bearingFrame, sampleRate } from '../sampling.ts';

test('rate selection does not silently substitute the studio default', () => {
  assert.equal(sampleRate([]), 30);
  assert.equal(sampleRate(['gallery', '24hz']), 24);
  assert.equal(sampleRate(['30hz', 'carrier']), 30);
  assert.equal(sampleRate(['60hz', 'cellar']), 60);
  assert.throws(() => sampleRate(['25hz']));
  assert.throws(() => sampleRate(['24hz', '60hz']));
});

test('check each cargo support five times a second even at 24 fps', () => {
  for (const hz of [24, 30, 60]) {
    const times = Array.from({ length: 2 * hz }, (_, i) => i - hz).filter(i => bearingFrame(i, hz));
    assert.deepEqual(times, Array.from({ length: 10 }, (_, i) => Math.ceil((i - 5) * hz / 5)));
  }
});
