import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DoorWatch, Sentry, visitorAngle, watchTurn } from '../../../src/world/castle/sentry.ts';

test('the sentry holds each glance and spends most of the watch looking ahead', () => {
  for (const offset of [0, 5.61, 29, 113]) {
    const turn = Array.from({ length: 40 * 60 }, (_, i) => watchTurn(i / 60, offset));
    assert.ok(turn.filter(a => a === 0).length > turn.length * 0.79);
    assert.ok(turn.filter(a => a === 0.31).length > 55);
    assert.ok(turn.filter(a => a === -0.25).length > 55);
    for (let i = 1; i < turn.length; i++) assert.ok(Math.abs(turn[i] - turn[i - 1]) < 0.015);
  }
});

function landing() {
  const post = (x: number) => new Sentry({ at: [x, 1.55], facing: 0, secs: 60, deed: 'guard' });
  const west = post(-2.75), east = post(2.75);
  const gate = new Sentry({ ...west.target, at: [-9.4, 15.1] });
  const watch = new DoorWatch(west, east, 0, gate, [[-4, 11], [0, 6]]);
  return { west, east, gate, watch };
}

test('a delayed relief walks back to the gate, leaving the third guard on watch', () => {
  const { west, east, gate, watch } = landing();
  const home = gate.target;
  for (const [first, other, third] of [[gate, east, west], [east, west, gate], [west, gate, east]]) {
    const post = other.target, held = third.target;
    watch.update(151, true, true, true);
    watch.update(60, true, true, true);
    assert.ok(!first.arrived && other.arrived);
    assert.equal(other.target, post);
    assert.deepEqual(first.route, [[-4, 11], [0, 6]]);
    assert.ok(watch.usesStairs(first) && !watch.usesStairs(other));
    const nods = new Set<Sentry>();
    for (let k = 0; k < 120; k++) {
      first.arrived = other.arrived = true;
      watch.update(1 / 30, true, true, true);
      if (watch.usesStairs(other)) assert.equal(other.target.at[1], 6);
      for (const guard of [first, other]) if (guard.nod > 0.10) {
        assert.equal(guard.partner, guard === first ? other.target : first.target);
        nods.add(guard);
      }
    }
    assert.deepEqual([...nods], [first, other]);
    assert.equal(first.target, post);
    assert.equal(other.target, home);
    assert.deepEqual(other.route, [[0, 6], [-4, 11]]);
    assert.equal(third.target, held);
  }
});

test('the staff and the relief take turns, finishing behind a closed door even after a delay', () => {
  const { watch, west } = landing();
  const step = () => watch.update(1 / 30, true, true, true);
  step();
  const outside = { ...west.target, at: [0, 1.15] as [number, number], facing: 0 };
  for (const morning of [false, true]) {
    const trip = watch.admit(outside, morning)!;
    assert.equal(trip.target.at[1] < 0, morning);
    for (let i = 0; i < 25; i++) step();
    assert.equal(trip.target.at[1] < 0, morning);
    for (let i = 0; i < 100; i++) step();
    assert.equal(watch.open, 1);
    assert.equal(trip.target.at[1] < 0, !morning);
    assert.equal(watch.admit(outside, morning), undefined);
    assert.equal(trip.finished, false);
    trip.arrived = true;
    step();
    assert.ok(watch.open > 0 && watch.open < 1);
    assert.equal(trip.finished, morning);
    assert.equal(watch.admit(outside, morning), undefined);
    for (let i = 1; i < 30; i++) step();
    assert.equal(trip.finished, morning);
    for (let i = 0; i < 5; i++) step();
    assert.equal(watch.open, 0);
    assert.equal(trip.finished, true);
  }
  watch.update(151, true, true, true);
  assert.equal(watch.admit(outside, false), undefined);
});

test('the night watch waits for a clear threshold and an actual replacement', () => {
  const { west, east, gate, watch } = landing();
  const at = gate.target;
  watch.update(0, false, true, true);
  assert.ok(!gate.awake && gate.target.at[1] < -1);
  watch.update(30, true, false, false);
  assert.ok(!west.awake && east.awake);
  watch.update(1, true, false, true);
  watch.update(60, true, false, true);
  assert.ok(west.awake && east.awake && !west.arrived);
  assert.ok(!watch.usesStairs(west) && !watch.usesStairs(east));
  assert.equal(watch.open, 1);
  watch.update(10, true, false, true);
  assert.equal(watch.open, 1);
  for (let i = 0; i < 240; i++) {
    west.arrived = east.arrived = true;
    watch.update(1 / 30, true, false, true, false);
    assert.ok(!gate.awake, 'the returning patrol is still on the stair');
  }
  assert.ok(west.awake && !east.awake);
  assert.equal(west.target.at[0], 2.75);
  assert.equal(watch.open, 0);
  assert.ok(east.target.at[1] < -1);
  assert.equal(watch.admit(at, true), undefined, 'a clerk cannot step out onto the returning patrol');
  const patrol = watch.admit(at, false)!;
  watch.update(1, true, false, true, false);
  assert.equal(patrol.arrived, false);
  patrol.arrived = true;
  watch.update(2, true, false, true, false);
  assert.ok(patrol.finished);
  watch.update(1, true, false, true);
  assert.ok(gate.awake && watch.usesStairs(gate));
  assert.equal(watch.open, 0);
  watch.update(1, true, false, true);
  assert.equal(watch.open, 1);
  assert.equal(gate.target.at[1], 0.94);
  assert.ok(watch.leavingArch(gate));
  watch.update(12, true, false, true);
  assert.equal(watch.open, 1);
  gate.arrived = true;
  watch.update(0.01, true, false, true);
  assert.ok(!gate.arrived && watch.open > 0 && gate.target === at);
  assert.ok(!watch.leavingArch(gate));
  watch.update(2, true, false, true);
  assert.equal(watch.open, 0);
  assert.equal(gate.target, at);
  assert.deepEqual(gate.route, [[0, 6], [-4, 11]]);
  assert.ok(watch.usesStairs(gate));
  gate.arrived = true;
  watch.update(1, true, false, true);
  assert.ok(!watch.usesStairs(gate));
});

test('doors follow a departing worker, keeping a reservation through a halted last stride', () => {
  const { watch, west } = landing();
  const run = (dt: number) => watch.update(dt, true, true, true);
  run(0);
  const trip = watch.admit(west.target, false)!;
  run(1);
  trip.advance(0.7);
  run(5);
  assert.equal(watch.open, 1);
  trip.advance(0.6);
  run(0.5);
  assert.ok(watch.open < 1 && !trip.finished);
  run(5);
  assert.ok(!trip.finished && !watch.admit(west.target, true));
  trip.advance(0);
  run(0.1);
  assert.ok(trip.finished && watch.admit(west.target, true));
});

test('at curfew the gate guard walks up after the landing clears and only disappears behind both leaves', () => {
  const { west, gate, watch } = landing();
  const at = gate.target;
  watch.update(0, true, true, true);
  watch.update(1, false, true, true);
  assert.equal(gate.target, at);
  assert.ok(gate.awake && !west.arrived);
  for (let i = 0; i < 120; i++) {
    west.arrived = true;
    watch.update(1 / 30, false, true, true);
  }
  assert.ok(!west.awake && gate.awake && !gate.arrived && watch.usesStairs(gate));
  assert.deepEqual(gate.route, [[-4, 11], [0, 6]]);
  watch.update(60, false, true, true);
  assert.equal(watch.open, 0);
  assert.equal(watch.admit(at, false), undefined);
  gate.arrived = true;
  watch.update(1, false, true, true);
  watch.update(1, false, true, true);
  assert.equal(watch.open, 1);
  assert.ok(gate.awake && gate.target.at[1] < -1);
  gate.arrived = true;
  watch.update(0.8, false, true, true);
  assert.ok(gate.awake && watch.open > 0);
  watch.update(0.3, false, true, true);
  assert.ok(!gate.awake && watch.open === 0);
  watch.update(1, false, true, true);
  assert.ok(watch.admit(at, false));
});

test('the watch follows a visitor across the post without looking behind or between floors', () => {
  const rad = Math.PI / 180;
  for (const facing of [0, -3, 2.8, 5.1]) {
    const look = (angle: number, d = 4, y = 0) =>
      visitorAngle(d * Math.sin(facing + angle * rad), d * Math.cos(facing + angle * rad), y, facing);
    for (const angle of [-87, -50, -21, 0, 12, 50, 88]) {
      const target = facing + Math.max(-50, Math.min(50, angle)) * rad;
      assert.ok(Math.abs(look(angle)! - target) < 1e-8);
    }
    assert.equal(look(95), null);
    assert.equal(look(-156), null);
    assert.equal(look(25, 5.1), null);
    assert.equal(look(20, 3, 3.2), null);
  }
});
