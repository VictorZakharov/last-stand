import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'vite';
import { VILLAGE_ARCH } from '../../../src/data/villageGrown.ts';
import { EAST_SILL, PARKED, roadX } from '../../../src/data/wagon.ts';

test('Odo walks from the farewell or a skipped introduction back to his own shop', async ctx => {
  const vite = await createServer({
    configFile: false, server: { middlewareMode: true, ws: false, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true }, appType: 'custom',
  });
  try {
    const load = (name: string) => vite.ssrLoadModule('/src/' + name + '.ts');
    const { OdoWalkHome, odoGreeting } = await load('world/odoWalkHome') as
      typeof import('../../../src/world/odoWalkHome');
    const { houseDoor, HOUSES } = await load('data/houses') as typeof import('../../../src/data/houses');
    const { COTTAGES } = await load('data/village') as typeof import('../../../src/data/village');
    const plan = await load('world/villagePlan') as typeof import('../../../src/world/villagePlan');
    const path = plan.footpathOf(COTTAGES[HOUSES.merchant.cottage!])!;
    const town = { x: VILLAGE_ARCH.x - roadX(EAST_SILL), z: VILLAGE_ARCH.z - EAST_SILL };
    const door = houseDoor('merchant');
    for (const fps of [24, 30, 60]) {
      let last = odoGreeting(-1), fastest = 0, sideways = 0;
      for (let frame = 0; frame <= fps * 3; frame++) {
        const now = odoGreeting(frame / fps);
        const dx = now.x - last.x, dz = now.z - last.z;
        fastest = Math.max(fastest, Math.hypot(dx, dz) * fps);
        sideways = Math.max(sideways, Math.abs(Math.cos(now.yaw) * dx - Math.sin(now.yaw) * dz) * fps);
        assert.ok(Math.abs(now.yaw - last.yaw) * fps <= 2.2, 'turn faster than the shop gait');
        last = now;
      }
      assert.ok(fastest > 1 && fastest <= 1.1, 'outside the full walking pace at ' + fastest);
      assert.ok(sideways < 0.15, 'slides across the first boot at ' + sideways + ' m/s');
      for (const arrival of [0, 0.87, 2.1]) {
        const mark = odoGreeting(arrival);
        const sx = roadX(PARKED) + mark.x, sz = PARKED + mark.z;
        const home = new OdoWalkHome(sx, sz, mark.yaw, town);
        let frames = 0, lastX = sx, lastZ = sz, yaw = home.yaw, speed = 0, unpaved = 0;
        while (!home.step(1 / fps)) {
          const x = home.x + town.x, z = home.z + town.z;
          const stride = Math.hypot(home.x - lastX, home.z - lastZ);
          assert.ok(++frames < 70 * fps, 'Odo stopped on the way back');
          assert.ok(stride * fps < 1.15, 'Odo snapped forward at ' + x + ',' + z + ' at ' + stride * fps + ' m/s');
          assert.ok(Math.abs(home.yaw - yaw) * fps <= 2.201, 'Odo snapped round');
          assert.ok(Math.abs(home.glance) < 0.88, 'Odo looks over ' + (Math.abs(home.glance) * 180 / Math.PI).toFixed(1)
            + ' degrees to follow a bend at ' + x + ',' + z);
          assert.ok(!plan.solidAt(x, z) && Math.hypot(x, z) > 3.4, 'walked into a building or the fountain');
          if (!plan.pavedAt(x, z) && plan.toPolyline(x, z, path) > 0.7) unpaved += stride;
          if (frames === 3 * fps) assert.ok(Math.hypot(sx - home.x, sz - home.z) > 1.8);
          if (frames === 18 * fps) assert.ok(Math.hypot(sx - home.x, sz - home.z) > 15);
          speed = stride * fps;
          lastX = home.x;
          lastZ = home.z;
          yaw = home.yaw;
        }
        assert.ok(speed < 0.2, 'abrupt stop at the door');
        assert.ok(Math.hypot(home.x + town.x - door.x, home.z + town.z - door.z) < 0.5);
        assert.ok(unpaved < 2.5, 'left the lane for ' + unpaved + ' m');
        if (fps === 30) ctx.diagnostic('Reached his door after ' + (frames / fps).toFixed(2) + 's');
      }
    }
  } finally {
    await vite.close();
  }
});
