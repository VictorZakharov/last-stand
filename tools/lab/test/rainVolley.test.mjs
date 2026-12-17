import assert from 'node:assert/strict';
import test from 'node:test';
import { rainArrowBase } from '../../../src/combat/skills/rainVolley.ts';
import { afterBossArmour, bossArmour } from '../../../src/data/bossArmour.ts';

test('Hailfletch counts repeat hits separately for each boss and each shower', () => {
  const first = new Set(), next = new Set();
  const a = { boss: true }, b = { boss: true }, husk = { boss: false };
  assert.equal(rainArrowBase(170, a, first), 170);
  assert.equal(rainArrowBase(170, a, first), 17);
  assert.equal(rainArrowBase(170, b, first), 170);
  assert.equal(rainArrowBase(170, a, next), 170);
  assert.equal(rainArrowBase(170, a, first), 17);
  assert.equal(rainArrowBase(170, b, first), 17);
  for (let i = 0; i < 24; i++) assert.equal(rainArrowBase(170, husk, first), 170);
});

test('repeat arrows lose base damage before the boss shield checks a critical hit', () => {
  const boss = { boss: true }, hit = new Set();
  const crit = () => afterBossArmour(rainArrowBase(170, boss, hit) * 2, bossArmour(5));
  assert.equal(crit(), 340);
  assert.ok(Math.abs(crit() - 10.2) < 1e-6);
});
