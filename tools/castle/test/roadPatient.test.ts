import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createServer } from 'vite';

test('the carter keeps his hand on the dressing and looks back at the rescuer', async t => {
  const server = await createServer({
    configFile: false, server: { middlewareMode: true, ws: false, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true }, appType: 'custom',
  });
  t.after(() => server.close());
  const load = (name: string) => server.ssrLoadModule('/src/' + name + '.ts');
  const { Node, LitMaterial, Vec3 } = await load('engine/api/index');
  const { buildHumanoid } = await load('entities/models/rig');
  const { jointsOf, fistOn } = await load('entities/models/hands');
  const { outfit, proportions } = await load('world/castle/outfit');
  const { patientPose } = await load('world/roadLinen');
  const uniform = outfit('carrier', undefined, 1);
  const j = buildHumanoid({ skin: new LitMaterial() }, proportions(uniform), true);
  j.root.scale.setScalar(uniform.tall);
  const hands = { L: jointsOf(j.handL, 1, 1.05), R: jointsOf(j.handR, -1, 1.05) };
  const root = new Node(), wheel = new Node(), bandage = new Node();
  root.add(j.root, wheel);
  j.elbowL.add(bandage);
  const patient = patientPose({ j, hands, head: null }, root, wheel, () => 0);
  let maxSlip = 0, worstBend = 0, maxSpeed = 0, held = 0;
  const fingers = new Vec3(), fore = new Vec3(), wrist = new Vec3(), before = new Vec3();
  for (const side of [-1, 1]) {
    root.rotation.y = -side * Math.PI / 2;
    root.position.set(-2.8, 0, 32);
    patient.reset();
    for (let k = 0; k <= 240; k++) {
      const time = k / 60;
      const progress = Math.min(1, time / 2.25);
      patient.step(1 / 60, time, progress, side * 0.52, 1.35);
      root.updateMatrixWorld(true);
      j.handR.getWorldPosition(wrist);
      if (k > 0) maxSpeed = Math.max(maxSpeed, wrist.distanceTo(before) * 60);
      before.copy(wrist);
      if (progress < 0.31 || progress > 0.66) continue;
      held++;
      bandage.position.y = -(0.184 - Math.sin(Math.PI * progress) * 0.035);
      const { along, off } = fistOn(hands.R, bandage, 0.047);
      maxSlip = Math.max(maxSlip, Math.hypot(along, off));
      fore.copy(wrist).sub(j.elbowR.getWorldPosition(fingers)).normalize();
      fingers.set(0, -1, 0).transformDirection(hands.R.vis.matrixWorld);
      worstBend = Math.max(worstBend, fingers.angleTo(fore));
    }
    assert.ok(j.head.rotation.y * side > 0.04);
  }
  t.diagnostic(JSON.stringify({ maxSlip, worstBend, maxSpeed, held }));
  assert.ok(held > 90);
  assert.ok(maxSlip < 0.006);
  assert.ok(worstBend < 0.55);
  assert.ok(maxSpeed < 2.2);

  await t.test('restarting aid while his hand is still lifting keeps the wrist continuous', () => {
    for (const hz of [20, 60, 120]) {
      const dt = 1 / hz;
      patient.reset();
      let time = 0, speed = 0;
      function move(progress: number) {
        patient.step(dt, time, progress, 0, 1.94);
        root.updateMatrixWorld(true);
        j.handR.getWorldPosition(wrist);
        if (time) speed = Math.max(speed, wrist.distanceTo(before) * hz);
        before.copy(wrist);
        time += dt;
      }
      for (let k = 1; k <= hz; k++) move(k * dt / 2.25);
      for (let k = 0; k < 0.15 * hz; k++) move(0);
      for (let k = 1; k <= hz; k++) move(k * dt / 2.25);
      bandage.position.y = -(0.184 - Math.sin(Math.PI / 2.25) * 0.035);
      root.updateMatrixWorld(true);
      const { along, off } = fistOn(hands.R, bandage, 0.047);
      assert.ok(Math.hypot(along, off) < 0.006, 'the palm must reach the fold again');
      assert.ok(speed < 2.2, hz + ' Hz retry reached ' + speed + ' m/s');
    }
  });
});
