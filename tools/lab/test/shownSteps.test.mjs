// The frame as the browser shows it read against the display's own frames (src/perf/shownSteps.ts): an interval is
// a whole number of the display's frames, and what's outside the GPU's clock is bracketed by the loads at which a
// frame keeps to one count of them or never makes it; and, whatever the display's rate, read from the GPU's own
// clock between two drawings sent one after the other.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ladderLines, middleOf, outsideOf, stepsOf, stillBetween, unseenOf,
} from '../../../src/perf/shownSteps.ts';

/** the S25's display: 122 frames a second */
const STEP = 8.2;

/** `count` intervals of `frames` of the display's frames each, a little off as a browser's clock reads them. */
const shownAfter = (frames, count) => Array.from({ length: count }, (_, at) => frames * STEP + (at % 2 ? 0.3 : -0.3));

/** A rung timed over `intervals`, its GPU's time `gpu`. */
function rung(name, intervals, gpu) {
  const frame = intervals.reduce((sum, one) => sum + one, 0) / intervals.length;
  return { name, frame, frames: intervals.length, gpu, steps: stepsOf(intervals, STEP) };
}

test('an interval is a whole number of the display\'s frames, the most frequent first', () => {
  const intervals = [...shownAfter(2, 7), ...shownAfter(3, 18)];
  assert.deepEqual(stepsOf(intervals, STEP), [[3, 18 / 25], [2, 7 / 25]]);
  // (never none of them: an interval shorter than half a frame is still a frame shown)
  assert.deepEqual(stepsOf([1], STEP), [[1, 1]]);
  assert.deepEqual(stepsOf([], STEP), []);
  assert.deepEqual(stepsOf([16], 0), []);
});

test('the middle of an odd and an even count', () => {
  assert.equal(middleOf([3, 1, 2]), 2);
  assert.equal(middleOf([4, 1, 2, 3]), 2.5);
  assert.equal(middleOf([]), 0);
});

test('the S25\'s frame: 16.1 ms of GPU shown every 22.3 ms is two and three of the display\'s frames in turn', () => {
  // (28% of its frames after 2 of the display's, 72% after 3: a mean of 22.3 ms)
  const whole = rung('the frame as it is', [...shownAfter(2, 28), ...shownAfter(3, 72)], 16.1);
  assert.ok(Math.abs(whole.frame - 22.3) < 0.1);
  // (a mix says only that its work is near a step: no bound either way)
  assert.deepEqual(outsideOf({ step: STEP, rungs: [whole] }), { atMost: null, atLeast: null });
});

test('a load that always fits its frames bounds the work outside the clock from above', () => {
  const grey = rung('a flat grey', shownAfter(1, 40), 5.0);
  const plain = rung('plain colours', shownAfter(2, 40), 8.3);
  const found = outsideOf({ step: STEP, rungs: [grey, plain] });
  // (5.0 ms of GPU shown every 8.2: at most 3.2 outside; the plain colours' 8.3 never within one frame: over nothing)
  assert.ok(Math.abs(found.atMost - 3.2) < 1e-9);
  assert.equal(found.atLeast, null);
});

test('a load never shown within the frames its GPU time fills bounds it from below', () => {
  const grey = rung('a flat grey', shownAfter(2, 40), 5.0);
  const found = outsideOf({ step: STEP, rungs: [grey] });
  // (5.0 ms fits one frame of 8.2, and it took two every time: over 3.2 ms outside, under 11.4)
  assert.ok(Math.abs(found.atLeast - 3.2) < 1e-9);
  assert.ok(Math.abs(found.atMost - 11.4) < 1e-9);
  // (and three every time: never within two, so over 11.4 outside, under 19.6)
  const slower = outsideOf({ step: STEP, rungs: [rung('a flat grey', shownAfter(3, 40), 5.0)] });
  assert.ok(Math.abs(slower.atLeast - 11.4) < 1e-9);
  assert.ok(Math.abs(slower.atMost - 19.6) < 1e-9);
});

test('a rung with no GPU time, or not timed, bounds nothing', () => {
  const nothing = rung('nothing sent', shownAfter(1, 40), null);
  const lost = { name: 'a quarter of the canvas', frame: 0, frames: 0, gpu: null, steps: [], lost: 'it threw' };
  assert.deepEqual(outsideOf({ step: STEP, rungs: [nothing, lost] }), { atMost: null, atLeast: null });
});

test('the ladder\'s lines: each rung\'s interval, its frames, the GPU\'s time and what lies between', () => {
  const nothing = rung('nothing sent', shownAfter(1, 40), null);
  const whole = rung('the frame as it is', [...shownAfter(2, 28), ...shownAfter(3, 72)], 16.1);
  const lost = { name: 'a quarter of the canvas', frame: 0, frames: 0, gpu: null, steps: [], lost: 'it threw' };
  const grey = rung('a flat grey', shownAfter(1, 40), 5.0);
  const lines = ladderLines({ step: STEP, rungs: [nothing, grey, lost, whole] });
  assert.match(lines[0], /8\.2 ms each here, 122 a second/);
  assert.equal(lines[1], '  nothing sent: 8.2 ms (shown after 1 of the display\'s frames 100%)');
  assert.equal(lines[2], '  a flat grey: 8.2 ms (shown after 1 of the display\'s frames 100%), the GPU\'s draws 5.0 ms '
    + 'by its clock, 3.2 between them');
  assert.equal(lines[3], '  a quarter of the canvas: not timed (it threw)');
  assert.equal(
    lines[4],
    "  the frame as it is: 22.3 ms (shown after 3 of the display's frames 72%, 2 28%), the GPU's " +
      'draws 16.1 ms by its clock, 6.2 between them'
  );
  assert.match(lines[5], /is at most 3\.2 ms here$/);
  // (a way that made pipelines of its own says so)
  const [, made] = ladderLines({ step: STEP, rungs: [{ ...grey, made: 8 }] });
  assert.match(made, /3\.2 between them, 8 pipelines made$/);
});

/** the canvases the rungs drawn again draw onto */
const WHOLE = 'the canvas whole';

/**
 * `shown` of the browser's frames, each `step` ms after the last, in each the frame drawn `draws` times: sent
 * `sent` ms apart, each `ms` of the GPU's time by its clock and `unseen` more that no stamp sees, a GPU that starts a
 * drawing as it has it and is done with the one before.
 */
function drawnAgain({ shown, draws, step, sent, ms, unseen }) {
  const drawings = [];
  let free = 0;
  for (let frame = 0; frame < shown; frame++) {
    for (let drawn = 0; drawn < draws; drawn++) {
      const sentAt = frame * step + drawn * sent;
      const began = Math.max(sentAt, free);
      free = began + ms + unseen;
      drawings.push({ shown: frame, sentAt, began, ms });
    }
  }
  return drawings;
}

test('between two drawings of one frame the GPU\'s clock stands still for its work no stamp sees', () => {
  // (the S25 as its play reads: 11 ms by its clock, 4 more unseen, the page sending the next 5 ms after)
  const drawings = drawnAgain({ shown: 10, draws: 2, step: 33.3, sent: 5, ms: 11, unseen: 4 });
  const found = stillBetween(drawings);
  assert.ok(Math.abs(found.between.still - 4) < 1e-9);
  assert.equal(found.between.sent, 5);
  assert.equal(found.between.pairs, 10);
  // (from a frame's last to the next's first: the GPU done at 30 ms, the next frame sent at 33.3, 7.3 after its end)
  assert.ok(Math.abs(found.across - 7.3) < 1e-6);
});

test('a drawing with no time back breaks its pairs, and frames not next to each other aren\'t read across', () => {
  const drawings = drawnAgain({ shown: 3, draws: 2, step: 33.3, sent: 5, ms: 11, unseen: 4 });
  // (the first frame's second drawing never stamped: no pair of that frame, none from it to the next)
  delete drawings[1].began;
  delete drawings[1].ms;
  const found = stillBetween(drawings);
  assert.equal(found.between.pairs, 2);
  assert.ok(Math.abs(found.across - 7.3) < 1e-6);
  const apart = stillBetween([drawings[0], drawings[4]]);
  assert.deepEqual(apart, { between: null, across: null });
  assert.deepEqual(stillBetween([]), { between: null, across: null });
});

/** A rung drawn again onto `of`, read from `drawings`. */
function againRung(name, of, draws, drawings, gpu) {
  return { name, frame: 33.3, frames: 10, gpu, steps: [[2, 1]], again: { draws, of }, ...stillBetween(drawings) };
}

test('a GPU slower than the page sends: its clock\'s stand between two is its own unseen work', () => {
  const twice = againRung('drawn twice', WHOLE, 2,
    drawnAgain({ shown: 10, draws: 2, step: 33.3, sent: 5, ms: 11, unseen: 4 }), 11);
  // (three times a frame the GPU runs into the next frame: nothing but its unseen work from a last to a first)
  const thrice = againRung('drawn three times', WHOLE, 3,
    drawnAgain({ shown: 10, draws: 3, step: 33.3, sent: 5, ms: 11, unseen: 4 }), 11);
  const [found] = unseenOf({ step: 16.7, rungs: [twice, thrice] });
  assert.equal(found.of, WHOLE);
  assert.ok(Math.abs(found.unseen - 4) < 1e-9);
  assert.equal(found.clock, 11);
  assert.ok(Math.abs(found.shown) < 1e-6);
  const lines = ladderLines({ step: 16.7, rungs: [twice, thrice] });
  assert.match(lines[1], /each drawing 11\.0 ms by the GPU's clock; sent 5\.0 ms apart, the GPU's clock stood still /);
  assert.match(lines[1], /still 4\.0 ms between two of one frame, 7\.3 from a frame's last to the next's first$/);
  assert.match(lines.at(-1), /^  so a drawing takes the GPU 4\.0 ms that its clock doesn't see \(the canvas whole: /);
});

test('a page slower to send than the GPU to draw: its clock\'s stand is its wait, and isn\'t read as work', () => {
  // (a desktop: 2 ms a drawing, the next sent 6 ms after: the GPU waits 4)
  const twice = againRung('drawn twice', WHOLE, 2,
    drawnAgain({ shown: 10, draws: 2, step: 16.7, sent: 6, ms: 2, unseen: 0 }), 2);
  assert.ok(Math.abs(twice.between.still - 4) < 1e-9);
  const [found] = unseenOf({ step: 16.7, rungs: [twice] });
  assert.equal(found.unseen, null);
  assert.equal(found.shown, null);
  assert.match(ladderLines({ step: 16.7, rungs: [twice] }).at(-1), /isn't read \(the canvas whole\)/);
});

test('a frame\'s first drawing sent to a GPU still at the frame before\'s: the stand reads short by its wait', () => {
  // (the ladder's canary, 20 ms of the page's work between its two: sent 21.8 ms apart, 7.2 each by the GPU's clock.
  // The next frame's first, sent 23.4 ms on, began 5.6 late behind the frame before's second, and the stand read 9.0
  // where the page's work less a drawing is 14.6, #1229; with the GPU waited out before each frame, it reads that)
  const behind = stillBetween(drawnAgain({ shown: 10, draws: 2, step: 23.4, sent: 21.8, ms: 7.2, unseen: 0 }));
  assert.ok(Math.abs(behind.between.still - 9) < 1e-6);
  const drained = stillBetween(drawnAgain({ shown: 10, draws: 2, step: 33.3, sent: 21.8, ms: 7.2, unseen: 0 }));
  assert.ok(Math.abs(drained.between.still - 14.6) < 1e-6);
  assert.ok(Math.abs(drained.between.sent - 21.8) < 1e-6);
});

test('a rung drawn again has no say in the intervals\' bound, and one never read between says so', () => {
  const unread = { name: 'drawn twice', frame: 33.3, frames: 10, gpu: 11, steps: [[2, 1]],
    again: { draws: 2, of: WHOLE }, between: null, across: null };
  assert.deepEqual(outsideOf({ step: 16.7, rungs: [unread] }), { atMost: null, atLeast: null });
  assert.deepEqual(unseenOf({ step: 16.7, rungs: [unread] }), []);
  assert.match(ladderLines({ step: 16.7, rungs: [unread] })[1], /no two drawings of one frame both timed$/);
});
