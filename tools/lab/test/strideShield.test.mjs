// How far the arm that carries a shield goes into it (`page/strideShield.ts`), and the strap that keeps it out
// (`src/entities/models/shieldStrap.ts`), on an arm and a shield made up for it.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Mesh, Node } from '../../../src/engine/api/index.ts';
import * as shapes from '../../../src/engine/api/shapes/index.ts';
import {
  legInShield, ShieldOffLeg, strapGives, strapShield,
} from '../../../src/entities/models/shieldStrap.ts';
import { shieldCanary, shieldOver } from '../page/strideShield.ts';

/** the made-up forearm: its length and its half width (m), and how far the shield's middle is off the wrist */
const LONG = 0.27, HALF = 0.05, OFF = 0.08;
const DRESSED = { bracer: false, pauldron: false };

/** A forearm hanging straight down from its elbow, a shield on its hand facing out to his left, the hand turned `leans`
 *  (rad) on the wrist so the forearm goes in through the shield's back. */
function arm(leans = 0) {
  const root = new Node();
  const [shoulderL, elbowL, handL, shield] = [new Node(), new Node(), new Node(), new Node()];
  root.add(shoulderL);
  shoulderL.add(elbowL);
  elbowL.add(handL);
  handL.add(shield);
  const forearm = new Mesh(shapes.box(2 * HALF, LONG, 2 * HALF, 4, 12, 4));
  forearm.position.y = -LONG / 2;
  elbowL.add(forearm);
  elbowL.position.y = -0.3;
  handL.position.y = -LONG;
  const fist = new Mesh(shapes.box(0.06, 0.08, 0.08));
  fist.position.y = -0.06;
  handL.add(fist);
  handL.rotation.z = leans;
  shield.name = 'shield';
  shield.rotation.y = Math.PI / 2;
  shield.position.x = OFF;
  root.updateMatrixWorld(true);
  return { root, joints: { root, shoulderL, elbowL, handL }, shield };
}
const near = (value, wanted, by = 0.002) => assert.ok(Math.abs(value - wanted) < by, `${value} is not ${wanted}`);

test('an arm along the shield\'s back is clear of it by what is between them', () => {
  const { root, joints } = arm();
  const { arm: { into, part }, leg } = shieldOver(root, joints);
  assert.equal(leg, undefined);
  near(into, HALF - (OFF - 0.015));
  assert.equal(part, 'forearm');
});

test('no shield carried, none is read', () => {
  const { root, joints, shield } = arm();
  shield.visible = false;
  assert.equal(shieldOver(root, joints), undefined);
  assert.equal(shieldCanary(root, joints), undefined);
});

test('the planted shield, drawn in over the arm, is caught', () => {
  const { root, joints } = arm();
  assert.match(shieldCanary(root, joints), /^caught/);
});

test('a forearm through the shield is read, and the strap turns the shield till it is out', () => {
  const { root, joints, shield } = arm(0.5);
  const before = shieldOver(root, joints).arm.into;
  assert.ok(before > 0.05, `${before} before`);
  strapShield(joints.handL, joints.elbowL, joints.shoulderL, shield, DRESSED, 1);
  const after = shieldOver(root, joints).arm.into;
  assert.ok(after < 0.005, `${after} after`);
});

test('an arm well clear of its shield turns nothing', () => {
  const { joints, shield } = arm(-0.5);
  const was = shield.quaternion.clone();
  strapShield(joints.handL, joints.elbowL, joints.shoulderL, shield, DRESSED, 1);
  assert.ok(shield.quaternion.angleTo(was) < 1e-6);
});

test('an arm that points at its shield, held up before him, turns nothing however it leans', () => {
  for (const leans of [-0.4, -0.2, 0, 0.2, 0.4]) {
    const { root, joints, shield } = arm(leans);
    shield.rotation.set(Math.PI / 2, 0, 0);
    shield.position.set(0, -0.1, 0);
    root.updateMatrixWorld(true);
    const was = shield.quaternion.clone();
    strapShield(joints.handL, joints.elbowL, joints.shoulderL, shield, DRESSED, 1);
    assert.ok(shield.quaternion.angleTo(was) < 1e-6, `turned at ${leans}`);
  }
});

test('the arm is held out till its shield is clear of a knee that comes up beside it, and stays out a while', () => {
  const { root, joints, shield } = arm();
  const [hip, knee, ankle] = [new Node(), new Node(), new Node()];
  root.add(hip);
  hip.add(knee);
  knee.add(ankle);
  hip.position.set(0, -0.35, 0);
  knee.position.set(0.03, -0.25, 0.1);
  ankle.position.set(0, -0.3, -0.25);
  root.updateMatrixWorld(true);
  const into = legInShield(shield, hip, knee, ankle);
  assert.ok(into > 0.03, `${into} before`);
  const off = new ShieldOffLeg();
  const hold = () => {
    joints.shoulderL.rotation.set(0, 0, 0);
    root.updateMatrixWorld(true);
    off.hold(joints.shoulderL, shield, [hip, knee, ankle], 1, 1 / 60);
  };
  hold();
  const left = legInShield(shield, hip, knee, ankle);
  assert.ok(left < -0.005, `${left} after`);
  hip.position.x = -1;
  const out = () => 2 * Math.acos(Math.min(1, Math.abs(joints.shoulderL.quaternion.w)));
  hold();
  const held = out();
  assert.ok(held > 0.03, `${held} held out`);
  for (let frame = 0; frame < 240; frame++) hold();
  assert.ok(out() < 0.002, `${out()} left`);
});

test('the wrist gives by all of what is past its room, and begins to before it', () => {
  assert.equal(strapGives(-0.2, 0.1), 0);
  assert.equal(strapGives(0.3, 0.1), 0.3);
  near(strapGives(0, 0.1), 0.025, 1e-9);
  near(strapGives(0.1, 0.1), 0.1, 1e-9);
});
