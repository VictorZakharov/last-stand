// Every tread counts. Compare both grids with the original four-corners-and-centre sampler.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { groundAt } from '../../../src/data/castlePlan.ts';
import { upperAt } from '../../../src/data/castleRoof.ts';
import { wardRelief } from '../../../src/world/castle/wardFloors.ts';

test('Highwarden keeps both floors of the original walk grid', (t) => {
  const start = performance.now();
  const steps = wardRelief();
  let step = steps.next();
  while (!step.done) step = steps.next();
  t.diagnostic(`Two floors in ${Math.round(performance.now() - start)} ms`);
  const { half, cell, n, heights, upper } = step.value;
  assert.ok(upper);
  const check = (grid: Float32Array, height: (x: number, z: number) => number): void => {
    const at = (i: number, j: number): number => height(i * cell - half, j * cell - half);
    for (let j = 0; j < n; j += 4) for (let i = 0; i < n; i += 4) {
      const first = at(i, j);
      const flat = first === at(i + 4, j) && first === at(i, j + 4)
        && first === at(i + 4, j + 4) && first === at(i + 2, j + 2);
      for (let y = j; y < Math.min(j + 4, n); y++) for (let x = i; x < Math.min(i + 4, n); x++) {
        const expected = Math.fround(flat ? first : at(x, y));
        if (grid[y * n + x] !== expected) assert.fail(`Wrong height at ${x},${y} on ${grid === heights
          ? 'ground' : 'walk'}`);
      }
    }
  };
  check(heights, groundAt);
  check(upper.heights, (x, z) => upperAt(x, z) ?? groundAt(x, z));
});
