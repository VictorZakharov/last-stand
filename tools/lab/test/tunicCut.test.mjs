// The three classes fit the same pattern differently. A synchronous hero can arrive while a plinth is building it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gameHost } from '../headless/host.mjs';

test('a shared tunic cut keeps the wrapped triangles and each fitting owns its vertices', async () => {
  const host = await gameHost({ width: 640, height: 360 });
  try {
    const { tunicCut, tunicCutSteps, armholeEdge } = await host.load('/src/entities/models/tunic.ts');
    for (const [around, rows] of [[96, 22], [48, 12]]) {
      const building = tunicCutSteps(around, rows);
      assert.equal(building.next().done, false);
      const now = tunicCut(around, rows);
      const next = building.next();
      assert.ok(next.done);
      for (const [half, g] of next.value.entries()) {
        const stride = rows + 1;
        const seam = armholeEdge(half ? -1 : 1, around);
        const { position, normal, uv } = g.attributes;
        assert.equal(position.count, around * stride);
        assert.equal(g.index.count, around * rows * 6);
        for (const attr of [position, normal, uv, g.index]) assert.ok(attr.array.every(Number.isFinite));
        for (let i = 0; i < around; i++) {
          const at = i * stride, adjacent = (i + 1) % around * stride;
          assert.deepEqual(Array.from(position.array.subarray(at * 3, at * 3 + 3)), seam[i].toArray().map(Math.fround));
          for (let k = 0; k < rows; k++) {
            const a = at + k, b = adjacent + k, start = (i * rows + k) * 6;
            const quad = Array.from(g.index.array.subarray(start, start + 6));
            assert.deepEqual(quad, quad[1] === b ? [a, b, a + 1, b, b + 1, a + 1] : [a, a + 1, b, b, a + 1, b + 1]);
          }
        }
        now[half].attributes.position.setX(0, 99);
        now[half].index.setX(0, 99);
        assert.notEqual(position.getX(0), 99);
        assert.equal(g.index.getX(0), 0);
        const again = tunicCut(around, rows)[half];
        assert.deepEqual(again.attributes.position.array, position.array);
        assert.deepEqual(again.index.array, g.index.array);
      }
    }
  } finally {
    await host.close();
  }
});
