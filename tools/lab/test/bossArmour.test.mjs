import assert from 'node:assert/strict';
import test from 'node:test';
import { afterBossArmour, bossArmour } from '../../../src/data/bossArmour.ts';

test('boss shield rises after wave five and stops below a starter critical Hailfletch arrow', () => {
  assert.deepEqual([1, 5, 10, 15, 20, 25, 60].map(bossArmour), [220, 220, 240, 260, 280, 300, 300]);
  for (const wave of [1, 10, 25, 60]) {
    const shield = bossArmour(wave);
    assert.ok(Math.abs(afterBossArmour(189.6, shield) - 56.88) < 1e-6);
    // At 95% of the threshold, half of the 70% reduction remains.
    const midpoint = 0.95 * shield;
    assert.ok(Math.abs(afterBossArmour(midpoint, shield) - midpoint * 0.65) < 1e-6);
    for (const amount of [0, shield, 301.7, 348.8]) assert.equal(afterBossArmour(amount, shield), amount);
    assert.ok(afterBossArmour(shield - 0.01, shield) < shield - 0.01);
    assert.ok(afterBossArmour(shield - 0.01, shield) > shield - 0.08);
  }
});

test('boss armour always rewards a heavier hit, including through the taper', () => {
  for (let hit = 1; hit <= 350; hit++) {
    const dealt = afterBossArmour(hit, 220);
    assert.ok(dealt > afterBossArmour(hit - 1, 220));
    assert.ok(dealt >= 0.30 * hit && dealt <= hit);
    assert.equal(afterBossArmour(hit, 0), hit);
  }
});
