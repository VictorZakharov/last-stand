import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SwordMomentum } from '../../../src/combat/swordMomentum.ts';

function line(speed, hz = 60) {
  const edge = new SwordMomentum();
  for (let i = 0; i <= hz / 5; i++) edge.sample(i / hz, { x: speed * i / hz, y: 0, z: 0 });
  return edge;
}

test('the same swing pays the same across frame rates, including partway through a frame', () => {
  for (const hz of [30, 60, 120, 240]) {
    for (const fraction of [0, 0.3, 1]) {
      const scale = speed => line(speed, hz).scale(fraction);
      assert.ok(Math.abs(scale(30) - 1) < 1e-8);
      assert.ok(scale(11) < scale(30) && scale(30) < scale(35));
      assert.equal(scale(0), 0.78);
      assert.equal(scale(200), 1.12);
    }
  }
});

test('reversing or speeding up after a touch earns no extra damage on that touch', () => {
  const edge = line(30);
  edge.sample(0.2 + 1 / 60, { x: 6 - 30 / 60, y: 0, z: 0 });
  assert.ok(Math.abs(edge.scale(0) - 1) < 1e-8);
  assert.equal(edge.scale(1), 0.78);
  const late = line(11);
  const prior = late.scale(1);
  late.sample(0.2 + 1 / 60, { x: 5, y: 0, z: 0 });
  assert.ok(Math.abs(late.scale(0) - prior) < 1e-8);
});

test('the next body in a pass gets the residual momentum of the contacting hand only', () => {
  const left = line(30), right = line(30), brute = line(30);
  right.spend(0.72);
  brute.spend(1.32);
  assert.ok(brute.scale(0.8) < right.scale(0.8) && right.scale(0.8) < left.scale(0.8));
  // The visible movement since the impact is already slowed by the
  // motors. The old samples expire, so there is no double penalty.
  right.sample(0.2 + 1 / 30, { x: 6 + 30 / 30, y: 0, z: 0 });
  assert.ok(Math.abs(right.scale(1) - 1) < 1e-8);
});
