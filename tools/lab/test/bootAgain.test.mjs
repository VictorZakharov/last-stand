// Which failed boots the lab tries once more.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { whyBootAgain } from '../node/bootAgain.mjs';

test('a boot whose files the browser dropped is tried again, though it gave up in the warm-ups', () => {
  const said = 'lab: the warm-ups after the lobby gave up (nothing moved for 30 s), waiting on rooms: tavern; '
    + 'requests lost: http://localhost:5191/src/world/rooms.ts (net::ERR_INSUFFICIENT_RESOURCES)';
  assert.match(whyBootAgain(said), /too many at once/);
});

test('a boot the GPU gave nothing is tried again, and said to be so', () => {
  assert.equal(whyBootAgain('lab: the game failed to boot: this browser does not support WebGL 2'), 'found no WebGL 2');
  assert.equal(whyBootAgain('lab: the game failed to boot: the context was lost'), 'failed');
});

test('a boot that gave up with every file come is not', () => {
  assert.equal(whyBootAgain('lab: the warm-ups after the lobby gave up (past 180 s); requests lost: none'), null);
});
