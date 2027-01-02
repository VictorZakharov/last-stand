import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EscortSharp, TalkSharp } from '../../../src/game/talkSharp.ts';

test('a village already below 24 fps never starts an expensive full-resolution camera boost', () => {
  for (const fps of [5, 6, 15, 20]) {
    const walk = new EscortSharp();
    const talk = new TalkSharp();
    for (let i = 0; i < 10; i++) {
      talk.frame(1 / fps, false);
      walk.frame(1 / fps, false, 0.5);
    }
    for (let i = 0; i < 30; i++) {
      assert.equal(talk.frame(1 / fps, true), 0);
      assert.equal(walk.frame(1 / fps, i < 10, 0.5, true), 0);
    }
  }
});

test('a stalled escort returns its pixel budget to Auto without waiting for both normal rating windows', () => {
  const walk = new EscortSharp();
  for (let i = 0; i < 40; i++) walk.frame(1 / 60, false, 0.5);
  assert.equal(walk.frame(1 / 60, true, 0.5), 1);
  assert.equal(walk.frame(0.2, true, 0.5), 1);
  walk.frame(0.2, true, 0.5);
  assert.equal(walk.frame(0.2, true, 0.5), 0);
  for (let i = 0; i < 120; i++) assert.equal(walk.frame(1 / 60, false, 0.5, true), 0);
});

test('an isolated stall before the gate or a capped 30 Hz screen can still show the finer shot', () => {
  const walk = new EscortSharp();
  for (let i = 0; i < 8; i++) walk.frame(1 / 30, false, 0.5);
  walk.frame(0.2, false, 0.5);
  for (let i = 0; i < 60; i++) assert.equal(walk.frame(1 / 30, true, 0.5), 1);
});

test('the escort holds detail through camera return and releases the render targets in bounded steps', () => {
  for (const base of [0.5, 0.75]) {
    const escort = new EscortSharp();
    for (let frame = 0; frame < 120; frame++) assert.equal(escort.frame(1 / 60, false, base), 0);
    for (let frame = 0; frame < 300; frame++) assert.equal(escort.frame(1 / 60, true, base), 1);
    let previous = 1;
    for (let frame = 0; frame < 180; frame++) {
      const current = escort.frame(1 / 60, false, base) || base;
      if (frame < 60) assert.equal(current, 1);
      assert.ok(previous >= current && previous - current <= 0.125);
      previous = current;
    }
    assert.equal(previous, base);
  }
});

test('the same resolution holds across successive shots, ambushes and arrival if the device keeps up', () => {
  const escort = new EscortSharp();
  assert.equal(escort.frame(1 / 60, false, 0.5, true), 0);
  for (let frame = 0; frame < 3600; frame++) {
    assert.equal(escort.frame(1 / 60, frame % 1200 < 80, 0.5, true), 1);
  }
  for (let frame = 0; frame < 60; frame++) escort.frame(1 / 30, false, 0.5, true);
  assert.ok(escort.frame(1 / 30, false, 0.5, true) < 1);
});

test('manual resolution, leaving the road or changing screens cancels a pending return', () => {
  const escort = new EscortSharp();
  assert.equal(escort.frame(1 / 60, true, 0.5), 1);
  assert.equal(escort.frame(1 / 60, true, 1), 0);
  assert.equal(escort.frame(1 / 60, false, 0.5), 0);
  assert.equal(escort.frame(1 / 60, true, 0.5), 1);
  escort.again();
  assert.equal(escort.frame(1 / 60, false, 0.5), 0);
});

test('a slow device keeps its measured share across escort shots and can shed the boost during the glide', () => {
  const escort = new EscortSharp();
  for (let frame = 0; frame < 60; frame++) escort.frame(1 / 60, false, 0.5);
  for (let frame = 0; frame < 30; frame++) escort.frame(1 / 30, true, 0.5);
  assert.equal(escort.frame(1 / 60, true, 0.5), 0.75);
  for (let frame = 0; frame < 180; frame++) escort.frame(1 / 60, false, 0.5);
  assert.equal(escort.frame(1 / 60, true, 0.5), 0.75);
  for (let frame = 0; frame < 30; frame++) escort.frame(1 / 30, false, 0.5);
  assert.equal(escort.frame(1 / 60, false, 0.5), 0);
});
