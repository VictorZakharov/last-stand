// The same ankle clamp as the game. A good target alone missed the toe
// swinging into the stone as the heel came up.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'vite';
import { HALL_RUN, HALL_STEPS, STEP_RISE, TERRACE } from '../../../src/data/hallTerrace.ts';
import { hallStride } from '../../../src/entities/hallSteps.ts';

test('Ranger heel and toe through each weight transfer', async () => {
  const server = await createServer({
    configFile: false, server: { middlewareMode: true, watch: null, hmr: false },
    optimizeDeps: { noDiscovery: true }, logLevel: 'error',
  });
  try {
    const { buildHumanoid, groundFeet, resetPose } = await server.ssrLoadModule('/src/entities/models/rig.ts');
    const { setRelief } = await server.ssrLoadModule('/src/world/ground.ts');
    const { measureBody } = await server.ssrLoadModule('/src/entities/models/anatomy.ts');
    const { HallContact } = await server.ssrLoadModule('/tools/lab/page/hallContact.ts');
    const actual = new HallContact(), floating = new HallContact();
    const { LitMaterial, Vec3 } = await server.ssrLoadModule('/src/engine/api/index.ts');
    setRelief({ half: 1, n: 3, cell: 1, heights: new Float32Array(9), dais: false });
    const j = buildHumanoid({ skin: new LitMaterial({ color: 0x875632 }) });
    const shape = { toe: 0.24, heel: 0.08, sole: 0.07 };
    j.root.userData.legs = { measureFeet: () => [shape, shape] };
    j.root.rotation.y = Math.PI;
    const p = new Vec3(), samples = 60;
    let hover = 0, sink = 0, where = '', frames = 0;
    for (let k = -2 * samples; k <= HALL_STEPS * samples; k++) {
      const along = k / samples;
      resetPose(j);
      j.root.position.set(TERRACE.x, Math.max(0, along * STEP_RISE), TERRACE.stairFoot - along * HALL_RUN);
      hallStride(j, j.root.position, { x: 0, z: -1.28 }, Math.PI, HALL_RUN / (1.28 * samples), true);
      if (along < 0) continue;
      assert.equal(j.root.userData.hallStride.weight, 1);
      groundFeet(j, 0.07);
      actual.read(j, j.root.position.z);
      floating.read(j, j.root.position.z, true);
      const angles = measureBody(j);
      for (const side of ['L', 'R']) {
        assert.ok(angles['hip' + side + '.flexion'] >= -35, 'trailing hip at ' + along);
        assert.ok(angles['knee' + side + '.flexion'] < 150, 'folded knee at ' + along);
        const hip = j['thigh' + side].getWorldPosition(p).y;
        assert.ok(hip - j['knee' + side].getWorldPosition(p).y > 0.12, 'raised knee at ' + along);
      }
      let close = Infinity;
      for (const ankle of [j.ankleL, j.ankleR]) {
        for (const z of [-shape.heel, 0, 0.14, shape.toe]) {
          ankle.localToWorld(p.set(0, -shape.sole, z));
          const index = Math.ceil((TERRACE.stairFoot - p.z) / HALL_RUN - 1e-6);
          const gap = p.y - Math.max(0, Math.min(index, HALL_STEPS)) * STEP_RISE;
          if (gap < sink) {
            where = ' at ' + along.toFixed(3) + ' offset ' + z + ' tread ' + index;
            sink = gap;
          }
          close = Math.min(close, Math.abs(gap));
        }
      }
      hover = Math.max(hover, close);
      frames++;
    }
    assert.equal(frames, HALL_STEPS * samples + 1);
    assert.deepEqual(actual.check(false), [], actual.summary());
    assert.deepEqual(floating.check(true), [], floating.summary());
    assert.ok(floating.check(false).includes('Lost support'));
    assert.ok(sink > -0.005, 'sink ' + sink + where);
    assert.ok(hover < 0.01, 'hover ' + hover);
  } finally {
    await server.close();
  }
});
