import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createServer } from 'vite';
import type { collectDecor } from '../../../src/world/castle/decorWorker.ts';

test('keep worker transfers the hall, hearths and upper rooms with their collision data', async () => {
  // Resolve the same extensionless imports and import.meta.env as the game.
  const vite = await createServer({
    configFile: false, server: { middlewareMode: true, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true }, appType: 'custom',
  });
  try {
    const path = '/src/world/castle/decorWorker.ts';
    const worker = await vite.ssrLoadModule(path) as { collectDecor: typeof collectDecor };
    const found = new Set<string>();
    const solid = new Set<string>();
    worker.collectDecor(({ value, transfer }) => {
      const batch = structuredClone(value, { transfer });
      for (const { name, data } of batch.nodes) {
        if (!data.orderInKeep) continue;
        assert.ok(!found.has(data.orderInKeep), data.orderInKeep);
        found.add(data.orderInKeep);
        if (data.keepCircles?.length) solid.add(name);
      }
    });
    for (const name of ['great hearth', 'kitchen hearth', "the castellan's desk", "the castellan's hearth"]) {
      assert.ok(solid.has(name), name);
    }
    assert.ok(found.size > 275, found.size + ' placements');
  } finally {
    await vite.close();
  }
});
