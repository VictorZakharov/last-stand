// The pure half of `lab profile`'s check of the whole profile's time (tools/lab/page/profilePace.ts): the lab's
// frames paced as a phone's, and the whole a profile said it would take as it went.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { offBy, phonePaced, saidWhole } from '../page/profilePace.ts';

/** A real clock the test moves by hand, and frames that each take `frameMs` of it. */
function handClock(frameMs) {
  let now = 1000;
  const realNow = () => now;
  const realFrame = async () => {
    now += frameMs;
  };
  const work = (ms) => {
    now += ms;
  };
  return { realNow, realFrame, work };
}

test("a frame faster than a phone's takes a phone's, a slower one its own, and work between frames " +
  "counts", async () => {
  const fast = handClock(7);
  const paced = phonePaced(fast.realNow, fast.realFrame, 20);
  const start = paced.clock();
  await paced.nextFrame();
  await paced.nextFrame();
  assert.equal(paced.clock() - start, 2 * 20);
  fast.work(5);
  assert.equal(paced.clock() - start, 2 * 20 + 5);
  await paced.nextFrame();
  assert.equal(paced.clock() - start, 3 * 20 + 5);
  const slow = handClock(40);
  const slowPaced = phonePaced(slow.realNow, slow.realFrame, 20);
  const slowStart = slowPaced.clock();
  await slowPaced.nextFrame();
  assert.equal(slowPaced.clock() - slowStart, 40);
});

test('the whole said is read where the profile is a share of the way, by its plan and by the old count', () => {
  // (a profile of 60 s, 1000 frames planned at the start, of which 400 drawn: its parts ended early)
  const said = [
    { at: 0, done: 1, total: 1000, left: 59_900 },
    { at: 6000, done: 100, total: 400, left: 54_000 },
    { at: 12_000, done: 200, total: 400, left: 48_500 },
    { at: 60_000, done: 400, total: 400, left: 0 },
  ];
  const whole = saidWhole(said, 60, 0.2);
  assert.equal(whole.planned, 60.5);
  // (12 s for 200 frames, and 800 more by the plan at the start)
  assert.equal(whole.counted, 12 + 48);
  assert.ok(offBy(whole.planned, 60) < 0.01);
  assert.equal(offBy(30, 60), 0.5);
  assert.equal(saidWhole(said.slice(0, 1), 60, 0.2), undefined);
});
