import assert from 'node:assert/strict';
import test from 'node:test';
import { measureCourt, omitPresentation } from './presentation.ts';

const original = await measureCourt();
const table = original.shapes();
const room = await measureCourt([omitPresentation(true, true)], {
  __COURT__: JSON.stringify(table), 'import.meta.env.PATCH_ROOM': 'true',
});

test('leaf cards are gone but the next roll and every canopy contact stay put', () => {
  const { cards, ...full } = original.canopy();
  const { cards: blank, ...stripped } = room.canopy();
  assert.ok(cards > 0 && full.draws > 0);
  assert.equal(blank, 0);
  assert.deepEqual(stripped, full);
});

test('the room agrees on wall rays, walking and seeded prop tops before and after destruction', () => {
  for (const biome of ['crypt', 'forest']) {
    const before = original.contacts(biome, 437);
    assert.ok(before.rays.length > 100 && before.circles.length > 30);
    assert.ok(before.standing.some(([y]) => y > 1));
    assert.notDeepEqual(before.standing, before.broken);
    assert.deepEqual(room.contacts(biome, 437), before, biome);
  }
});

test('arrow walls and prop tops keep every triangle of both courts', () => {
  assert.ok(Object.keys(table.banners).length > 1);
  assert.ok(table.stone.length > 0 && table.plates.every(plate => plate.length > 0));
  assert.ok(table.roof.length > 0);
  assert.ok(Object.keys(table.hulls).length >= 7 && Object.values(table.hulls).every(row => row.length >= 12));
  // The far end rounds twice for a non-integral depth. Compare every
  // component in traversal order, including the banner indices and rolls.
  const dimensions = [4.153, 2.311, 7.637];
  assert.deepEqual(room.shapes(...dimensions), original.shapes(...dimensions));
});
