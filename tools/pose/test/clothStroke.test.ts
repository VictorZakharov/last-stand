import assert from 'node:assert/strict';
import test from 'node:test';
import { CLOTH_REACH, clothCues, wipePhase } from '../../../src/world/clothStroke.ts';

for (const [scrub, duration, total] of [[true, 9, 16], [false, 5, 4], [false, 11, 10]] as const) {
  test('The cloth stays still and silent when released, ' + duration + ' seconds', () => {
    const expected: number[] = [];
    clothCues(0, duration, duration, scrub, at => expected.push(at));
    assert.equal(expected.length, total);
    for (const hz of [12, 30, 60, 120]) {
      const heard: number[] = [];
      let previous = 0;
      for (let k = 1; k <= duration * hz; k++) {
        const at = k / hz;
        clothCues(at - 1 / hz, at, duration, scrub, t => heard.push(t));
        const phase = wipePhase(at, duration, scrub);
        if (at <= CLOTH_REACH || at > duration - CLOTH_REACH) assert.equal(phase, previous);
        previous = phase;
      }
      assert.deepEqual(heard, expected);
    }
    for (const at of expected) {
      assert.ok(at > CLOTH_REACH);
      assert.ok(at + (scrub ? 0.17 : 0.25) <= duration - CLOTH_REACH);
    }
  });
}
