// How deep one hand's fingers read in the other's (page/handsMeet.ts): clear, side by side, and across each other.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Node, Vec3 } from '../../../src/engine/api/index.ts';
import { deepInFingers, fingersOf, FINGER_ROUND, FINGERS_MOST, palmAxes, wayBetween } from '../page/handsMeet.ts';

const stretch = (from, to) => ({ from: new Vec3(...from), to: new Vec3(...to) });
const finger = stretch([0, 0, 0], [0, 0.04, 0]);

function jointAt(x, y, z) {
  const node = new Node();
  node.position.set(x, y, z);
  return node;
}

function heldHand() {
  const digit = x => ({ j: [jointAt(x, -0.1, 0), jointAt(x, -0.14, 0), jointAt(x, -0.14, -0.02)] });
  return { f: [0.03, 0.01, -0.01, -0.03].map(digit), thumb: digit(0.07) };
}

test('curling the thumb or ring finger leaves the measured wrist angle alone', () => {
  const hand = heldHand();
  hand.thumb.j[1].position.set(0.02, 0.01, 0.04);
  hand.f[2].j[1].position.set(-0.02, -0.1, 0.04);
  const axes = palmAxes(hand, new Vec3());
  assert.ok(axes.knuckles.distanceTo(new Vec3(0, -1, 0)) < 1e-8);
  assert.ok(axes.across.distanceTo(new Vec3(-1, 0, 0)) < 1e-8);
});

test('both joint spans on each digit are measured without the old skin bone order', () => {
  const spans = fingersOf({ hands: [heldHand()] }, 0);
  assert.equal(spans.length, 10);
  assert.ok(spans[0].from.distanceTo(new Vec3(0.03, -0.1, 0)) < 1e-8);
  assert.ok(spans[0].to.distanceTo(spans[1].from) < 1e-8);
});

test('fingers apart are clear of each other', () => {
  assert.equal(deepInFingers([finger], [stretch([0.03, 0, 0], [0.03, 0.04, 0])]), 0);
});

test('fingers pressed side by side pass', () => {
  const beside = stretch([FINGER_ROUND * 2 - 0.002, 0, 0], [FINGER_ROUND * 2 - 0.002, 0.04, 0]);
  const deep = deepInFingers([finger], [beside]);
  assert.ok(deep > 0 && deep < FINGERS_MOST, `${deep}`);
});

test('a finger across another is caught, neither end of it near', () => {
  const across = stretch([-0.05, 0.02, 0], [0.05, 0.02, 0]);
  assert.ok(deepInFingers([finger], [across]) > FINGERS_MOST);
});

test('the way between two stretches end to end is the gap between their ends', () => {
  const beyond = stretch([0, 0.05, 0], [0, 0.09, 0]);
  assert.ok(Math.abs(wayBetween(finger, beyond) - 0.01) < 1e-9);
});
