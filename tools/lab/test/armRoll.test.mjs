// An arm whose fit rolls it over about its reach in a frame is drawn rolling over (`src/entities/models/armRoll.ts`),
// on an arm made up for it.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Node, Quat } from '../../../src/engine/api/index.ts';
import { ArmRoll } from '../../../src/entities/models/armRoll.ts';

const UPPER = 0.3, FORE = 0.27, STEP = 1 / 60;
const DEG = 180 / Math.PI;

/** An arm down his side, bent by `bend` (rad) at the elbow. */
function arm(bend) {
  const [shoulder, elbow, hand] = [new Node(), new Node(), new Node()];
  elbow.position.set(0, -UPPER, 0);
  hand.position.set(0, -FORE, 0);
  elbow.rotation.x = -bend;
  shoulder.add(elbow);
  elbow.add(hand);
  return { shoulder, elbow, hand };
}

/** The way from the shoulder to the wrist. */
const reachOf = ({ shoulder, elbow, hand }) => hand.position.clone().applyQuaternion(elbow.quaternion)
  .add(elbow.position).applyQuaternion(shoulder.quaternion);

/** The arm as its fit has it on a frame: rolled `by` (rad) about its reach, its hand turned the same way still. */
function fitted(by, bend = 0.3) {
  const parts = arm(bend);
  const roll = new Quat().setFromAxisAngle(reachOf(parts).normalize(), by);
  parts.shoulder.quaternion.premultiply(roll);
  const forearm = parts.shoulder.quaternion.clone().multiply(parts.elbow.quaternion);
  parts.hand.quaternion.copy(forearm.invert());
  return parts;
}

/** `parts` placed as its fit has it on a frame. */
function fit(parts, by) {
  const as = fitted(by);
  for (const name of ['shoulder', 'elbow', 'hand']) parts[name].quaternion.copy(as[name].quaternion);
}

/** An arm and its roll, its shoulder in range however it turns unless `past` says. */
function rolling(past = () => 0) {
  const parts = arm(0.3);
  return { parts, roll: new ArmRoll(parts.shoulder, parts.elbow, parts.hand, past) };
}

/** Each frame's arm as drawn, its fit rolled as `rolls` says. */
function drawn(rolls, past) {
  const { parts, roll } = rolling(past);
  return rolls.map((by, frame) => {
    fit(parts, by);
    roll.settle(frame * STEP, STEP);
    const hand = parts.shoulder.quaternion.clone().multiply(parts.elbow.quaternion).multiply(parts.hand.quaternion);
    return { shoulder: parts.shoulder.quaternion.clone(), wrist: reachOf(parts), hand };
  });
}

const most = (frames, part) => {
  const turns = frames.slice(1).map((frame, i) => frame[part].angleTo(frames[i][part]));
  return Math.max(...turns) * DEG;
};

test('an arm thrown over to its other side goes over a few frames, its wrist and its hand where they were', () => {
  const frames = drawn(Array.from({ length: 60 }, (_, i) => (i < 20 ? 0 : 2.6)));
  assert.ok(most(frames, 'shoulder') < 20, `the shoulder turned ${most(frames, 'shoulder')} deg in a frame`);
  assert.ok(most(frames, 'hand') < 0.01);
  for (const { wrist } of frames) assert.ok(wrist.distanceTo(frames[0].wrist) < 1e-6);
  assert.ok(frames[59].shoulder.angleTo(fitted(2.6).shoulder.quaternion) * DEG < 1, 'it never got there');
});

test('an arm rolling steadily is drawn as its fit has it', () => {
  const rolls = Array.from({ length: 40 }, (_, i) => 0.2 * i);
  drawn(rolls).forEach(({ shoulder }, i) => {
    assert.ok(shoulder.angleTo(fitted(rolls[i]).shoulder.quaternion) < 1e-6, `frame ${i}`);
  });
});

test('an arm on its way over never goes further out of its range than its fit', () => {
  const over = fitted(2.6).shoulder.quaternion;
  const past = (turn) => Math.max(0, turn.angleTo(over) * DEG - 60);
  const frames = drawn(Array.from({ length: 60 }, (_, i) => (i < 20 ? 0 : 2.6)), past);
  for (const { shoulder } of frames.slice(20)) assert.ok(past(shoulder) < 1, `${past(shoulder)} deg past`);
  assert.ok(frames[20].shoulder.angleTo(over) * DEG > 40, 'it went over in a frame');
});

test('an arm not placed for a while starts afresh', () => {
  const { parts, roll } = rolling();
  fit(parts, 0);
  roll.settle(0, STEP);
  fit(parts, 2.6);
  roll.settle(1, STEP);
  assert.ok(parts.shoulder.quaternion.angleTo(fitted(2.6).shoulder.quaternion) < 1e-6);
});
