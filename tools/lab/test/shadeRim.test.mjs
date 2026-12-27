import assert from 'node:assert/strict';
import test from 'node:test';
import { shadeRim } from '../../../src/entities/models/shadeRim.ts';

const patch = {
  positions: new Float32Array([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0]),
  normals: new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]),
  index: new Uint32Array([0, 1, 2, 2, 3, 0]),
};

test('a hem across two faces splits their common edge once, preserving winding and area', () => {
  for (const cut of [0, 0.25, 0.999]) {
    const { positions: p, normals, index } = shadeRim(patch, (x, y, z) => z, 0.1, x => cut - x);
    assert.equal(p.length, 7 * 3);
    assert.equal(index.length, 6 * 3);
    let area = 0;
    for (let i = 0; i < index.length; i += 3) {
      const [a, b, c] = Array.from(index.slice(i, i + 3), v => 3 * v);
      const cross = (p[b] - p[a]) * (p[c + 1] - p[a + 1]) - (p[b + 1] - p[a + 1]) * (p[c] - p[a]);
      assert.ok(cross > 0);
      area += cross / 2;
    }
    assert.ok(Math.abs(area - 1) < 1e-6);
    for (let i = 12; i < p.length; i += 3) assert.equal(normals[i + 2], 1);
  }
});

test('a face away from a hem needs no new samples', () => {
  assert.deepEqual(shadeRim(patch, () => assert.fail(), 0.1, () => -1), patch);
});
