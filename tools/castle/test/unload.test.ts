import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BayQueue } from '../../../src/world/castle/bayQueue.ts';
import { GOODS } from '../../../src/world/castle/dayBook.ts';
import { DELIVERY } from '../../../src/world/castle/freightRoute.ts';
import { BAY, startOf, unloading } from '../../../src/world/castle/unload.ts';

test('load grips, stops for the barrier and comes down before the men let go', () => {
  for (const load of GOODS) {
    const start = startOf(load);
    for (const round of [7, 8]) {
      let blocked = 0, travel = 0, seated = 0;
      let last = unloading(round, start).action;
      for (let frame = 1; frame < 60 * 60; frame++) {
        const { action: a, gate, phase, damage } = unloading(round, start + frame / 60);
        assert.equal(a.load, load);
        assert.ok(!a.lift || a.grip === 1);
        const speed = Math.hypot(a.x - last.x, a.z - last.z) * 60;
        assert.ok(speed < 1.2, load + ' speed ' + speed);
        if (speed > 0) {
          assert.equal(a.lift, 1);
          travel++;
        }
        if (a.blocked && last.blocked) {
          blocked++;
          assert.equal(speed, 0);
        }
        if (Math.abs(a.z - BAY.bar) < 0.58) assert.equal(gate, 1);
        if (damage) assert.equal(a.lift, 0);
        if (phase > 25.9 && phase < 26.2) {
          assert.equal(a.x, BAY.x);
          assert.ok(Math.abs(a.z - BAY.z - (load === 'chest' ? 0 : 0.35)) < 0.0001);
          assert.equal(a.grip, 0);
          seated++;
        }
        last = a;
      }
      assert.ok(blocked && travel > 450 && seated);
      if (load === 'basket' && round === 8) assert.ok(last.z > DELIVERY.z + 1.9);
    }
  }
});

test('a visitor in the doorway delays the load, then the men take up the same stride', () => {
  for (const hz of [24, 30, 60]) {
    const queue = new BayQueue();
    const start = startOf('chest');
    let waits = 0, prior = start;
    for (let i = 0; i <= 60 * hz; i++) {
      const t = i / hz;
      const actual = queue.sample(start + t, t > 16 && t < 21);
      if (t > 18.4 && t < 21) {
        assert.equal(actual, start + 18.4);
        assert.equal(unloading(0, actual).gate, 1);
        waits++;
      }
      if (t <= 36) assert.ok(actual - prior <= 1.00001 / hz);
      prior = actual;
    }
    assert.ok(waits > 2 * hz);
    assert.equal(prior, startOf('sack'));
    assert.equal(queue.sample(1, false), 1);
  }
});
