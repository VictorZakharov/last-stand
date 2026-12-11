// The press on the kit's panels and the pointer whose press it is (src/ui/kit/heldPress.ts): only its own lift ends
// it. On a phone the revive button held under one thumb was let go as the other left the move stick (#1140).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HeldPress } from '../../../src/ui/kit/heldPress.ts';

/** the touch revive button, and another panel */
const REVIVE = 'revive', OTHER = 'other';
/** the move stick's thumb, the revive's thumb, and the mouse */
const STICK = 3, THUMB = 4, MOUSE = 1;

/** What `press.ts` does as pointer `id` goes down on `at` (null: on no panel): the press let go, or 'passed'. */
function down(held, id, at) {
  if (held.passes(id, at)) return 'passed';
  return held.press(id, at);
}

/** What `press.ts` does as pointer `id` lifts: the press it ends, or 'passed'. */
function up(held, id) {
  if (held.passes(id)) return 'passed';
  return held.release();
}

test('the stick\'s thumb lifted leaves the revive held, and the revive\'s own lift ends it', () => {
  const held = new HeldPress();
  assert.equal(down(held, STICK, null), null);
  assert.equal(down(held, THUMB, REVIVE), null);
  assert.equal(up(held, STICK), 'passed');
  assert.equal(held.on, REVIVE);
  assert.equal(up(held, THUMB), REVIVE);
  assert.equal(held.on, null);
});

test('a thumb put on the stick while the revive is held takes nothing from it', () => {
  const held = new HeldPress();
  down(held, THUMB, REVIVE);
  assert.equal(down(held, STICK, null), 'passed');
  assert.equal(up(held, STICK), 'passed');
  assert.equal(held.on, REVIVE);
  assert.equal(up(held, THUMB), REVIVE);
});

test('another finger pressing another panel takes the press, the first let go', () => {
  const held = new HeldPress();
  down(held, THUMB, REVIVE);
  assert.equal(down(held, STICK, OTHER), REVIVE);
  assert.equal(up(held, THUMB), 'passed');
  assert.equal(up(held, STICK), OTHER);
});

test('the same panel pressed again by another finger is kept, its lift the new finger\'s', () => {
  const held = new HeldPress();
  down(held, THUMB, REVIVE);
  assert.equal(down(held, STICK, REVIVE), null);
  assert.equal(up(held, THUMB), 'passed');
  assert.equal(up(held, STICK), REVIVE);
});

test('the mouse, one pointer: pressed, lifted, and a lift with nothing pressed ends nothing', () => {
  const held = new HeldPress();
  assert.equal(up(held, MOUSE), null);
  assert.equal(down(held, MOUSE, OTHER), null);
  assert.equal(up(held, MOUSE), OTHER);
  assert.equal(down(held, MOUSE, null), null);
  assert.equal(up(held, MOUSE), null);
});
