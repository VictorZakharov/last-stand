// Check against the actual built ranger, including restoring the same texture objects.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gameHost } from '../headless/host.mjs';

test('the accessory comparison restores the ranger’s original hide', async () => {
  const host = await gameHost({ width: 800, height: 600 });
  try {
    const { buildRanger } = await host.load('/src/entities/models/ranger.ts');
    const { rangerLeather } = await host.load('/tools/lab/page/rangerLeather.ts');
    const model = buildRanger();
    const put = rangerLeather(model.root);
    const maps = new Map();
    model.root.traverseVisible(node => {
      if (!node.isMesh) return;
      for (const m of [node.material].flat()) maps.set(m, [m.map, m.normalMap, m.roughnessMap]);
    });
    put(false);
    const changed = [...maps.keys()].filter(m => maps.get(m)[0] !== m.map);
    assert.ok(changed.length);
    for (const m of changed) {
      assert.equal(m.color.getHex(), 0x643e2d);
      assert.deepEqual([m.map, m.normalMap, m.roughnessMap], [null, null, null]);
    }
    put(true);
    for (const [m, [colour, normal, rough]] of maps) {
      assert.equal(m.map, colour);
      assert.equal(m.normalMap, normal);
      assert.equal(m.roughnessMap, rough);
    }
  } finally {
    await host.close();
  }
});
