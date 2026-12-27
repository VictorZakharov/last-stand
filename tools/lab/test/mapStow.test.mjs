// Each grip meets the same folded packet and settles back into the ordinary pose.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stowFor, cantAt, raiseSpeed } from '../../../src/entities/mapStow.ts';

test('the grip decides the stow, even for a two-handed bow', () => {
  const gear = { weapon: 'equipped', twoHanded: true };
  assert.equal(stowFor(gear, { arrowHead: {} }), 'bow');
  assert.equal(stowFor({ ...gear, school: 'fire' }, {}), 'staff');
  assert.equal(stowFor(gear, {}), 'heavy');
  assert.equal(stowFor({ weapon: null }, { arrowHead: {} }), 'light');
});

test('the bow cants left, the haft right, with no offset at either handoff', () => {
  assert.ok(cantAt('bow', true, .5) > 0);
  assert.ok(cantAt('staff', false, .5) < 0);
  for (const style of ['bow', 'staff', 'heavy', 'light']) {
    for (const left of [true, false]) {
      for (const at of [0, 1]) assert.ok(Math.abs(cantAt(style, left, at)) < 1e-8);
    }
    assert.ok(raiseSpeed(style, 0) > 0);
    assert.ok(raiseSpeed(style, 0) < raiseSpeed(style, .5));
  }
  assert.ok(raiseSpeed('heavy', .5) < raiseSpeed('light', .5));
});
