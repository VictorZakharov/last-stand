// What the engine is told of the pipelines compiled aside (src/engine/shadingWaits.ts): a number for one still
// compiling, none for one made, and each number told once, as its pipeline is made.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ShadingWaits } from '../../../src/engine/shadingWaits.ts';

/** An engine that writes down what it's told. */
function engine() {
  const told = [];
  return { told, pipeline_made: (number) => told.push(number) };
}

test('a pipeline made at once waits for nothing', () => {
  const waits = new ShadingWaits();
  assert.equal(waits.ask(), 0);
  waits.hand(null);
  assert.equal(waits.ask(), 0);
  waits.hand(() => true);
  assert.equal(waits.ask(), 0);
  assert.equal(waits.left, 0);
});

test('each question has a number of its own, told once its pipeline is made', () => {
  const waits = new ShadingWaits();
  const { told, ...rest } = engine();
  const made = { road: false, roof: false };
  waits.hand(() => made.road);
  const road = waits.ask();
  const roadAgain = waits.ask();
  waits.hand(() => made.roof);
  const roof = waits.ask();
  assert.equal(new Set([road, roadAgain, roof]).size, 3);
  waits.tell(rest);
  assert.deepEqual(told, []);
  made.road = true;
  waits.tell(rest);
  waits.tell(rest);
  assert.deepEqual(told, [road, roadAgain]);
  assert.equal(waits.left, 1);
  made.roof = true;
  waits.tell(rest);
  assert.deepEqual(told, [road, roadAgain, roof]);
  assert.equal(waits.left, 0);
});
