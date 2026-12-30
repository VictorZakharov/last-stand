// Whether a device keeps up with the large map brought closer (src/ui/villageMapPace.ts), told by its frames.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MapPace } from '../../../src/ui/villageMapPace.ts';

/** Whether any of `frames` ([how long it took in ms, whether the map's size changes in it]) says it's too much. */
const tooMuch = (frames) => {
  const pace = new MapPace();
  return frames.map(([ms, moves]) => pace.step(ms / 1000, moves)).some(Boolean);
};
const times = (count, frame) => Array.from({ length: count }, () => frame);

test('a device that keeps up draws it whole', () => {
  assert.equal(tooMuch([...times(30, [16.7, false]), ...times(20, [16.7, true])]), false);
  assert.equal(tooMuch([...times(30, [6.9, false]), ...times(20, [15, true])]), false);
});

test('frames that take far longer while it moves say it is too much', () => {
  assert.equal(tooMuch([...times(30, [16.7, false]), ...times(4, [50, true])]), true);
});

test('a frame waits for what the one before it drew: the first long one is not the map\'s', () => {
  assert.equal(tooMuch([...times(30, [16.7, false]), [50, true], [16.7, true], [16.7, true]]), false);
});

test('one long frame alone is another\'s doing', () => {
  assert.equal(tooMuch([...times(30, [16.7, false]), [16.7, true], [50, true], [16.7, true], [50, true]]), false);
});

test('a device as slow with the map at rest is not slowed by it', () => {
  assert.equal(tooMuch([...times(60, [40, false]), ...times(20, [45, true])]), false);
});

test('long frames with it at rest say nothing', () => {
  assert.equal(tooMuch(times(40, [50, false])), false);
});
