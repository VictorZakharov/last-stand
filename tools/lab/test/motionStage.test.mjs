import assert from 'node:assert/strict';
import test from 'node:test';
import { stageOptions } from '../node/motionStage.mjs';

test('stage keeps the requested order for comparing the same draw from several angles', () => {
  assert.deepEqual(stageOptions(['15,12,15', 'target', 'move', 'cut', 'arc=0.07'], ['side', 'belt']), {
    frames: [15, 12, 15], views: ['side', 'belt'], moving: true, input: 'cut', target: true, tune: { arc: 0.07 },
      clip: null,
  });
  assert.deepEqual(stageOptions([]),
    { frames: [15], views: ['belt'], moving: false, input: 'tap', target: false, tune: {}, clip: null });
});

test('stage can save every pose of one view in playback order', () => {
  const { frames } = stageOptions(['all']);
  assert.deepEqual(frames, Array.from({ length: 241 }, (_, i) => i));
  assert.equal(stageOptions(['25', 'hold']).input, 'hold');
  assert.throws(() => stageOptions(['25', 'hold', 'cut']));
  assert.throws(() => stageOptions(['all'], ['top', 'side']));
});

test('stage rejects bad frames, unrecognised views and malformed settings', () => {
  for (const words of [['-1'], ['241'], ['1.5'], ['NaN'], ['1,,3'], ['1', 'targets'], ['2', 'arc=Infinity'],
    ['1', 'arc=0.1=2'], ['1', '../path=2'], [Array(25).fill(13).join(',')]]) {
    assert.throws(() => stageOptions(words));
  }
  assert.throws(() => stageOptions(['1'], ['over']));
});
