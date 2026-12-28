import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BayQueue, supplyRound } from '../../../src/world/castle/bayQueue.ts';
import { mealAt } from '../../../src/world/castle/kitchenIssue.ts';
import { COOK, GOODS } from '../../../src/world/castle/dayBook.ts';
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
          assert.ok(Math.abs(a.z - BAY.z - (load === 'chest' ? 0 : 0.38)) < 0.0001);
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

test('a solo bearer lines up with the gate on the walk, without a sideways step', () => {
  for (const load of ['sack', 'barrel', 'basket'] as const) {
    const at = (t: number) => unloading(0, startOf(load) + t).action;
    let previous = at(9), crossing = 0;
    for (let i = 9 * 60 + 1; i <= 18 * 60; i++) {
      const next = at(i / 60);
      const dx = next.x - previous.x, dz = next.z - previous.z;
      if (Math.abs(dx) > 0.0001) {
        assert.ok(dz < -Math.abs(dx), load + ' stepped sideways at ' + i / 60);
        if (next.yaw > Math.PI + 0.05 && dx < 0) crossing++;
      }
      previous = next;
    }
    assert.ok(crossing > 120);
    assert.equal(previous.x, BAY.x);
    assert.equal(previous.yaw, Math.PI);
  }
});

test('the bearer turns after clearing the gate and walks forwards with refused oil', () => {
  const at = (phase: number) => unloading(8, startOf('basket') + 55.35 - phase).action;
  let last = at(25), steps = 0;
  for (let i = 1; i <= 25 * 60; i++) {
    const phase = 25 - i / 60;
    const a = at(phase);
    assert.ok(Math.abs(a.yaw - last.yaw) * 60 < 2.3);
    if (phase < 14.95 && phase > 4.5) {
      const forward = Math.sin(a.yaw) * (a.x - last.x) + Math.cos(a.yaw) * (a.z - last.z);
      assert.ok(forward >= -1e-6);
      if (forward > 0.01) steps++;
    }
    last = a;
  }
  assert.ok(steps > 300);
  assert.equal(Math.cos(last.yaw), -1);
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

test('waiting for the exit cannot suspend grain in midair', () => {
  const start = startOf('sack');
  for (const hz of [24, 30, 60]) {
    const queue = new BayQueue();
    let last = 0, flowing = 0, waiting = 0;
    for (let frame = 0; frame < 14 * hz; frame++) {
      const t = 23 + frame / hz;
      const shown = queue.sample(start + t, t >= 25 && t < 28);
      const { damage } = unloading(0, shown);
      if (shown === last) {
        assert.equal(damage, 0);
        waiting++;
      }
      if (damage > 0) {
        assert.ok(Math.abs(shown - last - 1 / hz) < 1e-6);
        flowing++;
      }
      last = shown;
    }
    assert.ok(waiting >= 2 * hz && flowing >= 3 * hz);
  }
});

test('the pan stays in hand until the last grain lands and the gate stays up for the second man', () => {
  const start = startOf('sack');
  for (const hz of [24, 30, 60]) {
    const queue = new BayQueue();
    let prev = unloading(8, start + 21), moving = 0, held = 0;
    for (let frame = 0; frame <= 21 * hz; frame++) {
      const u = 21 + frame / hz;
      const now = unloading(8, queue.sample(start + u, u > 28 && u < 34));
      if (now.panX !== prev.panX) {
        assert.equal(now.catchGrip, 1);
        assert.equal(now.action.lift, 0);
        assert.ok(now.panX < prev.panX && (prev.panX - now.panX) * hz < 0.16);
        moving++;
      }
      if (now.damage) {
        assert.equal(now.panX, 0);
        assert.equal(now.catchGrip, 1);
      }
      if (u > 31 && u < 34) {
        assert.equal(now.u, prev.u);
        assert.equal(now.catchGrip, 0);
        assert.equal(now.caught, 1);
        held++;
      }
      if (now.u < 35.15) assert.equal(now.gate, 1);
      prev = now;
    }
    assert.equal(prev.gate, 0);
    assert.ok(moving >= hz - 1 && held > 2 * hz);
  }
});

test('the watch brakes the bar if a visitor steps under it after closing begins', () => {
  for (const [index, mark] of [[8, 39], [9, 31.3]]) for (const hz of [24, 30, 60]) {
    const queue = new BayQueue();
    const start = startOf('basket') + mark + 0.35;
    const height = unloading(index, queue.sample(start, false)).gate;
    assert.ok(height > 0.7 && height < 1);
    for (let i = 1; i <= hz; i++) {
      const held = queue.sample(start + i / hz, true, index === 8);
      assert.equal(unloading(index, held).gate, height);
      assert.equal(unloading(index, held).crank, 1);
    }
    for (let i = 1; i <= 2 * hz; i++) {
      const released = queue.sample(start + 1 + i / hz, false, index === 8);
      assert.ok(Math.abs(released - start - i / hz) < 1e-6);
    }
  }
});

test('the watch holds the bar for a late visitor and the cellar inherits the delay', () => {
  for (const [round, mark] of [[8, 39], [9, 31.3]]) {
    const queue = new BayQueue();
    const start = startOf('basket');
    for (let i = -30; i <= 90; i++) {
      const shown = queue.sample(start + mark + i / 30, i >= -2, round === 8);
      if (i > 0) {
        assert.ok(Math.abs(shown - start - mark) < 1e-6);
        assert.equal(unloading(round, shown).gate, 1);
      }
    }
  }
  const start = startOf('chest');
  const hour = (second: number) => 10 + second / 3600;
  for (let t = 18; t < 42; t += 0.25) supplyRound(hour(start + t), true);
  const delayed = supplyRound(hour(104));
  assert.ok(delayed.time < 83);
  assert.equal(mealAt(hour(COOK + 1)).index, 7);
  assert.equal(mealAt(hour(COOK + 25)).index, 8);
  assert.ok(Math.abs(supplyRound(hour(660)).time - 660) < 1e-6);
  assert.equal(supplyRound(10.5).time, 0);
});
