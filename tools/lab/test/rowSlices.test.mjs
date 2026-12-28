// The hall's other heroes must be built before the loading screen leaves, on slow frames as on quick ones.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LobbyPace, RowPace } from '../../../src/game/rowSlices.ts';

test('the draw and the plinths spend one deadline with the lobby queue', () => {
  const pace = new LobbyPace();
  const room = pace.begin(100, 112);
  assert.ok(room > 4 && room < 5);
  assert.equal(pace.remaining(115, false), room - 3);
  assert.equal(pace.remaining(118, false), 0);
});

test('WebGL leaves the last piece room even when the plinths and the queue both run', () => {
  const pace = new LobbyPace();
  assert.equal(pace.begin(100, 105, true), 4);
  assert.equal(pace.left(107), 2, 'painting the digits spends the plinths’ time too');
  assert.equal(pace.left(108.9), 0);
  assert.equal(pace.remaining(108, false), 1);
  assert.equal(pace.remaining(109, false), 0);
  for (let i = 1; i <= 4; i++) assert.equal(pace.begin(100, 112, true), i === 4 ? 1 : 0);
  assert.equal(pace.left(114), 0, 'one long paint cannot also start the plinths');
  assert.equal(pace.remaining(113, false), 0);
});

test('a slow fourth WebGL draw waits for room without starving a consistently busy device', () => {
  const pace = new LobbyPace();
  for (let i = 0; i < 4; i++) assert.equal(pace.begin(0, 15, true), 0);
  assert.equal(pace.begin(0, 10, true), 1);
  assert.equal(pace.left(11), 0);
  for (let i = 1; i <= 8; i++) assert.equal(pace.begin(0, 16, true), i === 8 ? 1 : 0);
  assert.equal(pace.begin(0, 8, true), 1);
  assert.equal(pace.begin(0, 9.7, true), 0);
});

test('an overrun reserves no second slice, four busy draws still make progress', () => {
  const pace = new LobbyPace();
  for (let i = 1; i <= 8; i++) {
    const allowed = i % 4 === 0 ? 1 : 0;
    assert.equal(pace.begin(30, 59), allowed);
    assert.equal(pace.remaining(59, true), allowed);
    assert.equal(pace.remaining(60.1, true), 0);
  }
  assert.ok(pace.begin(100, 104) > 12);
  assert.ok(pace.remaining(105, true) < 1.5);
});

test('the opening protects a high refresh display without starving later work', () => {
  const pace = new LobbyPace();
  for (let i = 1; i <= 5; i++) {
    pace.begin(100, 110);
    assert.equal(pace.remaining(110, true), i === 4 ? 0.25 : 0);
  }
  assert.ok(pace.remaining(110, false) > 6);
});

const open = { focused: true, covered: false, booting: false };
const covered = { ...open, covered: true };

function sliceAfter(waitedMs, moment, hurried = false) {
  const pace = new RowPace();
  if (hurried) void pace.hurry();
  pace.waited(waitedMs, moment);
  return pace.sliceMs;
}

/** seconds the page takes to do `workMs` of building where each frame costs `frameMs` besides */
function secondsFor(workMs, frameMs, slice) {
  let left = workMs, ms = 0;
  while (left > 0) {
    const took = Math.min(left, slice(frameMs));
    left -= took;
    ms += frameMs + took;
  }
  return ms / 1000;
}

test('a 144 Hz frame in the open gives up no more than it did', () => {
  assert.equal(sliceAfter(7, open), 1.5);
});

test('a slow frame in the open gives up a fifth of itself, never more than 6 ms', () => {
  assert.equal(sliceAfter(20, open), 4);
  assert.equal(sliceAfter(200, open), 6);
});

test('behind the loading screen half of a frame goes to the build, and all it may once nothing else is left', () => {
  assert.equal(sliceAfter(7, covered), 3.5);
  assert.equal(sliceAfter(40, covered), 20);
  assert.equal(sliceAfter(500, covered), 30);
  assert.equal(sliceAfter(7, { ...covered, booting: true }), 8);
  assert.equal(sliceAfter(7, covered, true), 30);
  assert.equal(sliceAfter(7, open, true), 1.5, 'never in the open');
});

test('the hero in focus is built first, at the pace he had', () => {
  assert.equal(sliceAfter(7, { ...open, focused: false }), 8);
});

test('the loading screen lets go of the row once a frame is quick, and waits on where none is', async () => {
  const letGo = async (waits) => {
    const pace = new RowPace();
    for (let frame = 0; frame < 5; frame++) pace.waited(2, { ...covered, booting: true });
    let quick = false;
    void pace.hurry().then(() => { quick = true; });
    for (const waitedMs of waits) pace.waited(waitedMs, covered);
    await Promise.resolve();
    return quick;
  };
  // (as measured on one machine: Chrome's first frames after the boot, then Breeze's, a lone quick one much later)
  assert.equal(await letGo([44, 33, 25, 13, 4]), true);
  assert.equal(await letGo([56, 37, 12, 14, 11, 12, 11, 32, 16, 4]), false);
});

test('a row opened from the village takes half of each frame, never more than 16 ms', () => {
  const eagerSlice = (waitedMs) => {
    const pace = new RowPace(true);
    pace.waited(waitedMs, { ...open, focused: false });
    return pace.sliceMs;
  };
  assert.equal(eagerSlice(7), 3.5);
  assert.equal(eagerSlice(20), 10);
  assert.equal(eagerSlice(200), 16);
  // (the three heroes' 1.2 s of building, as measured in frames of 16 ms: the player waits 1 to 2 s for the first two)
  assert.ok(secondsFor(800, 16, eagerSlice) < 2.5);
});

// (the canary: what a fixed 1.5 ms makes of the same frames)
test('two heroes behind the loading screen are built in about 6 s of 40 ms frames', () => {
  const seconds = secondsFor(2000, 40, (waitedMs) => sliceAfter(waitedMs, covered));
  assert.ok(seconds < 6.5, `took ${seconds} s`);
  assert.ok(secondsFor(2000, 40, () => 1.5) > 50);
});
