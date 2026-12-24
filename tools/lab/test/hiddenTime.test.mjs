// The page out of sight, as the performance recorder hears it (src/perf/hiddenTime.ts, #535): a hidden page gets no
// frames, so the time away falls whole between two of them, and the detector must not read it as the game freezing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { judge } from '../../../src/perf/detect.ts';
import { watchHidden } from '../../../src/perf/hiddenTime.ts';
import { STATE } from '../../../src/perf/traceFormat.ts';

/** A frame of the display's (ms) */
const FRAME = 1000 / 60;

/** A page and its clock, played by hand: `told` whether the page says when it's hidden and shown. */
function playedPage({ told = true, hidden = false } = {}) {
  let now = 0;
  const heard = [];
  const page = { hidden, addEventListener: (_type, fn) => heard.push(fn) };
  const watch = watchHidden(page, () => now);
  const say = (state) => {
    page.hidden = state;
    if (told) for (const fn of heard) fn();
  };
  return { watch, say, pass: (ms) => { now += ms; } };
}

/** Twenty seconds of smooth frames with `awayMs` in another tab half way, as the recorder keeps them, judged. */
function judgedWithTabSwitch(awayMs, options) {
  const { watch, say, pass } = playedPage(options);
  const interval = [];
  const state = [];
  const frame = (ms) => {
    interval.push(ms);
    state.push(watch.sinceLastFrame() ? STATE.hidden : 0);
  };
  const smooth = () => {
    for (let k = 0; k < 600; k++) {
      pass(FRAME);
      frame(FRAME);
    }
  };
  smooth();
  say(true);
  pass(awayMs);
  say(false);
  frame(awayMs);
  smooth();
  return judge({ interval, state, start: 0, count: interval.length, size: interval.length }, FRAME);
}

test('a few seconds in another tab are no stall of the game\'s, however long', () => {
  for (const awayMs of [300, 1500, 4600]) {
    const verdict = judgedWithTabSwitch(awayMs);
    assert.equal(verdict.slow, false, `${awayMs} ms away read as slow (${verdict.why})`);
    assert.equal(verdict.stalls, 0);
  }
});

test('the same gap with the page never hidden is a stall (canary)', () => {
  const verdict = judgedWithTabSwitch(4600, { told: false });
  assert.equal(verdict.slow, true);
  assert.equal(verdict.stalls, 1);
  assert.equal(verdict.longest, 4600);
});

test('a page is hidden for the one frame it comes back on, and for every frame it gets while hidden', () => {
  const { watch, say } = playedPage();
  assert.equal(watch.sinceLastFrame(), false);
  say(true);
  assert.equal(watch.sinceLastFrame(), true);
  assert.equal(watch.sinceLastFrame(), true);
  say(false);
  assert.equal(watch.sinceLastFrame(), true);
  assert.equal(watch.sinceLastFrame(), false);
});

test('the time hidden adds up over each time away, the one under way and a page opened hidden among them', () => {
  const { watch, say, pass } = playedPage({ hidden: true });
  pass(500);
  assert.equal(watch.total(), 500);
  say(false);
  pass(1000);
  assert.equal(watch.total(), 500);
  say(true);
  // (told twice, as a browser may)
  say(true);
  pass(2000);
  assert.equal(watch.total(), 2500);
  say(false);
  assert.equal(watch.total(), 2500);
});
