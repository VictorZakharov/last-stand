// The hand held out so a hilt is off his legs (`src/entities/models/hiltOffLeg.ts`), on a leg and a sword made up.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Mat4, Quat, Vec3 } from '../../../src/engine/api/index.ts';
import { HiltOffLeg, hiltOf, OFF_LEG } from '../../../src/entities/models/hiltOffLeg.ts';

/** the made-up thigh, straight down from his hip, and how far behind his fist the sword's pommel is (m) */
const THIGH = { name: 'thighR', a: new Vec3(0, 1, 0), b: new Vec3(0, 0.5, 0), r: 0.09 };
const POMMEL = 0.2, HALF = 0.02;
const FRAME = 1 / 60;

/** Every corner of a sword of square section, its blade up y from the fist. */
const sword = [];
for (let along = -POMMEL; along <= 1; along += 0.02) {
  for (const x of [-HALF, HALF]) for (const z of [-HALF, HALF]) sword.push(new Vec3(x, along, z));
}

/** The sword held at `hand` before the thigh, pointing straight ahead (+z), so its pommel lies back towards it. */
const ahead = (hand) =>
  new Mat4().compose(hand, new Quat().setFromAxisAngle(new Vec3(1, 0, 0), Math.PI / 2), new Vec3(1, 1, 1));

/** How far `hilt`'s corners are into the thigh with the hand moved `by` (m; less than 0, off it). */
function into(hilt, hand, by) {
  const placed = ahead(hand.clone().add(by));
  return Math.max(...hilt.map((corner) => {
    const at = corner.clone().applyMatrix4(placed);
    return THIGH.r - Math.hypot(at.x, at.z);
  }));
}
const hilt = hiltOf(sword);
const held = (off, hand) => off.hold(hilt, ahead(hand), hand, [THIGH], 1, FRAME);

test("a weapon's hilt is its corners from the pommel to the guard, none of its blade", () => {
  assert.ok(hilt.length > 20 && hilt.length < sword.length / 2, `${hilt.length} of ${sword.length} corners`);
  assert.ok(Math.min(...hilt.map((point) => point.y)) <= -POMMEL + 1e-6, 'its pommel is not in it');
  assert.ok(Math.max(...hilt.map((point) => point.y)) <= 0.2, 'its blade is in it');
});

test('a pommel in his thigh is held out of it, the hand going straight away from the leg', () => {
  const hand = new Vec3(0.02, 0.75, 0.2);
  assert.ok(into(hilt, hand, new Vec3()) > 0.08, 'the canary: it was not in his thigh to begin with');
  const by = held(new HiltOffLeg(), hand);
  assert.ok(into(hilt, hand, by) <= -OFF_LEG.clear / 2, `still ${into(hilt, hand, by)} m in it`);
  assert.ok(by.z > 0 && Math.abs(by.y) < 1e-6 && Math.abs(by.x) < by.z / 5, `it went ${by.toArray()}`);
  assert.ok(by.length() <= OFF_LEG.most);
});

test('a hand whose hilt is clear of his legs is left alone', () => {
  assert.equal(held(new HiltOffLeg(), new Vec3(0, 0.75, 0.2 + POMMEL)).length(), 0);
  assert.equal(held(new HiltOffLeg(), new Vec3(0.3, 0.75, 0.2)).length(), 0);
});

test('it begins and goes on smoothly as the pommel comes back past the middle of the leg', () => {
  let last = 0;
  for (let z = 0.4; z > 0.12; z -= 0.002) {
    const by = held(new HiltOffLeg(), new Vec3(0, 0.75, z));
    assert.ok(by.z >= 0, 'it went over to the other side of his leg');
    assert.ok(by.length() - last < 0.0045, `${by.length() - last} m further for 2 mm of the hand`);
    last = by.length();
  }
});

test('the hand is let back in over a few frames once the hilt is clear', () => {
  const off = new HiltOffLeg();
  const out = held(off, new Vec3(0, 0.75, 0.2)).length();
  const next = held(off, new Vec3(0, 0.75, 1)).length();
  assert.ok(next > out * 0.8 && next < out, `${out} m, then ${next}`);
  for (let frame = 0; frame < 60; frame++) off.letIn(FRAME);
  assert.ok(off.letIn(FRAME).length() < 1e-4);
});

test("what his arm's joints take back of it is made up for", () => {
  const off = new HiltOffLeg(), hand = new Vec3(0.02, 0.75, 0.2);
  // (an arm that brings the hand 2 cm back towards the leg, wherever it is sent)
  const taken = new Vec3(0, 0, -0.02);
  let left = 0;
  for (let frame = 0; frame < 5; frame++) {
    const by = held(off, hand).clone().add(taken);
    off.fitted(hand.clone().add(by), 1);
    left = into(hilt, hand, by);
    if (!frame) assert.ok(left > OFF_LEG.clear / 2, 'the canary: his arm took none of it back');
  }
  assert.ok(left <= 0, `still ${left} m in it`);
});
