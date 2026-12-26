import assert from 'node:assert/strict';
import { test } from 'node:test';
import { arcFault, arcOf } from '../arc.ts';
import type { CutStep } from '../power.ts';

const RAD = Math.PI / 180;

/** A cut 130 degrees round to its blow and 80 on, its plane tilted by `tilt(beat)` (degrees). */
function cut(tilt: (beat: number) => number): CutStep[] {
  return Array.from({ length: 49 }, (_, k) => {
    const beat = k / 24;
    const gone = beat < 0.4 ? 0 : Math.min(1, (beat - 0.4) / 1.2);
    const round = (-130 + 210 * gone) * RAD;
    const [side, ahead] = [Math.sin(round) * 1.6, Math.cos(round) * 1.6];
    const slope = tilt(beat) * RAD;
    return { at: k / 60, beat, head: [side * Math.cos(slope), side * Math.sin(slope), ahead], hips: 0 };
  });
}

test('a cut in one plane keeps to its arc, level or tilted', () => {
  for (const tilt of [0, 25]) {
    const arc = arcOf(cut(() => tilt))!;
    assert.ok(arc.bent < 1);
    assert.ok(Math.abs(arc.tilt - tilt) < 1);
    assert.equal(arcFault(arc), null);
  }
});

test('one whose plane is tilted as it flies is a fault', () => {
  const arc = arcOf(cut((beat) => 25 * Math.min(1, Math.max(0, (beat - 0.5) / 0.3))))!;
  assert.match(arcFault(arc)!, /changes its way in flight/);
});

test('a cut that never lands says nothing', () => {
  assert.equal(arcOf(cut(() => 0).filter(({ beat }) => beat < 0.9)), undefined);
});
