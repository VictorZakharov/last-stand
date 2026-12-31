import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'vite';
import { VILLAGE_ARCH } from '../../../src/data/villageGrown.ts';
import { EAST_SILL, roadSlope, roadX } from '../../../src/data/wagon.ts';

test('each hoof keeps its plant or swing as the camera crosses the east gate', async () => {
  const vite = await createServer({
    configFile: false, server: { middlewareMode: true, ws: false, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true }, appType: 'custom',
  });
  try {
    const load = (name: string) => vite.ssrLoadModule('/src/' + name + '.ts');
    const { Node, Vec3, Geometry } = await load('engine/api/index');
    const { makeCanvasesWith } = await load('core/canvasMaker');
    makeCanvasesWith((width: number, height: number) => ({ width, height }));
    (await load('core/textures')).mapsAsRecipes();
    const { Donkey } = await load('entities/models/donkey');
    // Pose the real skeleton without building the hide or running its worker.
    const skin = new Geometry().setIndex([]);
    const parts = { hide: skin, hair: skin, horn: skin, leather: skin, steel: skin,
      lead: new Vec3(), hook: new Vec3() };
    const reference = new Donkey(parts), team = new Donkey(parts);
    const road = new Node(), train = new Node();
    road.add(train);
    train.add(team.root);
    const dx = VILLAGE_ARCH.x - roadX(EAST_SILL), dz = VILLAGE_ARCH.z - EAST_SILL;
    let swinging = 0, planted = 0;
    for (const hz of [15, 30, 60]) {
      const dt = 1 / hz;
      road.position.set(dx, 0, dz);
      road.updateMatrixWorld(true);
      for (let i = -hz; i <= hz; i++) {
        if (i === 0) {
          for (const leg of team.legs) {
            if (leg.step >= 0) swinging++;
            else planted++;
          }
          // arena.beside updates only the room's local matrix before the next pose.
          road.position.set(0, 0, 0);
          road.updateMatrix();
        }
        const z = EAST_SILL - i * dt * 0.735;
        for (const animal of [reference, team]) {
          animal.root.position.set(roadX(z), 0, z);
          animal.root.rotation.y = Math.PI + Math.atan(roadSlope(z));
          if (i === -hz) animal.placed();
          animal.pose(dt, { speed: 1.225, bend: 0, graze: 0, led: 1, look: null });
        }
        for (const [index, leg] of team.legs.entries()) {
          const control = reference.legs[index];
          const here = leg.bones[3].getWorldPosition(new Vec3()).sub(road.position);
          const error = here.distanceTo(control.bones[3].getWorldPosition(new Vec3()));
          assert.ok(error < 0.001, `hoof ${index} displaced ${error}m at frame ${i}, ${hz}Hz`);
          assert.equal(leg.step, control.step);
        }
        road.updateMatrixWorld(true);
      }
    }
    assert.ok(swinging > 0 && planted > 0);
  } finally {
    await vite.close();
  }
});
