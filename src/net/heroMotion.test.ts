import assert from 'node:assert/strict';
import { test } from 'node:test';
import { QUICK, WEIGHTY, stepVelocity } from '../entities/movement.ts';
import { HeroMotion, LEAD, Steering, type Intent } from './heroMotion.ts';
import { Track } from './timeline.ts';

const frame = 1000 / 60;
const one = (mv?: Intent, vx = 0, x = 0) => {
  const track = new Track<{ mv?: Intent; t: number; vx: number; vz: number; x: number; z: number }>();
  const report = { x, z: 0, vx, vz: 0, f: 0, t: 100, mv };
  track.add(report.t, report, report);
  return track;
};

test('steering changes can go out between ordinary reports, repeated input and small stick noise wait', () => {
  const sender = new Steering();
  const right = { x: 5, z: 0 };
  assert.equal(sender.changed(null), false);
  assert.ok(sender.changed(right));
  assert.deepEqual(sender.sent(right, false), [500, 0]);
  assert.equal(sender.changed({ ...right, z: 0.01 }), false);
  assert.ok(sender.changed({ x: 0, z: 5 }));
  assert.ok(sender.changed({ x: -5, z: 0 }));
  assert.ok(sender.changed({ x: 0, z: 0 }));
  assert.deepEqual(sender.sent({ x: 0, z: 0 }, true), [0, 0, 1]);
  assert.equal(sender.changed({ x: 0.001, z: 0 }), false);
  assert.ok(sender.changed(null));
  assert.equal(sender.sent(null, false), undefined);
});

test('starts, braking and reversals follow the sender physics without touching the combat track', () => {
  for (const footing of [QUICK, WEIGHTY]) for (const [vx, x] of [[0, 6], [4, 0], [3, -6]]) {
    const track = one(footing === QUICK ? [100 * x, 0] : [100 * x, 0, 1], vx);
    const combat = Object.freeze({ x: 0, z: 0 });
    const report = structuredClone(track.dataAt(100));
    const v = { x: vx, z: 0 };
    let expected = 0;
    for (let f = 0; f < 3; f++) {
      stepVelocity(v, { x, z: 0 }, frame / 1000, footing);
      expected += v.x * frame / 1000;
    }
    const display = new HeroMotion().sample(track, 100 + 3 * frame - LEAD, combat)!;
    assert.ok(Math.abs(display.x - expected) < 1e-8);
    assert.deepEqual(track.dataAt(100), report);
    assert.ok(Number.isNaN(track.carriedFrom));
  }
});

test('corrections are eased, bounded and discarded on stale, incompatible or discontinuous reports', () => {
  const hero = new HeroMotion(), combat = { x: 0, z: 0 };
  assert.equal(hero.sample(one([0, 0]), 100, combat), undefined);
  assert.equal(hero.sample(one([0, 0]), 100, { x: -0.01, z: 0 })!.x, 0);
  const moved = hero.sample(one([0, 0], 0, 0.12), 100 + frame, combat)!.x;
  assert.ok(moved > 0 && moved < 0.04);
  for (const bad of [one(), one([NaN, 0]), one([0, 0], Infinity), one([0, 0], 0, 10)]) {
    assert.equal(hero.sample(bad, 75, combat), undefined);
  }
  assert.ok(hero.sample(one([1500, 0], 15), 100, combat)!.x <= 0.45);
  assert.equal(hero.sample(one([0, 0]), 250, combat), undefined);
  assert.equal(hero.sample(one([0, 0]), 20, combat), undefined);
  assert.equal(hero.sample(one([0, 0], 0, -0.2), 100, combat)!.x, -0.2);
});

test('one missed packet at a sprint never removes the entire lead in one frame', () => {
  const hero = new HeroMotion(), track = one([600, 0], 6);
  let last = 0;
  for (let i = 0; i < 11; i++) {
    const combat = { x: i * 0.1, z: 0 };
    const x = (hero.sample(track, 100 + i * frame, combat) ?? combat).x;
    if (i) assert.ok(Math.abs(x - last) <= 0.11, `jump at frame ${i}`);
    last = x;
  }
  assert.equal(last, 1);
});
