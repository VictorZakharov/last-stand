// Auto quality's pace (src/core/autoPace.ts): how long a level is judged over, when the level a step down left is
// tried again, and when a smaller screen asks for the levels above. #1351: "takes too long to settle on the right
// resolution". The whole of Auto, played on each device, is `npm run lab -- auto`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AUTO_QUALITY } from '../../../src/data/quality.ts';
import {
  comeBackTo, freshDip, judgedOver, reached, retryWait, screenShrank, warmGpuOverload,
} from '../../../src/core/autoPace.ts';

test('a GPU-bound village can ease off during background work without judging slow loading as play', () => {
  assert.ok(warmGpuOverload(71.6, 59.1, 14));
  assert.ok(warmGpuOverload(200, 196, 8));
  assert.equal(warmGpuOverload(71.6, 59.1, 2), false);
  assert.equal(warmGpuOverload(140, 41, 10), false);
  assert.equal(warmGpuOverload(71.6, 7, 14), false);
  assert.equal(warmGpuOverload(1000 / 30, 35, 30), false);
});

test('a trial of the level above is kept after a shorter window than a step down is judged over', () => {
  assert.equal(judgedOver(false), AUTO_QUALITY.window);
  assert.equal(judgedOver(true), AUTO_QUALITY.keepWindow);
  assert.ok(AUTO_QUALITY.keepWindow < AUTO_QUALITY.window);
  // (each trial is left at its first quick window under the target: a keep window holds two of them at least)
  assert.ok(AUTO_QUALITY.keepWindow >= 2 * AUTO_QUALITY.quickWindow);
});

test('the level a step down left is tried again within seconds, then after twice the wait each time', () => {
  const pace = { ...AUTO_QUALITY, retry: 8, retryMost: 64 };
  assert.deepEqual([0, 1, 2, 3].map((tries) => retryWait(tries, pace)), [8, 16, 32, 64]);
  // (past the longest wait, no more tries this visit: a device that can't hold the level spends four at most)
  assert.equal(retryWait(4, pace), Infinity);
  assert.equal(retryWait(-1, pace), 8);
});

test("the game's own first wait is well under main's 30 s, and its tries are bounded", () => {
  assert.ok(retryWait(0) <= 10, `the first wait ${retryWait(0)} s`);
  const tries = [0, 1, 2, 3, 4, 5, 6, 7, 8].filter((n) => Number.isFinite(retryWait(n)));
  assert.ok(tries.length >= 2 && tries.length <= 5, `${tries.length} tries`);
});

test("main's way back as a pace: one try after 30 s, none after", () => {
  const main = { ...AUTO_QUALITY, retry: 30, retryMost: 30 };
  assert.equal(retryWait(0, main), 30);
  assert.equal(retryWait(1, main), Infinity);
});

test('a level held as long as the longest wait starts its count again when left', () => {
  assert.equal(freshDip(AUTO_QUALITY.retryMost), true);
  assert.equal(freshDip(AUTO_QUALITY.retryMost - 1), false);
  assert.equal(freshDip(0), false);
});

test('a smaller screen asks for the levels above, a larger or a barely smaller one does not', () => {
  const judged = 5760 * 3600;
  assert.equal(screenShrank(judged, 2560 * 1440), true);
  assert.equal(screenShrank(judged, judged), false);
  assert.equal(screenShrank(judged, judged * 2), false);
  // (a phone's address bar shown or hidden: a few percent)
  assert.equal(screenShrank(judged, judged * 0.95), false);
  assert.equal(screenShrank(judged, judged * (1 - AUTO_QUALITY.screenDrop) - 1), true);
  // (nothing judged yet, or no screen read: no say)
  assert.equal(screenShrank(0, 100), false);
  assert.equal(screenShrank(judged, 0), false);
  // (no say of the screen at all: the lab's canary)
  assert.equal(screenShrank(judged, 1, { ...AUTO_QUALITY, screenDrop: 1 }), false);
});

test('a climb comes back to the highest level a step down left', () => {
  assert.equal(comeBackTo('medium', null), 'medium');
  assert.equal(comeBackTo('low', 'high'), 'high');
  assert.equal(comeBackTo('high', 'medium'), 'high');
  assert.equal(reached('high', 'medium'), true);
  assert.equal(reached('medium', 'medium'), true);
  assert.equal(reached('low', 'medium'), false);
});
