// The stakes on a game at the tavern's table (stakes.ts): the winner keeps both, a draw moves nothing, and a stake is
// given only while it's all still there.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  NO_STAKE, STAKE_MOST, applySettlement, cleanCurios, emptyStake, holdsCopies, settle, stakeProblem, withoutCopies,
  type Stake, type StakeStores,
} from './stakes.ts';
import type { Item } from '../types';

const item = (id: string): Item => ({ id, name: id, base: 'Sword', slot: 'weapon', rarity: 'rare', ilvl: 5, stats: {} }) as Item;
const ids = (items: Item[]): string[] => items.map((it) => it.id);
let counter = 0;
const fresh = (): string => `new${++counter}`;

const white: Stake = { items: [item('w1'), item('w2')], curios: ['globe'] };
const black: Stake = { items: [item('b1')], curios: ['spyglass', 'spyglass'] };

test('the winner keeps both stakes: the loser gives his, the winner gets the other\'s', () => {
  assert.deepEqual(settle('w', 'w', white, black), { lose: NO_STAKE, win: black });
  assert.deepEqual(settle('w', 'b', black, white), { lose: black, win: NO_STAKE });
});

test('a draw moves nothing', () => {
  const s = settle(null, 'w', white, black);
  assert.ok(emptyStake(s.lose) && emptyStake(s.win));
});

test('the loser\'s staked items and curios leave his stores, a copy a curio', () => {
  const p: StakeStores = { inventory: [item('b1'), item('b2')], decor: ['spyglass', 'globe', 'spyglass', 'spyglass'] };
  const { lose, win } = settle('w', 'b', black, white);
  applySettlement(p, lose, win, fresh);
  assert.deepEqual(ids(p.inventory), ['b2']);
  assert.deepEqual(p.decor, ['spyglass', 'globe'], 'one spyglass of three left');
});

test('the winner gets the items with ids of his own, first in the inventory, and the curios', () => {
  const p: StakeStores = { inventory: [item('w1'), item('w2'), item('w3')] };
  const { lose, win } = settle('w', 'w', white, black);
  const added = applySettlement(p, lose, win, fresh);
  assert.equal(added.length, 1);
  assert.notEqual(added[0].id, 'b1');
  assert.deepEqual(ids(p.inventory), [added[0].id, 'w1', 'w2', 'w3'], 'his own stake stays his');
  assert.deepEqual(p.decor, ['spyglass', 'spyglass']);
});

test('a draw leaves the stores as they were', () => {
  const p: StakeStores = { inventory: [item('w1')], decor: ['globe'] };
  const { lose, win } = settle(null, 'w', white, black);
  applySettlement(p, lose, win, fresh);
  assert.deepEqual(ids(p.inventory), ['w1']);
  assert.deepEqual(p.decor, ['globe']);
});

test('copies are counted: two staked need two owned', () => {
  assert.ok(holdsCopies(['a', 'b', 'a'], ['a', 'a']));
  assert.ok(!holdsCopies(['a', 'b'], ['a', 'a']));
  assert.deepEqual(withoutCopies(['a', 'b', 'a'], ['a']), ['a', 'b']);
  assert.equal(withoutCopies(['b'], ['a']), null);
});

test('a stake is given only while all of it is still there, and within the most a stake holds', () => {
  const p: StakeStores = { inventory: [item('x'), item('y')], decor: ['globe'] };
  assert.equal(stakeProblem(p, { items: ['x'], curios: ['globe'] }), null);
  assert.match(stakeProblem(p, { items: ['z'], curios: [] }) ?? '', /no longer in your inventory/);
  assert.match(stakeProblem(p, { items: [], curios: ['globe', 'globe'] }) ?? '', /no longer yours/);
  assert.match(stakeProblem(p, { items: ['x', 'x'], curios: [] }) ?? '', /twice/);
  const many = Array.from({ length: STAKE_MOST.items + 1 }, (_, i) => `i${i}`);
  assert.match(stakeProblem({ inventory: many.map(item) }, { items: many, curios: [] }) ?? '', /Too much/);
});

test('curios from the link are kept only when every one is known and they\'re few enough', () => {
  const known = (id: string) => id === 'globe' || id === 'spyglass';
  assert.deepEqual(cleanCurios(['globe', 'globe'], known), ['globe', 'globe']);
  assert.equal(cleanCurios(['crown'], known), null);
  assert.equal(cleanCurios('globe', known), null);
  assert.equal(cleanCurios([1], known), null);
  assert.equal(cleanCurios(Array(STAKE_MOST.curios + 1).fill('globe'), known), null);
});
