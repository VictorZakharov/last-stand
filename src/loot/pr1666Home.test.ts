import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DECOR_IDS, type DecorId } from '../data/decor.ts';
import { designs } from '../furniture/data/joinery.ts';
import { onPr1666, previewCurios, previewFurniture } from './pr1666Home.ts';

test('the Homestead loan needs both a preview build and the exact PR host', () => {
  const env = globalThis as { __DEV_TOOLS__?: boolean; location?: { hostname: string } };
  assert.equal(onPr1666(), false);
  try {
    env.location = { hostname: 'pr-1666.ls.wellscoped.dev' };
    env.__DEV_TOOLS__ = false;
    assert.equal(onPr1666(), false);
    env.__DEV_TOOLS__ = true;
    assert.equal(onPr1666(), true);
    for (const hostname of ['pr-1667.ls.wellscoped.dev', 'ls.wellscoped.dev', 'localhost']) {
      env.location = { hostname };
      assert.equal(onPr1666(), false);
    }
  } finally {
    delete env.location;
    delete env.__DEV_TOOLS__;
  }
});

test('every design is available for placement and each missing curio is lent once', () => {
  const orders = previewFurniture();
  assert.ok(designs.every(id => orders[id] === 0));
  const owned: DecorId[] = ['owl', 'owl', 'medallion'];
  const all = previewCurios(owned);
  assert.deepEqual(owned, ['owl', 'owl', 'medallion']);
  assert.deepEqual(new Set(all), new Set(DECOR_IDS));
  assert.equal(all.length, DECOR_IDS.length + 1);
  assert.equal(all.filter(id => id === 'owl').length, 2);
  assert.deepEqual(previewCurios(all), all);
});
