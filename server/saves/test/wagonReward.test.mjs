import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DECOR } from '../../../src/data/decor.ts';
import { CATALOGUE } from '../../../src/furniture/data/joinery.ts';
import { furnitureLot } from '../../../src/furniture/data/furnitureLot.ts';
import { stockOf } from '../../../src/loot/curioLot.ts';
import { order } from '../odo.mjs';

const start = 100000000;
const ring = { id: 'ring', rarity: 'rare', ilvl: 1 };
const offered = { id: 'banked', rarity: 'legendary', ilvl: 1 };

function part(classId, done) {
  const hero = { classId, inventory: [offered], merchant: { stock: [ring] },
    questWagon: done === undefined ? undefined : { done } };
  const text = Buffer.from(JSON.stringify({ ['last-stand.profile.' + classId + '.v1']: JSON.stringify(hero) }));
  return { version: 1, text };
}

function attempt(done, other, request) {
  const save = {
    parts: { 'hero.mage': part('mage', done), 'hero.ranger': part('ranger', other) },
    odo: { mage: { balance: start, rewards: { banked: offered } } },
  };
  return order(save, { hero: 'mage', action: 'gear', target: 'ring', version: 1, ids: [], ...request }, 'test', 0, 65536);
}

test('The Last Wagon grants only the saved slot’s fixed rate, never an order-specified price', () => {
  const forged = { price: 0, discount: 100, questWagon: { done: true }, expected: start - 47813 };
  assert.equal(attempt(undefined, undefined, forged).status, 409);
  assert.equal(attempt(false, 'true', forged).status, 409);
  assert.equal(attempt(false, false, { expected: start - 56250 }).status, 200);
  assert.equal(attempt(true, true, { ...forged, expected: start }).status, 409);
  for (const [here, other] of [[true, false], [false, true], [true, true]]) {
    const gear = attempt(here, other, { expected: start - 47813 });
    assert.equal(gear.status, 200);
    assert.equal(gear.body.book.balance, start - 47813);
    assert.equal(JSON.parse(gear.body.profile).inventory[0].id, 'ring');
  }
});

test('All three tabs discount purchases, while verified deposits and change use full gear value', () => {
  for (const [action, target, catalogue] of [['curio', stockOf(0)[0], DECOR], ['furniture', furnitureLot(0)[0], CATALOGUE]]) {
    const expected = start - Math.round(catalogue[target].price * 8500);
    assert.equal(attempt(false, false, { action, target, expected }).status, 409);
    assert.equal(attempt(false, true, { action, target, expected }).body.book.balance, expected);
  }
  const ids = [offered.id], expected = start + 1250000;
  const sale = attempt(true, false, { action: 'deposit', ids, expected });
  assert.equal(sale.body.book.balance, expected);
  const swap = attempt(true, false, { ids, expected: expected - 47813 });
  assert.equal(swap.body.book.balance, expected - 47813);
  assert.deepEqual(swap.body.book.rewards, {});
});
