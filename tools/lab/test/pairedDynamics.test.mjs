import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PairedDynamics } from '../../../src/entities/models/pairedDynamics.ts';

const dt = 1 / 240;
function moving() {
  const p = new PairedDynamics();
  p.advance(dt, 2);
  p.hip.goal = 0.2;
  p.ribs.goal = 0.45;
  p.hands[0].yaw.goal = 1;
  p.hands[0].x.goal = 0.35;
  p.hands[1].pitch.goal = 0.5;
  for (let i = 0; i < 7; i++) p.advance(dt, 2);
  return p;
}

test('identical drives yield differently on a miss, a light contact and a Brute', () => {
  const miss = moving(), light = moving(), brute = moving();
  assert.ok(miss.energy > 0);
  light.contact(0, 0.72);
  brute.contact(0, 1.32);
  assert.equal(miss.loss, 0);
  assert.ok(brute.loss > light.loss && light.loss > 0);
  for (const p of [miss, light, brute]) p.advance(dt, 2);
  assert.ok(miss.hands[0].yaw.q > light.hands[0].yaw.q && light.hands[0].yaw.q > brute.hands[0].yaw.q);
  assert.equal(miss.hands[1].pitch.v, brute.hands[1].pitch.v);
  assert.equal(brute.loss, 0);
  brute.contact(1, 0.72);
  assert.equal(brute.absorbed, 2);
  assert.ok(brute.loss > 0);
});

test('yaw momentum can only change through support or an external impulse inside joint limits', () => {
  const p = moving();
  for (const plants of [0, 0, 1, 2]) {
    const before = p.momentum;
    p.advance(dt, plants);
    if (plants === 2) p.contact(0, 0.72);
    if (!plants) assert.equal(p.groundImpulse, 0);
    assert.ok(Math.abs(p.momentum - before - p.groundImpulse - p.externalImpulse) < 1e-8);
  }
});

test('an interruption releases the drive, and a redirected goal must brake the moving arm', () => {
  const p = moving();
  const prev = p.energy;
  p.coast(dt, true);
  assert.ok(p.energy < prev && p.energy > 0);
  const hand = p.hands[0].x;
  hand.goal = -0.4;
  const x = hand.q;
  p.advance(dt, 1);
  assert.ok(hand.q > x && hand.a < 0);
  assert.ok(Math.abs(hand.a * hand.mass) <= hand.force + 1e-8);
  for (let i = 0; i < 120; i++) p.advance(dt, 2);
  assert.ok(hand.q < -0.35);
});

test('on release gravity lowers both hands, the points lag and a flinch gives up the pose', () => {
  const grip = () => ({ at: { x: 0, y: -0.38, z: 0.18 }, dir: { x: 0, y: -0.6, z: 0.8 } });
  for (const hz of [60, 240]) {
    const p = new PairedDynamics();
    p.hands[1].pitch.goal = 1.2;
    p.advance(1 / hz, 2);
    p.coast(1 / hz, false, true);
    const [right, left] = p.hands;
    assert.ok(right.y.v < 0 && right.y.v === left.y.v);
    assert.ok(right.pitch.v < left.pitch.v && left.pitch.v < 0);
    for (let i = 1; i < hz * 0.4; i++) p.coast(1 / hz, false, true);
    const lowered = grip();
    p.settle(grip(), lowered);
    assert.equal(lowered.at.y, -0.38);
    assert.ok(lowered.dir.y > -0.6);
    p.coast(1 / hz, true);
    p.coast(1 / hz, false, true);
    const fresh = grip();
    p.settle(fresh, grip());
    assert.deepEqual(fresh, grip());
  }
});

test('the same moving reference at both clocks reaches the same part of the arc', () => {
  function arc(hz) {
    const p = new PairedDynamics();
    for (let i = 0; i <= hz / 4; i++) {
      p.hands[0].yaw.goal = Math.sin(11 * i / hz);
      p.advance(1 / hz, 2);
    }
    return p.hands[0].yaw;
  }
  const live = arc(60), slow = arc(240);
  assert.ok(Math.abs(live.q - slow.q) < 0.04 && Math.abs(live.v - slow.v) < 0.6);
});
