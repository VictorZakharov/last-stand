// The same ankle clamp as the game. A good target alone missed the toe
// swinging into the stone as the heel came up.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'vite';
import { HALL_RUN, HALL_STEPS, STEP_RISE, TERRACE } from '../../../src/data/hallTerrace.ts';
import { hallStride } from '../../../src/entities/hallSteps.ts';

for (const [hero, scale, toe] of [['Ranger', 1.08, 0.24], ['Warrior', 1.1, 0.27]]) {
  for (const rate of [2.5, 4]) {
    test(hero + ' posture and boot roll at ' + rate + ' steps/s', () => checkTransfer(scale, toe, rate));
  }
}

async function checkTransfer(scale, toe, rate) {
  const server = await createServer({
    configFile: false, server: { middlewareMode: true, watch: null, hmr: false },
    optimizeDeps: { noDiscovery: true }, logLevel: 'error',
  });
  try {
    const { buildHumanoid, groundFeet, resetPose, walkCycle } = await server.ssrLoadModule('/src/entities/models/rig.ts');
    const { setRelief } = await server.ssrLoadModule('/src/world/ground.ts');
    const { measureBody } = await server.ssrLoadModule('/src/entities/models/anatomy.ts');
    const { HallContact } = await server.ssrLoadModule('/tools/lab/page/hallContact.ts');
    const actual = new HallContact(), floating = new HallContact();
    const { LitMaterial, Vec3 } = await server.ssrLoadModule('/src/engine/api/index.ts');
    setRelief({ half: 1, n: 3, cell: 1, heights: new Float32Array(9), dais: false });
    const j = buildHumanoid({ skin: new LitMaterial({ color: 0x875632 }) }, { shinL: 0.41 });
    const speed = HALL_RUN * rate;
    j.root.scale.setScalar(scale);
    const shape = { toe: toe / scale, heel: 0.08 / scale, sole: 0.07 };
    j.root.userData.legs = { measureFeet: () => [shape, shape] };
    j.root.rotation.y = Math.PI;
    const p = new Vec3(), samples = 60;
    let hover = 0, sink = 0, where = '', frames = 0;
    let previousHip = -Infinity;
    const rolls = new Set();
    for (let k = -2 * samples; k <= HALL_STEPS * samples; k++) {
      const along = k / samples;
      resetPose(j);
      j.root.position.set(TERRACE.x, Math.max(0, along * STEP_RISE), TERRACE.stairFoot - along * HALL_RUN);
      hallStride(j, j.root.position, { x: 0, z: -speed }, Math.PI, HALL_RUN / (speed * samples), true);
      if (along < 0) continue;
      const stride = j.root.userData.hallStride;
      assert.equal(stride.weight, 1);
      walkCycle(j, along, speed / 7, { arm: 0.25 });
      assert.ok(Math.abs(j.spine.rotation.x) < 0.05, 'extra bend at the waist at ' + along);
      groundFeet(j, 0.07);
      const pelvis = j.hips.getWorldPosition(p).y;
      assert.ok(pelvis >= previousHip - 1e-6, 'pelvis dropped at ' + along);
      previousHip = pelvis;
      // At push-off the sole leaves the stone, but the toe must stay put.
      for (const side of ['L', 'R']) {
        const target = side === 'L' ? stride.left : stride.right;
        const tread = target.y / STEP_RISE;
        if (stride['pitch' + side] < 0.1 || Math.abs(tread - Math.round(tread)) > 1e-6) continue;
        const ankle = j['ankle' + side];
        ankle.localToWorld(p.set(0, -shape.sole, shape.toe));
        const edge = TERRACE.stairFoot - Math.round(tread) * HALL_RUN;
        assert.ok(Math.abs(p.z - edge - 0.02) < 0.002, 'sliding toe at ' + along);
        assert.ok(Math.abs(p.y - target.y) < 0.002, 'lost toe contact at ' + along);
        ankle.localToWorld(p.set(0, -shape.sole, -shape.heel));
        assert.ok(p.y > target.y + 0.025, 'flat heel at ' + along);
        rolls.add(side);
      }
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
    assert.equal(rolls.size, 2);
    assert.deepEqual(actual.check(false), [], actual.summary());
    assert.deepEqual(floating.check(true), [], floating.summary());
    assert.ok(floating.check(false).includes('Lost support'));
    assert.ok(sink > -0.005, 'sink ' + sink + where);
    assert.ok(hover < 0.01, 'hover ' + hover);
  } finally {
    await server.close();
  }
}
