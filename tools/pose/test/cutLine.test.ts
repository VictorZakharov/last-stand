// The line a blow leaves on a body (src/fx/cutLine.ts).
import assert from 'node:assert/strict';
import test from 'node:test';
import { Vec3 } from '../../../src/engine/api/index.ts';
import { cutLine } from '../../../src/fx/cutLine.ts';

/** the foe stands ahead of him */
const INTO = new Vec3(0, 0, 1);

test('a level sweep leaves a level line the way it goes', () => {
  const line = cutLine(new Vec3(-1, 0, 0.1).normalize(), INTO, new Vec3(0.2, 0, 1).normalize());
  assert.ok(line.x < -0.99 && Math.abs(line.y) < 0.05);
});

test('one driven straight in, its blade level, leaves a level line and not one down the body', () => {
  const line = cutLine(new Vec3(-0.1, 0.12, 0.98).normalize(), INTO, new Vec3(0.95, 0, 0.3).normalize());
  assert.ok(Math.abs(line.x) > 0.95, `ran ${line.x.toFixed(2)}, ${line.y.toFixed(2)}`);
});

test('one that goes across him with its blade upright leaves a level line', () => {
  const line = cutLine(new Vec3(1, 0.05, 0.2).normalize(), INTO, new Vec3(0, 1, 0.3).normalize());
  assert.ok(line.x > 0.99);
});

test('an overhead leaves one down the body', () => {
  const line = cutLine(new Vec3(0, -0.8, 0.6), INTO, new Vec3(0, 0.6, 0.8));
  assert.ok(line.y < -0.99);
});

test('a thrust has a line too', () => {
  const line = cutLine(INTO.clone(), INTO, INTO.clone());
  assert.ok(Math.abs(line.length() - 1) < 1e-6 && Math.abs(line.dot(INTO)) < 1e-6);
});
