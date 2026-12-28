import assert from 'node:assert/strict';
import { test } from 'node:test';
import { caravanRound } from '../../../src/world/castle/bayQueue.ts';
import { FIRST, ROUND, RUNS } from '../../../src/world/castle/dayBook.ts';
import { merchantFor, MERCHANTS } from '../../../src/world/castle/freightOrigins.ts';
import { DELIVERY } from '../../../src/world/castle/freightRoute.ts';

test('the approaching cart keeps its merchant, town and contract past the bell', () => {
  const towns = ['North farm', 'West mill', 'Green hill', 'Ironbridge'];
  for (let i = 0; i < RUNS; i++) {
    const hour = FIRST + i * ROUND / 3600;
    const coming = caravanRound(hour + (DELIVERY.begins + 1) / 3600);
    const unloaded = caravanRound(hour + (DELIVERY.gone - 1) / 3600);
    const merchant = merchantFor(coming.index);
    assert.equal(merchant, merchantFor(unloaded.index));
    assert.equal(merchant.town, towns[i % 4]);
    assert.equal(merchant.armoury, i % 4 === 3);
  }
  assert.equal(merchantFor(-1), merchantFor(RUNS - 1));
});

test('neighbouring towns send different merchants, coats and animals', () => {
  for (const key of ['name', 'town', 'role', 'tunic', 'hood', 'hide'] as const) {
    assert.equal(new Set(MERCHANTS.map(m => m[key])).size, 4, key);
  }
});
