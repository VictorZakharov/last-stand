// How long a fight's loading bar stays over its first frames (src/game/fightCover.ts): till they come quickly, never
// shown between two slow ones, and never held on a device whose every frame is slow.
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { runnerImport } from 'vite';

let cover;

beforeEach(async () => {
  ({ module: cover } = await runnerImport('./src/game/fightCover.ts', { configFile: false, logLevel: 'error' }));
});

/** A run begun, then frames of `lengths` ms each: how many were drawn under the bar, and the ms it stayed. */
function drawnUnder(lengths) {
  let now = 1000;
  cover.coverFight(now);
  let frames = 0;
  for (const length of lengths) {
    cover.coverFrame(now);
    if (!cover.fightCovered()) return { frames, ms: now - 1000 };
    frames++;
    now += length;
  }
  return { frames, ms: Infinity };
}
const of = (count, length) => Array(count).fill(length);

test('quick frames from the start: only the HUD\'s first words are waited for', () => {
  assert.deepEqual(drawnUnder(of(50, 7)), { frames: 6, ms: 42 });
});

test('slow first frames are all drawn under the bar', () => {
  const { frames, ms } = drawnUnder([102, 147, 60, ...of(50, 14)]);
  assert.equal(frames, 6);
  assert.ok(ms > 102 + 147 + 60);
});

test('a slow frame late in it is waited out too', () => {
  assert.equal(drawnUnder([...of(5, 14), 90, ...of(50, 14)]).frames, 8);
});

test('a device whose every frame is slow is not held past the longest wait', () => {
  assert.ok(drawnUnder(of(50, 60)).ms <= 760);
  assert.ok(drawnUnder(of(50, 400)).frames <= 2);
});

test('a run left meanwhile shows what is behind it at once, told once', () => {
  let told = 0;
  cover.onFightCover(() => told++);
  cover.coverFight(0);
  cover.uncoverFight();
  cover.uncoverFight();
  assert.equal(cover.fightCovered(), false);
  assert.equal(told, 2);
});
