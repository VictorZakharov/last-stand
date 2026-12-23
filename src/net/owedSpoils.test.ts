// What a hero is still owed as the fight is handed on (game/owedSpoils.ts), and the marks the simulator's word of an
// item carries (net/sync.ts): `npm run net:test`.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LOOT } from '../data/waves.ts';
import type { Enemy } from '../entities/enemy';
import {
  bossDropsOwed, LOOT_MARKS, lootKindOf, owedCame, owedForgot, rewardOwed, takeOwed, type LootKind,
} from '../game/owedSpoils.ts';

const WAVE = 5;
const REWARD = LOOT.waveRewards(WAVE);
const BOSS = { boss: true } as unknown as Enemy;

test('every kind of item comes over the link as the kind it left as', () => {
  const sent = (kind: LootKind) => (kind === 'find' ? undefined : LOOT_MARKS[kind]);
  for (const kind of ['find', 'reward', 'boss', 'bonus'] as const) assert.equal(lootKindOf(sent(kind)), kind);
  // (a mark of a later version's: an item found, never a reward)
  assert.equal(lootKindOf(99), 'find');
});

test('what came of a reward is owed no more, and a bonus or a find beside it pays for none of it', () => {
  owedForgot();
  rewardOwed(WAVE);
  owedCame('reward');
  owedCame('bonus');
  owedCame('find');
  assert.deepEqual(takeOwed().reward, { wave: WAVE, left: REWARD - 1 });
});

test('a boss\'s drops are counted apart from the reward, and all is owed once', () => {
  owedForgot();
  bossDropsOwed(BOSS, WAVE);
  rewardOwed(WAVE);
  owedCame('boss');
  const owed = takeOwed();
  assert.equal(owed.boss.left, LOOT.bossDrops - 1);
  assert.equal(owed.reward.left, REWARD);
  assert.equal(takeOwed().boss.left, 0);
});

test('an item more than was owed leaves nothing owed, never less', () => {
  owedForgot();
  owedCame('reward');
  assert.equal(takeOwed().reward.left, 0);
});
