import assert from 'node:assert/strict';
import { test } from 'node:test';
import { receiptCue } from '../../../src/world/castle/inspection.ts';

test('the clerk responds once and each transfer sounds once even on a stalled delivery', () => {
  for (const rate of [15, 30, 60]) for (const broken of [true, false]) {
    const heard = [];
    for (let i = 0; i < rate * 315; i++) {
      const t = i / rate;
      const cue = receiptCue(t - 1 / rate, t, broken);
      if (cue) heard.push(cue);
      assert.equal(receiptCue(t, t, broken), null);
    }
    assert.deepEqual(heard, ['paper', broken ? 'shake' : 'nod', 'paper']);
    assert.equal(receiptCue(50, 312, broken), null);
    assert.equal(receiptCue(310, 302, broken), null);
  }
});
