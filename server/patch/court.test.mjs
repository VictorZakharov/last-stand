import assert from 'node:assert/strict';
import test from 'node:test';
import { courtShapes, omitPresentation } from './presentation.ts';

test('arrow walls and prop tops keep every triangle of both courts', async () => {
  const original = await courtShapes();
  const table = original();
  const room = await courtShapes([omitPresentation()], { __COURT__: JSON.stringify(table) });
  assert.ok(Object.keys(table.banners).length > 1);
  assert.ok(table.stone.length > 0 && table.plates.every(plate => plate.length > 0));
  assert.ok(table.roof.length > 0);
  // The far end rounds twice for a non-integral depth. Compare every
  // component in traversal order, including the banner indices and rolls.
  const dimensions = [4.153, 2.311, 7.637];
  assert.deepEqual(room(...dimensions), original(...dimensions));
});
