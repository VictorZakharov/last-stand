import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createServer } from 'vite';
import { ARCHES, archOf, signsOf, TURRETS } from '../../../src/data/castleStairs.ts';
import { DoubleSide, LitMaterial, Node, Raycaster, Vec3 } from '../../../src/engine/api/index.ts';
import type { CastleMats } from '../../../src/world/castle/mats.ts';
import type { turretArch } from '../../../src/world/castle/turretStair.ts';

test('the ten turret entrances stay open all the way to the candle bracket on the centre post', async () => {
  const vite = await createServer({
    configFile: false, server: { middlewareMode: true, ws: false, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true }, appType: 'custom',
  });
  try {
    const stairs = await vite.ssrLoadModule('/src/world/castle/turretStair.ts') as { turretArch: typeof turretArch };
    const { stoneVaults } = await vite.ssrLoadModule('/src/world/castle/stoneVaults.ts');
    const token = new LitMaterial({ side: DoubleSide });
    const mats = new Proxy({} as CastleMats, { get: () => token });
    const ray = new Raycaster();
    let checked = 0;
    for (const gate of Object.values(ARCHES).flat()) {
      if (gate.way === 'privy') continue;
      const node = new Node(), stump = new Node();
      stairs.turretArch(gate, 0, 4.3, { node, stump }, mats, []);
      node.updateMatrixWorld(true);
      const { sx, sz } = signsOf(gate.corner);
      const { x, z, turn } = archOf(gate.corner);
      const length = Math.hypot(x - sx * TURRETS.x, z - sz * TURRETS.z);
      const y = gate.way === 'up' ? 2.35 : 1.5;
      const along = new Vec3(-Math.sin(turn), 0, -Math.cos(turn));
      ray.set(new Vec3(x, y, z), along);
      const hits = ray.intersectObject(node);
      const offset = length - hits[0].distance - TURRETS.newel;
      // A bare newel returns zero, the old floating light 1.8 metres.
      assert.ok(offset > 0.02 && offset < 0.08, `${gate.corner} ${gate.way} mount ${offset}m from post`);
      checked++;
    }
    assert.equal(checked, 10);
    // The end of a vault in a square room would bear on a stone bracket
    // at this corner. Here the stair passage runs right through it.
    const ceiling = new Node();
    stoneVaults(ceiling, mats, token);
    ceiling.updateMatrixWorld(true);
    for (const gate of ARCHES.cellars) {
      const { x, z, turn } = archOf(gate.corner);
      for (const y of [1.8, 2.1, 2.35]) {
        ray.set(new Vec3(x, y, z), new Vec3(-Math.sin(turn), 0, -Math.cos(turn)));
        const hits = ray.intersectObject(ceiling);
        assert.equal(hits.length, 0, `${gate.corner} vault obstructs stair at ${y}m`);
      }
    }
  } finally {
    await vite.close();
  }
});
