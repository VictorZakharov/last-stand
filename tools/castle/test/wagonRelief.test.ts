import assert from 'node:assert/strict';
import test from 'node:test';
import { EAST_SILL, roadCut, roadHalf, roadLimits, roadX } from '../../../src/data/wagon.ts';
import { bridgeRow, roadHeight, roadRow, roadRows } from '../../../src/world/wagonRelief.ts';

test('the road fills the meadow cut exactly and meets the bridge and diagonal sill without a step', () => {
  const { left, right, far, near } = roadLimits;
  assert.deepEqual(roadRow(roadRows[0]), bridgeRow);
  assert.equal(roadRows[0], far);
  assert.equal(roadRows.at(-1), near);
  const corner = roadX(EAST_SILL) + 0.75 * (near - EAST_SILL);
  const cut = (right - left) * (near - far) - (corner - left) * (near - roadCut(left)) / 2;
  let area = 0, width = 0;
  for (const [j, z] of roadRows.entries()) {
    const row = roadRow(z);
    assert.equal(row.length, bridgeRow.length);
    assert.equal(row.at(-1), right);
    assert.ok(row[0] >= left && row[0] <= corner);
    assert.ok(Math.abs(roadHeight(row[0], z)) < 1e-8);
    for (const [i, x] of row.entries()) {
      if (i) assert.ok(x >= row[i - 1], 'reversed terrain at ' + [x, z]);
      assert.ok(z <= roadCut(x) + 1e-8, 'overlapping meadow at ' + [x, z]);
      const height = roadHeight(x, z);
      assert.ok(Number.isFinite(height));
      if (x === right || z === near || Math.abs(x - roadX(z)) <= Math.min(6.5, roadHalf(z))) {
        assert.equal(Math.abs(height), 0, 'exposed step at ' + [x, z]);
      }
    }
    if (j) area += (width + right - row[0]) * (z - roadRows[j - 1]) / 2;
    width = right - row[0];
  }
  assert.ok(Math.abs(cut - area) < 1e-7, 'uncovered meadow ' + (cut - area));
});
