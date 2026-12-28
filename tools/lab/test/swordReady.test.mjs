import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SwordReady } from '../../../src/combat/swordReady.ts';
import { SWORD_CARRY as timing } from '../../../src/data/sword.ts';

test('a tap only draws, a held key can attack once drawn, at any clock rate', () => {
  for (const hz of [30, 60, 144, 240]) {
    const tap = new SwordReady(), hold = new SwordReady();
    assert.equal(tap.walking, false);
    assert.equal(tap.request(), false);
    assert.equal(tap.walking, true);
    assert.equal(hold.request(), false);
    for (let i = 1; i <= Math.ceil(timing.draw * hz); i++) {
      tap.step(1 / hz, false);
      hold.step(1 / hz, false);
      const clear = Math.ceil(timing.draw * timing.clear * hz);
      assert.equal(hold.request(), i >= clear);
      assert.equal(hold.fromDraw, i === clear);
    }
    assert.equal(tap.drawn, 1);
    assert.equal(tap.request(), true);
    assert.equal(hold.drawn, 1);
  }
});

test('only the frame leaving the belt opens directly from the draw', () => {
  const sword = new SwordReady();
  sword.request();
  sword.step(timing.draw * timing.clear, false);
  assert.equal(sword.request(), true);
  assert.equal(sword.fromDraw, true);
  sword.attack();
  assert.equal(sword.fromDraw, false);
  sword.step(timing.idle + timing.stow / 8, false);
  assert.equal(sword.request(), true);
  assert.equal(sword.fromDraw, false);
});

test('a short tap measures idle from press, regardless of release time', () => {
  for (const frames of [1, 5, 15]) {
    const sword = new SwordReady();
    for (let i = 0; i < 120; i++) {
      if (i < frames) assert.equal(sword.request(), false);
      assert.equal(sword.walking, true);
      sword.step(1 / 60, false);
    }
    assert.equal(sword.walking, false);
    assert.equal(sword.drawn, 1);
  }
});

test('the two seconds begin at the end of the last action and reset on a miss or follow-up', () => {
  for (const hz of [30, 60, 144, 240]) {
    const sword = new SwordReady();
    sword.step(3, true);
    sword.step(1.99, false);
    assert.equal(sword.walking, true);
    sword.step(0.1, true);
    for (let i = 1; i <= 2 * hz; i++) {
      sword.step(1 / hz, false);
      assert.equal(sword.walking, i < 2 * hz);
      assert.equal(sword.drawn, 1);
    }
    sword.step(timing.stow, false);
    assert.equal(sword.drawn, 0);
  }
});

test('crossing the timeout in one step, reversing a partial return, then resetting', () => {
  const sword = new SwordReady();
  sword.attack();
  sword.step(2 + timing.stow / 2, false);
  assert.equal(sword.walking, false);
  assert.ok(Math.abs(sword.drawn - 0.5) < 1e-8);
  const partial = sword.drawn;
  assert.equal(sword.request(), false);
  assert.equal(sword.drawn, partial);
  assert.equal(sword.walking, true);
  sword.step(timing.draw / 2, false);
  assert.equal(sword.request(), true);
  sword.reset();
  assert.equal(sword.drawn, 0);
  assert.equal(sword.walking, false);
});

test('a tap at the belt is owed its cut, once, as the sword clears the sheath', () => {
  const sword = new SwordReady();
  assert.equal(sword.request(), false);
  assert.equal(sword.due, false);
  let frames = 0;
  while (!sword.due && frames < 60) {
    sword.step(1 / 60, false);
    frames++;
  }
  assert.ok(frames > 5 && frames < 30, `due after ${frames} frames`);
  assert.equal(sword.request(), true);
  sword.attack();
  assert.equal(sword.due, false);
});

test('a sword put away owes nothing', () => {
  const sword = new SwordReady();
  sword.request();
  sword.reset();
  for (let i = 0; i < 60; i++) sword.step(1 / 60, false);
  assert.equal(sword.due, false);
});
