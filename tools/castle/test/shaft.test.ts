import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createServer } from 'vite';
import { COURT } from '../../../src/data/castlePlan.ts';
import { DoubleSide, LitMaterial, Mesh, Node, Raycaster, Vec3 } from '../../../src/engine/api/index.ts';
import type { earthworks } from '../../../src/world/castle/earthworks.ts';
import { BAY, PIT } from '../../../src/world/castle/unload.ts';

test('the upper court ends under the iron sill with a clear shaft and guard slots', async () => {
  const vite = await createServer({
    configFile: false, server: { middlewareMode: true, ws: false, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true }, appType: 'custom',
  });
  try {
    const terrain = await vite.ssrLoadModule('/src/world/castle/earthworks.ts') as { earthworks: typeof earthworks };
    const make = terrain.earthworks();
    let step = make.next();
    while (!step.done) step = make.next();
    const yard = new Node(), earth = new LitMaterial({ side: DoubleSide });
    for (const { geometry } of step.value) yard.add(new Mesh(geometry, earth));
    const cast = new Raycaster(), down = new Vec3(0, -1, 0);
    function floor(x: number, z: number) {
      cast.set(new Vec3(BAY.x + x, COURT + 0.3, BAY.z + z), down);
      return cast.intersectObject(yard)[0]?.point.y;
    }
    for (const x of [-PIT.side + 0.01, 0, PIT.side - 0.01]) {
      for (const z of [-PIT.back + 0.01, 0, PIT.front - 0.01]) {
        assert.equal(floor(x, z), undefined, `ground over hoist at ${x}, ${z}`);
      }
    }
    // The cut leaves whole 40cm cells out. Check that the four edges still
    // meet the earth just beyond the one-metre stone apron.
    for (const [x, z] of [[-1.01, 0], [1.01, 0], [0, -1.01], [0, 1.01]]) {
      assert.ok(Math.abs(floor(x, z) - COURT) < 0.01, `gap beyond apron at ${x}, ${z}`);
    }
  } finally {
    await vite.close();
  }
});
