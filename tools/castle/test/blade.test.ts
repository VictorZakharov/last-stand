// A point test at the tip missed the middle of a blade crossing the shield.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clearance } from '../blade.ts';

test('both ends can miss the shield while the middle cuts through it', () => {
  const guard = { x: -0.5, y: 0, z: 0.2 };
  const tip = { x: 0.5, y: 0, z: -0.2 };
  assert.ok(Math.abs(clearance(guard, tip, 0.3) + 0.12) < 1e-8);
  assert.ok(Math.abs(clearance(tip, guard, 0.3) + 0.12) < 1e-8);
});

test('a thrust along the shield normal and a blade beyond the rim', () => {
  const guard = { x: 0, y: 0.1, z: 0.7 };
  const tip = { ...guard, z: 0.078 };
  assert.equal(clearance(guard, tip, 0.3), tip.z);
  assert.equal(clearance(guard, tip, 0.09), Infinity);
  assert.equal(clearance({ ...guard, x: 0.4 }, { ...tip, x: 0.6 }, 0.3), Infinity);
});
