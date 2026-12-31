// What a press waits for before it goes ahead (src/game/warm.ts
// `whenWarm`): the programs it needs, worked out from what
// was pressed where that turns on it (a save slot: nothing for a hero of the class on show, #576).
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { runnerImport } from 'vite';

let warm;
let done;

beforeEach(async () => {
  const options = { configFile: false, logLevel: 'error' };
  ({ module: warm } = await runnerImport('./src/game/warm.ts', options));
  done = [];
});

const act = (slot) => done.push(slot);
/** Slot 1 holds the class on show; the others another. */
const slotNeeds = (slot) => (slot === 1 ? [] : ['fight', 'heroes']);
const pickSlot = () => warm.whenWarm(slotNeeds, act, (slot) => `Readying slot ${slot}`);
/** The turn a press held goes ahead in, once what it waits for is warm. */
const turn = () => new Promise((resolve) => { setImmediate(resolve); });

test('a press that needs nothing cold is done at once, with no bar', () => {
  pickSlot()(1);
  assert.deepEqual(done, [1]);
  assert.equal(warm.isReadying(), false);
  assert.equal(warm.isAsked('heroes'), false);
});

test('one that needs cold programs waits for them all under its label', async () => {
  pickSlot()(2);
  assert.equal(warm.readyingLabel(), 'Readying slot 2');
  warm.markWarm('fight');
  await turn();
  assert.deepEqual(done, []);
  warm.markWarm('heroes');
  await turn();
  assert.deepEqual(done, [2]);
  assert.equal(warm.isReadying(), false);
  assert.equal(warm.readyingLabel(), '');
});

test('pressed again while it waits, the last asking alone is done', async () => {
  const pick = pickSlot();
  pick(2);
  pick(3);
  assert.equal(warm.readyingLabel(), 'Readying slot 3');
  warm.markWarm('fight');
  warm.markWarm('heroes');
  await turn();
  assert.deepEqual(done, [3]);
});

test('one that needs nothing drops the one waiting: it never goes ahead later', async () => {
  const pick = pickSlot();
  pick(2);
  pick(1);
  assert.deepEqual(done, [1]);
  assert.equal(warm.isReadying(), false);
  assert.equal(warm.readyingLabel(), '');
  warm.markWarm('fight');
  warm.markWarm('heroes');
  await turn();
  assert.deepEqual(done, [1]);
});

test('a press after a dropped one waits on its own, and is done once', async () => {
  const pick = pickSlot();
  pick(2);
  pick(1);
  pick(3);
  assert.equal(warm.readyingLabel(), 'Readying slot 3');
  warm.markWarm('fight');
  warm.markWarm('heroes');
  await turn();
  assert.deepEqual(done, [1, 3]);
  assert.equal(warm.isReadying(), false);
});

test('another press waiting keeps its label and its bar as one is dropped', async () => {
  const pick = pickSlot();
  const fights = [];
  const start = warm.whenWarm(['fight'], () => fights.push('fight'), 'Readying the fight');
  start();
  pick(2);
  pick(1);
  assert.equal(warm.readyingLabel(), 'Readying the fight');
  assert.equal(warm.isReadying(), true);
  warm.markWarm('fight');
  await turn();
  assert.deepEqual(fights, ['fight']);
  assert.equal(warm.isReadying(), false);
});
