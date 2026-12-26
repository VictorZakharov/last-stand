// A talk's share of the screen's pixels (src/game/talkSharp.ts): all of them where the device holds its frames, fewer
// where it doesn't, and the level's own once the talk is over.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { TalkSharp } from '../../../src/game/talkSharp.ts';

/** `seconds` of frames at what `fpsAt` gives for the share the last one was drawn at; the last share. */
function play(sharp, seconds, on, fpsAt) {
  let share = 0;
  for (let time = 0; time < seconds;) {
    const dt = 1 / fpsAt(share);
    share = sharp.frame(dt, on);
    time += dt;
  }
  return share;
}

test('a device that holds its frames draws a talk at every pixel, and its level after it', () => {
  const sharp = new TalkSharp();
  play(sharp, 2, false, () => 100);
  assert.equal(play(sharp, 10, true, () => 90), 1);
  assert.equal(play(sharp, 0.1, false, () => 100), 0);
});

test('one that slows draws fewer within a second or two, and begins the next talk there', () => {
  const sharp = new TalkSharp();
  play(sharp, 2, false, () => 100);
  const slows = (share) => (share === 1 ? 35 : 80);
  assert.equal(play(sharp, 1.5, true, slows), 0.75);
  assert.equal(play(sharp, 10, true, slows), 0.75);
  play(sharp, 2, false, () => 100);
  assert.equal(sharp.frame(1 / 80, true), 0.75);
});

test('one that holds neither is left at its level', () => {
  const sharp = new TalkSharp();
  play(sharp, 2, false, () => 60);
  assert.equal(play(sharp, 4, true, (share) => (share ? 25 : 60)), 0);
});

test('a screen or a battery that shows 30 frames a second anyway takes nothing from the talk', () => {
  const sharp = new TalkSharp();
  play(sharp, 2, false, () => 30);
  assert.equal(play(sharp, 10, true, () => 29), 1);
});

test('one hitch, or a tab come back to, is not a slow device', () => {
  const sharp = new TalkSharp();
  play(sharp, 2, false, () => 100);
  play(sharp, 1, true, () => 90);
  sharp.frame(0.2, true);
  sharp.frame(30, true);
  assert.equal(play(sharp, 5, true, () => 90), 1);
});

test('another level or another screen is tried from the finest again', () => {
  const sharp = new TalkSharp();
  play(sharp, 2, false, () => 100);
  play(sharp, 3, true, (share) => (share === 1 ? 35 : 80));
  sharp.again();
  assert.equal(sharp.frame(1 / 80, true), 1);
});
