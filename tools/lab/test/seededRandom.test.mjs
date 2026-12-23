// The page's seeded random numbers (node/seededRandom.mjs): what draws from a stream of its own moves no one else's.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { seededRandom } from '../node/seededRandom.mjs';

/** The script run as a page runs it, on a window of its own; `use` is given that window, the globals put back. */
function inPage(use) {
  const kept = { random: Math.random, window: globalThis.window, Storage: globalThis.Storage };
  globalThis.window = { setTimeout: (callback) => callback(), setInterval: (callback) => callback() };
  globalThis.Storage = class { getItem() { return null; } };
  try {
    seededRandom();
    return use(globalThis.window);
  } finally {
    Math.random = kept.random;
    globalThis.window = kept.window;
    globalThis.Storage = kept.Storage;
  }
}

/** Three of the game's draws after `before`, the sequence started again first. */
const drawsAfter = (before) => inPage((page) => {
  page.__labSeed(7);
  before(page);
  return [Math.random(), Math.random(), Math.random()];
});

test('a sound that plays, and a timer that fires, leave the game\'s draws after them as they were', () => {
  const alone = drawsAfter(() => undefined);
  assert.deepEqual(drawsAfter((page) => page.__labOwnDraws(() => [Math.random(), Math.random()])), alone);
  assert.deepEqual(drawsAfter((page) => page.setTimeout(() => Math.random(), 5)), alone);
  assert.notDeepEqual(drawsAfter(() => Math.random()), alone);
});

test('a sound that throws gives the game its own numbers back, and what it returns is handed on', () => {
  const alone = drawsAfter(() => undefined);
  const thrown = drawsAfter((page) => assert.throws(() => page.__labOwnDraws(() => { throw new Error('no voice'); })));
  assert.deepEqual(thrown, alone);
  assert.equal(inPage((page) => page.__labOwnDraws(() => 'stop')), 'stop');
});
