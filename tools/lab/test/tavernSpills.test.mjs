// Read the actual ring mesh through a mug lift and wipe. No keeper pose or renderer required.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BAR } from '../../../src/data/tavern.ts';
import { Mat4, Node } from '../../../src/engine/api/index.ts';
import { barSpills } from '../../../src/world/tavernSpills.ts';

test('lifting a mug leaves a ring at its foot until the towel lies on it', () => {
  const towel = new Node();
  const x = BAR.x;
  const z = -1.5;
  const mug = { id: 0, place: { at: 'bar', x, z } };
  const ledger = { mugs: [mug], rev: 1 };
  const { rings, step } = barSpills(ledger, towel);
  const first = rings.count;
  step(0.02);
  assert.equal(rings.count, first);
  mug.place = { at: 'hero', who: 'ranger' };
  ledger.rev++;
  step(0.02);
  assert.equal(rings.count, first + 1);
  const pose = new Mat4();
  rings.getMatrixAt(first, pose);
  assert.ok(Math.abs(pose.elements[12] - x) < 0.001);
  assert.ok(Math.abs(pose.elements[14] - z) < 0.001);
  towel.position.set(x, BAR.top + 0.12, z);
  step(0.2);
  assert.equal(rings.count, first + 1);
  towel.position.y = BAR.top + 0.003;
  towel.scale.setScalar(0.0001);
  step(0.2);
  assert.equal(rings.count, first + 1);
  towel.scale.setScalar(1);
  step(0.02);
  step(0.15);
  assert.equal(rings.count, first);
});

test('the rings are bounded and old spills eventually dry', () => {
  const mug = { id: 0, place: { at: 'shelf', slot: 0 } };
  const ledger = { mugs: [mug], rev: 0 };
  const { rings, step } = barSpills(ledger, new Node());
  for (let i = 0; i < 24; i++) {
    mug.place = { at: 'bar', x: BAR.x - 0.2, z: BAR.from + 0.2 + 0.15 * i };
    ledger.rev++;
    step(0.02);
    mug.place = { at: 'keeper' };
    ledger.rev++;
    step(0.02);
  }
  assert.equal(rings.count, 16);
  step(66);
  assert.equal(rings.count, 0);
});
