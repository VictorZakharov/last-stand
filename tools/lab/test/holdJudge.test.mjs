// The judge of a held button's play (page/holdJudge.ts): the fill where the hold is, back once let go, and the act.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HOLD_FAULTS, heldBy, judgeHold } from '../page/holdJudge.ts';

const TOLD = { name: 'played', holdMs: 1500, frameMs: 150 };
/** held 900 ms, let go for 300, pressed again: whole at 2700 */
const heardAtOnce = (at) => ({ at, heard: at });
const TURNS = { asked: [600, 1500, 1800], presses: [600, 1800].map(heardAtOnce), lifts: [1500].map(heardAtOnce) };

/** A play of `TURNS` drawn every 150 ms by `fillAt`, up to when it acted or `until`. */
function playedAs(fillAt, acted, until = 3300) {
  const frames = [];
  for (let at = 150; at <= until; at += 150) frames.push({ at, fill: fillAt(at), width: 240, height: 55 });
  return { frames, ...TURNS, acted };
}
const asHeld = (at) => heldBy({ frames: [], ...TURNS, acted: [] }, TOLD.holdMs, at).behind / TOLD.holdMs;

test('the hold grows as it is held, runs back once let go and goes on from there', () => {
  assert.equal(asHeld(600), 0);
  assert.equal(asHeld(1500), 0.6);
  assert.equal(asHeld(1650), 0.5);
  assert.equal(asHeld(1800), 0.4);
  assert.equal(heldBy({ frames: [], ...TURNS, acted: [] }, 1500, 5000).wholeAt, 2700);
});

test('a hold let go long enough runs back to none, never under it', () => {
  const played = { asked: [0, 200], frames: [], presses: [heardAtOnce(0)], lifts: [heardAtOnce(200)], acted: [] };
  assert.equal(heldBy(played, 1500, 1000).behind, 0);
});

test('a fill on the hold that acts at its end is clean', () => {
  assert.deepEqual(judgeHold(playedAs(asHeld, [2705]), TOLD).problems, []);
});

test('a lift the page hears a frame late may run on till it is heard, and no longer', () => {
  const late = { ...TURNS, lifts: [{ at: 1500, heard: 1700 }] };
  const runsOn = (until) => (at) => (at > 1500 && at < until ? (at - 600) / 1500 : asHeld(at));
  const judged = (until) => judgeHold({ ...playedAs(runsOn(until), [2705]), ...late }, TOLD).problems;
  assert.deepEqual(judged(1700), []);
  assert.ok(judged(1800 + 1)[0].includes(HOLD_FAULTS.fill));
});

test('a play that never let the button go, or let it go too late, is told of', () => {
  const never = { ...playedAs(() => 0, [2100]), presses: [heardAtOnce(600)], lifts: [] };
  assert.ok(judgeHold(never, TOLD).problems[0].includes(HOLD_FAULTS.apart));
  const late = { ...playedAs(asHeld, [2705]), lifts: [heardAtOnce(1810)], presses: [600, 1811].map(heardAtOnce) };
  assert.ok(judgeHold(late, TOLD).problems[0].includes('310 ms late'));
  const actedFirst = { ...playedAs(() => 0, [700]), presses: [heardAtOnce(600)], lifts: [] };
  assert.ok(!judgeHold(actedFirst, TOLD).problems.some((problem) => problem.includes(HOLD_FAULTS.apart)));
});

test('a fill gone as it is let go is caught', () => {
  const gone = (at) => (at > 1500 && at < 1800 ? 0 : asHeld(at));
  const { problems } = judgeHold(playedAs(gone, [2705]), TOLD);
  assert.ok(problems.some((problem) => problem.includes(HOLD_FAULTS.fill)));
});

test('a fill full from the press on is caught', () => {
  const { problems } = judgeHold(playedAs((at) => (at >= 1800 ? 1 : asHeld(at)), [2705]), TOLD);
  assert.ok(problems.some((problem) => problem.includes(HOLD_FAULTS.fill)));
});

test('a frame blank in the middle of the hold is caught', () => {
  const { problems } = judgeHold(playedAs((at) => (at === 1350 ? 0 : asHeld(at)), [2705]), TOLD);
  assert.ok(problems.some((problem) => problem.includes(HOLD_FAULTS.fill)));
});

test('a button that shrinks as it says to hold is caught', () => {
  const played = playedAs(asHeld, [2705]);
  for (const frame of played.frames) if (frame.at > 1500 && frame.at < 1800) frame.height = 49;
  assert.ok(judgeHold(played, TOLD).problems[0].includes(HOLD_FAULTS.size));
});

test('an act before the hold is whole, a late one and none at all are caught', () => {
  assert.ok(judgeHold(playedAs(asHeld, [2300]), TOLD).problems[0].includes(HOLD_FAULTS.early));
  assert.ok(judgeHold(playedAs(asHeld, [3200]), TOLD).problems[0].includes('late'));
  assert.ok(judgeHold(playedAs(asHeld, []), TOLD).problems[0].includes(HOLD_FAULTS.never));
});
