import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BAR_STILL_MOST_MS, fightBarProblems, fightBarsOf } from '../fightBar.mjs';
import { BarWatch } from '../../../src/ui/readyingDrawn.ts';
import { barPaced, beginsAgain, StepLine } from '../../../src/ui/readyingPace.ts';

const FRAME_MS = 1000 / 144;
const CREEPING = { glide: 0.3, creeps: true };

/** A bar drawn for `seconds` from empty, told `toldAt(ms)` each frame at `pace`: how full it stood in each frame. */
function drawn(seconds, toldAt, pace, frameMs = FRAME_MS) {
  const frames = [];
  let share = 0;
  for (let at = 0; at <= seconds * 1000; at += frameMs) {
    share = barPaced(share, toldAt(at), frameMs / 1000, pace);
    frames.push({ at, bar: share });
  }
  return frames;
}

/** The longest `frames` stood still, by the game's own watch. */
function longestStand(frames) {
  const watch = new BarWatch();
  for (const { at, bar } of frames) watch.frame(at, bar);
  return watch.down();
}

/** The report from play: told 52% soon after the press, then nothing till the shaders are done, 2.4 s later. */
const toldAsPlayed = (at) => (at < 1200 ? (0.52 * at) / 1200 : at < 3600 ? 0.52 : 1);

test('a bar told nothing for seconds goes on moving', () => {
  const stand = longestStand(drawn(3.5, toldAsPlayed, CREEPING));
  assert.ok(stand.still < 100, `it stood still ${stand.still} ms`);
});

test('the canary: the same bar without its creep stands still, and is caught', () => {
  const frames = drawn(3.5, toldAsPlayed, { ...CREEPING, creeps: false });
  const stand = longestStand(frames);
  assert.ok(stand.still > 1800, `it stood still only ${stand.still} ms`);
  assert.ok(Math.abs(stand.stillAt - 0.52) < 0.01);
  const fightBars = fightBarsOf({ fightBar: frames }, 0);
  assert.equal(fightBars.length, 1);
  assert.equal(fightBarProblems({ name: 'main', findings: { fightBars } }).length, 1);
});

test('the bar never goes back, never fills before it is told to, and moves through a wait of 20 s', () => {
  const frames = drawn(20, () => 0.1, CREEPING);
  frames.reduce((before, { bar }) => {
    assert.ok(bar >= before);
    return bar;
  }, 0);
  assert.ok(frames.at(-1).bar < 0.95);
  assert.ok(longestStand(frames).still < BAR_STILL_MOST_MS);
});

test('a bar begins empty as it comes up, and again under the label of a wait only begun, never along one wait', () => {
  assert.equal(beginsAgain(1, 0.65, true, false), true, 'newly up, a house told 65% at once');
  assert.equal(beginsAgain(0.8, 0.05, false, true), true, 'the heroes\' bar, then the fight\'s');
  assert.equal(beginsAgain(0.6, 0.55, false, true), false, 'the fight\'s label, then its battleground\'s');
  assert.equal(beginsAgain(0.8, 0.05, false, false), false, 'the same label');
});

test('a bar told it is nearly done still moves for the seconds its last step takes', () => {
  const frames = drawn(3, (at) => (at < 500 ? 0.9 * (at / 500) : 0.9), CREEPING);
  const stand = longestStand(frames);
  assert.ok(stand.still < 400, `it stood still ${stand.still} ms`);
});

test('the creep is the same at 30 and at 144 frames a second', () => {
  const [slow, fast] = [1000 / 30, FRAME_MS].map((ms) => drawn(3, () => 0, CREEPING, ms).at(-1).bar);
  assert.ok(Math.abs(slow - fast) < 0.01, `${slow} and ${fast}`);
});

test('told it is done, the bar is seen full in the two frames before a room opens', () => {
  const frame = (bar, told) => barPaced(bar, told, 1 / 60, CREEPING);
  const done = frame(frame(0.64, 1), 1);
  assert.ok(done > 0.95, `it stood at ${done} as the room opened`);
  // (the canary: told a hair less than done, it eases on as it always did, and would be caught)
  assert.ok(frame(frame(0.64, 0.999), 0.999) < 0.9);
});

test('told it is done, the bar fills', () => {
  assert.ok(drawn(1, () => 1, CREEPING).at(-1).bar === 1);
  assert.equal(barPaced(1, 1, 0.01, CREEPING), 1);
});

test('the watch tells one bar from the next', () => {
  const watch = new BarWatch();
  assert.equal(watch.down(), null);
  for (const at of [0, 100, 900]) watch.frame(at, 0.5);
  assert.deepEqual(watch.down(), { from: 0, ms: 900, still: 900, stillAt: 0.5 });
  watch.frame(5000, 0.1);
  assert.equal(watch.down().still, 0);
});

test('what the game says it drew is read before what its page told it', () => {
  const record = { barsDrawn: [{ at: 50, ms: 1400, still: 170, stillAt: 0.9 }], fightBar: drawn(1, () => 0, CREEPING) };
  const [bar, ...others] = fightBarsOf(record, 0);
  assert.equal(others.length, 0);
  assert.equal(bar.still, 170);
  assert.equal(bar.drawn, true);
});

test('each step under the bar stays long enough to be read, its count going up at once', () => {
  const line = new StepLine();
  assert.equal(line.say('Building the foes: 1 of 8', 0), 0);
  assert.equal(line.say('Building the foes: 2 of 8', 30), 0);
  assert.equal(line.words, 'Building the foes: 2 of 8');
  const wait = line.say('Drawing the map', 100);
  assert.ok(wait > 0, 'the next step took its place at once');
  assert.equal(line.words, 'Building the foes: 2 of 8');
  assert.equal(line.say('Preparing the graphics: 3 of 20', 100 + wait), 0);
  assert.equal(line.words, 'Preparing the graphics: 3 of 20');
  assert.equal(line.say('', 5000), 0);
  assert.equal(line.words, 'Preparing the graphics: 3 of 20');
  line.clear();
  assert.equal(line.words, '');
});
