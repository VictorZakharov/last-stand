// What `lab stride` makes of a run's frames (page/strideJudge.ts): one part's lag behind another, a joint that snaps
// or stops at once, and a cycle whose end misses its start, each found where it's planted and not where it isn't.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  apart, between, bracedAt, fastestIn, jerksIn, lagOf, longestOff, pushesOf, seamsIn, shortestUp, snapsIn, swingOf,
  wholeStrides,
} from '../page/strideJudge.ts';

const RAD = Math.PI / 180;
/** frames a stride, and the frames of the run */
const STRIDE = 37.3;
const FRAMES = 160;

const phases = Array.from({ length: FRAMES }, (_, frame) => (frame / STRIDE) * Math.PI * 2 + 1.1);
/** A turn of `deg` about x. */
const about = (deg) => [Math.sin(deg * RAD / 2), 0, 0, Math.cos(deg * RAD / 2)];
/** A joint swinging `reach` deg either way, `late` deg of the cycle behind the phase. */
const swinging = (reach, late = 0) => phases.map((phase) => about(reach * Math.cos(phase - late * RAD)));

test('the angle between two turns, and the turn between them', () => {
  assert.ok(Math.abs(apart(about(10), about(35)) - 25) < 1e-6);
  assert.ok(apart(between(about(10), about(30), 0.25), about(15)) < 0.05);
  assert.ok(apart(about(10), about(10).map((value) => -value)) < 1e-4);
});

test('a swing\'s reach and its lag behind another, its steps\' bounce left out', () => {
  const count = wholeStrides(phases);
  const lead = phases.map((phase) => 30 * Math.cos(phase)).slice(0, count);
  const follow = phases.map((phase) => 5 + 12 * Math.cos(phase - 25 * RAD) + 6 * Math.cos(2 * phase)).slice(0, count);
  const at = phases.slice(0, count);
  assert.ok(Math.abs(swingOf(lead, at).reach - 30) < 0.5);
  assert.ok(Math.abs(swingOf(follow, at).reach - 12) < 0.5);
  assert.ok(Math.abs(lagOf(swingOf(lead, at), swingOf(follow, at)) - 25) < 2);
});

test('a smooth swing neither snaps, jerks nor misses its start', () => {
  const turns = { elbow: swinging(40), wrist: swinging(15, 30) };
  assert.deepEqual(snapsIn(turns, 3), []);
  assert.ok(jerksIn(turns)[0].by < 1.5);
  assert.ok(seamsIn(turns, phases)[0].by < 0.2);
});

test('a joint out of place for a frame snaps', () => {
  const wrist = swinging(15, 30);
  wrist[80] = about(40);
  const [worst] = snapsIn({ elbow: swinging(40), wrist }, 3);
  assert.equal(worst.joint, 'wrist');
  assert.ok(worst.frame === 80 || worst.frame === 81);
});

test('a joint that stops at once jerks though no frame\'s move stands out', () => {
  const elbow = swinging(40).map((turn, frame) => (frame > 60 ? about(12) : turn));
  elbow[60] = about(6);
  elbow[59] = about(0);
  elbow[58] = about(-6);
  assert.ok(jerksIn({ elbow }).find((worst) => worst.joint === 'elbow').by > 4);
});

test('a foot down again a frame after it left is the shortest it was up, one still up at the end left out', () => {
  const planted = [...'##....##.###....'].map((down) => down === '#');
  assert.deepEqual(shortestUp(planted), { frames: 1, at: 8 });
  assert.equal(shortestUp([true, true, false, false]), null);
  assert.equal(shortestUp([false, false, true, true]), null);
});

test('a body stopping is held up from the first frame a foot is down ahead of it', () => {
  const planted = [...'##...###'].map((down) => down === '#');
  assert.equal(bracedAt(planted, [2, -5, 10, 25, 30, 28, 26, 25], 15), 5);
  // (out there but in the air till it comes down under the body, or down and never out: nothing holds it up)
  assert.equal(bracedAt(planted, [2, -5, 10, 25, 30, 8, 6, 5], 15), null);
});

test('the longest a body was off both its feet', () => {
  const planted = Array.from({ length: 30 }, (_, i) => [i < 5 || i > 20, i > 7 && i < 12]);
  assert.deepEqual(longestOff(planted), { frames: 9, at: 12 });
  assert.deepEqual(longestOff(planted.slice(0, 5)), { frames: 0, at: 0 });
});

test('a body speeding up over a foot ahead of it stands on the wrong side to be pushed so', () => {
  const at = (x) => ({ x, y: 0, z: 0 });
  // (speeding up along x by 10 m/s a second; the left foot down throughout, the right landing at the last frame)
  const setOff = (left, right) => [0, 1, 2].map((frame) => ({
    hips: at(0),
    velocity: at(frame / 6),
    feet: [at(left), frame === 2 ? at(right) : null],
  }));
  const behind = pushesOf(setOff(-0.3, 0.02), 7, 0.05);
  assert.deepEqual([behind.frames, behind.wrong, behind.at], [2, 0, 2]);
  assert.ok(Math.abs(behind.landed - 0.02) < 1e-9);
  const ahead = pushesOf(setOff(0.3, 0.4), 7, 0.05);
  assert.deepEqual([ahead.frames, ahead.wrong], [2, 2]);
  assert.ok(Math.abs(ahead.landed - 0.4) < 1e-9);
  // (at an even speed nothing is asked of its feet)
  const even = pushesOf(setOff(0.3, 0.4).map((frame) => ({ ...frame, velocity: at(5) })), 7, 0.05);
  assert.equal(even.frames, 0);
});

test('the furthest a foot moved in a frame', () => {
  const points = Array.from({ length: 20 }, (_, i) => ({ x: i * 0.1 + (i >= 12 ? 0.4 : 0), y: 0, z: 0 }));
  const { by, at } = fastestIn(points);
  assert.equal(at, 12);
  assert.ok(Math.abs(by - 0.5) < 1e-9);
});

test('a cycle whose end misses its start is found, and by how much', () => {
  const drifting = phases.map((phase) => about(20 * Math.cos(phase) + 8 * phase / (Math.PI * 2)));
  const [worst] = seamsIn({ spine: drifting, hips: swinging(5) }, phases);
  assert.equal(worst.joint, 'spine');
  assert.ok(Math.abs(worst.by - 8) < 0.5);
});
