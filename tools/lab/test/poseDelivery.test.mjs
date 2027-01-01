import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PoseDelivery } from '../../../src/entities/poseDelivery.ts';

test('a change spends the next solve early, a busy mirror keeps the edge, and a held action waits', () => {
  const delivery = new PoseDelivery();
  assert.equal(delivery.due(false, false, false), false);
  assert.equal(delivery.due(false, true, true), false);
  assert.equal(delivery.due(false, false, true), true);
  assert.equal(delivery.due(true, false, true), false);
  assert.equal(delivery.due(false, false, false), true);
  assert.equal(delivery.due(true, false, false, 'bow'), true);
  assert.equal(delivery.due(false, false, false, 'bow'), false);
  assert.equal(delivery.due(true, false, false, 'bow'), false);
  assert.equal(delivery.due(false, false, false, 'cast'), true);
  assert.equal(delivery.due(true, true, false), false);
  assert.equal(delivery.due(false, false, false), true);
});

test('a page-only action retains its turn across the handoff', () => {
  const delivery = new PoseDelivery();
  assert.equal(delivery.due(false, false, false, 'chop'), true);
  delivery.resetDelay();
  assert.equal(delivery.due(true, false, false, 'chop'), false);
  assert.equal(delivery.due(false, false, false, 'chop'), false);
  assert.equal(delivery.due(true, false, false, 'chop'), true);
});

test('even alternating transitions stay within one request of the cadence across distance changes', () => {
  const delivery = new PoseDelivery();
  let sent = 0, slots = 0;
  for (let i = 1; i <= 512; i++) {
    const regular = i % (i < 256 ? 4 : i < 384 ? 2 : 1) === 0, busy = i % 9 === 0;
    if (regular) slots++;
    if (delivery.due(regular, busy, i % 2 === 1, i % 3 ? 'bow' : undefined)) {
      assert.equal(busy, false);
      sent++;
    }
    assert.ok(sent <= slots + 1);
  }
  assert.ok(sent > 180);
});

function walking() {
  return {
    setOff: true, at: [3, 0, 1], look: { from: [3, 0, 1] },
    anim: { t: 10, dt: 0.04, move: 0, phase: 1, lean: 0, dead: -1 },
  };
}

const motion = { vx: 0, vz: 0, goal: { x: 5, z: 0, heavy: false }, goalSpeed: 5, facing: 0 };

test('lead follows the measured display delay, including braking and the heavy gait', () => {
  for (const hz of [60, 144]) {
    const delivery = new PoseDelivery();
    delivery.asked(0);
    delivery.applied(1 / hz);
    const state = walking(), heavy = walking();
    delivery.anticipate(state, motion, 6, 5);
    delivery.anticipate(heavy, { ...motion, goal: { ...motion.goal, heavy: true } }, 6, 5);
    assert.ok(Math.abs(state.anim.move - 14 / hz / 5) < 1e-9);
    assert.ok(heavy.anim.move > 0 && heavy.anim.move < state.anim.move);
    assert.equal(state.anim.lean, state.anim.move);
    assert.equal(state.anim.t, 10);
    assert.equal(state.anim.dt, 0.04);
    assert.equal(state.anim.phase, 1 + 6 / hz);
    assert.ok(state.at[0] > 3);
    assert.deepEqual(state.look.from, state.at);
    assert.equal(motion.vx, 0);
    const stop = walking();
    delivery.anticipate(stop, { ...motion, vx: 5, goal: { x: 0, z: 0 }, goalSpeed: 0 }, -6, 5);
    assert.ok(stop.anim.move < 1 && stop.anim.move > 0);
    assert.ok(stop.anim.phase < 1);
  }
});

test('no guess before a sample, after a gap or handoff, or across action and death', () => {
  const delivery = new PoseDelivery();
  const unchanged = (extra = {}) => {
    const state = walking();
    Object.assign(state.anim, extra);
    const original = structuredClone(state);
    delivery.anticipate(state, motion, 5, 5);
    assert.deepEqual(state, original);
  };
  unchanged();
  delivery.asked(0);
  delivery.applied(0.08);
  unchanged({ action: { name: 'bow', t: 0.5 } });
  unchanged({ dead: 0 });
  unchanged({ sit: {} });
  const fast = walking();
  delivery.anticipate(fast, { ...motion, vx: 20 }, 6, 5);
  assert.ok(fast.at[0] > 3 && fast.at[0] <= 3.12);
  delivery.asked(1);
  delivery.applied(2);
  unchanged();
  delivery.asked(2);
  delivery.applied(2.02);
  delivery.resetDelay();
  unchanged();
});
