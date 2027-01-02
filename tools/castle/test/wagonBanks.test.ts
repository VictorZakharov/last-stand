import assert from 'node:assert/strict';
import test from 'node:test';
import { roadClearance, roadHalf, roadX } from '../../../src/data/wagon.ts';
import { roadTrees } from '../../../src/data/wagonWoods.ts';
import { bankPatch, footGrid, roadHeight } from '../../../src/world/wagonRelief.ts';

test('fallen leaves follow the slope around turns and tree bases reach the downhill side', () => {
  const slope = (d: number, z: number) => 0.4 * (roadX(z) + d) - 0.3 * z;
  const surface = (d: number, z: number) => roadHeight(roadX(z) + d, z);
  for (const { x, z, r } of roadTrees) {
    const leaf = bankPatch(slope, x, z, 0.08);
    assert.ok(Math.abs(leaf.dx - 0.4) < 1e-8 && Math.abs(leaf.dz + 0.3) < 1e-8);
    const base = bankPatch(surface, x, z, r).foot - 0.045;
    for (let i = 0; i < 16; i++) {
      const a = i * Math.PI / 8;
      assert.ok(base < roadHeight(x + r * Math.sin(a), z + r * Math.cos(a)), 'floating tree at ' + x + ',' + z);
    }
  }
});

test('the woods rise and dip on both sides without a ledge in the walkable ground', ctx => {
  const relief = footGrid((d, z) => roadHeight(d + roadX(z), z));
  const { n, half, cell, heights } = relief;
  let steepest = 0, high = 0, low = 0, nearestHigh = 0, samples = 0, beyond = 0;
  const varied = [0, 0];
  let sharpest = '';
  for (let z = 1; z <= 133; z += cell) {
    const center = roadX(z);
    for (let x = -33; x <= 33; x += cell) {
      const i = (z + half) / cell * n + (x + half) / cell;
      const h = heights[i], off = Math.abs(x - center);
      if (Math.abs(x) > 28 && off < roadHalf(z) + 0.8) {
        assert.ok(Math.abs(h - roadHeight(x, z)) < 1e-5, 'eastern shelf missing from foot placement grid');
        beyond++;
      }
      if (roadClearance(x, z) < 0.2) continue;
      if (off < 6.5) assert.equal(Math.abs(h), 0, 'road rose off the carriageway');
      if (off > 8 && off < 11) {
        nearestHigh = Math.max(nearestHigh, h);
        samples++;
        if (Math.abs(h) > 0.2) varied[Number(x > center)]++;
      }
      const grade = Math.hypot(heights[i + 1] - heights[i - 1], heights[i + n] - heights[i - n]) / (2 * cell);
      if (grade > steepest) {
        steepest = grade;
        sharpest = x + ',' + z;
      }
      high = Math.max(high, h);
      low = Math.min(low, h);
    }
  }
  ctx.diagnostic('Valley ' + low.toFixed(2) + ' m to ' + high.toFixed(2) + ' m, grade ' + steepest.toFixed(2));
  ctx.diagnostic('Near banks ' + nearestHigh.toFixed(2) + ' m, varied ' + varied + ' of ' + samples);
  assert.ok(high > 1.8 && low < -0.45 && nearestHigh > 1);
  assert.ok(steepest < 0.6, 'grade at ' + sharpest);
  ctx.diagnostic('Covered ' + beyond + ' foot placement samples beyond x=±28 m');
  assert.ok(beyond > 0, 'did not exercise the edge of the grid');
  assert.ok(varied.every(count => count > samples * 0.11));
});
