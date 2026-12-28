import assert from 'node:assert/strict';
import { test } from 'node:test';
import { KEEP_FOLK, KEEP_PLACES } from '../../../src/data/castleKeep.ts';
import { groundAt } from '../../../src/data/castlePlan.ts';
import { clearOfTeam } from '../../../src/world/castle/freightRoute.ts';
import { APPROACH, FORK, PAD, RACK } from '../../../src/world/castle/toolStations.ts';

test('the carrier backs straight between the forks and parks both pails outside the freight lane', () => {
  const [x, z] = RACK.at;
  assert.equal(APPROACH.at[1], z);
  assert.equal(RACK.facing, Math.PI / 2);
  assert.ok(APPROACH.at[0] - x > 1);
  for (const s of [-1, 1]) {
    assert.equal(groundAt(x + FORK.post, z + s * FORK.side), groundAt(x, z));
    for (const edge of [-0.19, 0.19]) assert.ok(clearOfTeam(x + FORK.back + edge, z + s * 0.585));
  }
  assert.ok(FORK.back - FORK.post > 0.18);
  assert.ok(FORK.side < 0.42 - 0.06);
});

test('blade rest lies on the clear edge between the breastplate and bench lip', () => {
  const [bx, bz] = KEEP_PLACES.armourBench;
  const { at: [x, z], facing } = KEEP_FOLK.find(f => f.id === 'quartermaster')!.round[0];
  assert.equal(facing, 0);
  const front = z + PAD.z * 0.99 - bz;
  assert.ok(front - 0.055 > -0.4 && front + 0.055 < -0.18);
  assert.ok(x + PAD.x + 0.12 < bx + 0.45);
  assert.ok(x + PAD.x - 0.82 > bx - 0.8);
});
