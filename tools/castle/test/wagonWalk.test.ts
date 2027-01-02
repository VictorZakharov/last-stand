import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'vite';
import { atGate, VILLAGE_ARCH } from '../../../src/data/villageGrown.ts';
import { EAST_SILL, GATE_WALK, leavingZ, PARKED } from '../../../src/data/wagon.ts';
import { SET_OUT, WAGON_LINES } from '../../../src/data/wagonSpeech.ts';
import { QUICK, stepVelocity, WEIGHTY } from '../../../src/entities/movement.ts';
import { freightAt } from '../../../src/world/castle/freightRoute.ts';

test('the escort rounds the wheel, listens, walks through the arch and stays in lane on both sides', async ctx => {
  const vite = await createServer({
    configFile: false, server: { middlewareMode: true, ws: false, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true }, appType: 'custom',
  });
  try {
    const motion = await vite.ssrLoadModule('/src/game/wagonWalk.ts') as typeof import('../../../src/game/wagonWalk');
    const { WagonWalk } = motion;
    let closest = Infinity, fastest = 0, plantedTurn = 0;
    for (const fps of [24, 30, 60]) for (const footing of [QUICK, WEIGHTY]) {
      const dt = 1 / fps;
      const pos = { x: 0, z: 0 }, vel = { x: 0, z: 0 };
      const hero = { pos, facing: 0 };
      let yaw = 0, gaze = 0;
      function place(x: number, z: number, facing: number, speed: number) {
        pos.x = x;
        pos.z = z;
        gaze = yaw = hero.facing = facing;
        vel.x = Math.sin(yaw) * speed;
        vel.z = Math.cos(yaw) * speed;
      }
      function advance(walk: InstanceType<typeof WagonWalk>) {
        const next = Math.atan2(walk.look.x - pos.x, walk.look.z - pos.z);
        const swing = Math.atan2(Math.sin(next - gaze), Math.cos(next - gaze));
        assert.ok(Math.abs(swing) * fps < 3.41, 'instant head turn');
        gaze = next;
        stepVelocity(vel, walk.step, dt, footing);
        pos.x += vel.x * dt;
        pos.z += vel.z * dt;
        const turn = Math.abs(hero.facing - yaw) * fps;
        fastest = Math.max(fastest, turn);
        assert.ok(turn < 2.53, 'instant body turn');
        yaw = hero.facing;
        assert.ok(Number.isFinite(walk.look.x + walk.look.z));
      }
      const offset = () => {
        const x = pos.x - VILLAGE_ARCH.x, z = pos.z - VILLAGE_ARCH.z;
        return { across: 0.6 * x + 0.8 * z, inside: -0.8 * x + 0.6 * z };
      };
      const axle = (PARKED - EAST_SILL) / 0.6;
      const [ax, az] = atGate(0, axle);
      for (const side of [-3, -1.5, -0.5, 0, 1.5, 3]) {
        place(...atGate(side, 11.35), Math.atan2(0.8, -0.6), 3.4);
        const walk = new WagonWalk(hero);
        let t = -1, pivot = 0, travelling = 0;
        for (let i = 0; i < 31 * fps && t < SET_OUT; i++) {
          const { across, inside } = offset();
          const before = hero.facing;
          const near = walk.approach(dt, across, inside, ax, az, t);
          advance(walk);
          if (inside < 5.5 && t < 3) {
            const turn = Math.abs(hero.facing - before);
            if (Math.hypot(vel.x, vel.z) < 0.18) pivot += turn;
            else travelling += turn;
          }
          if (near && t < 0) t = 0;
          else if (t >= 0) t += dt;
          const wheel = Math.hypot(Math.max(0, Math.abs(across) - 0.72), Math.max(0, Math.abs(inside - axle) - 0.9));
          closest = Math.min(closest, wheel);
          assert.ok(wheel > 0.35, 'wheel from ' + side + ' at ' + across + ',' + inside);
          const arrive = Math.max(0, Math.min(1, t / 1.67));
          const odo = arrive * arrive * (3 - 2 * arrive);
          assert.ok(Math.hypot(pos.x - ax + 1.54 - 1.51 * odo, pos.z - az + 2.41 + 0.52 * odo) > 0.76);
          assert.ok(Math.hypot(pos.x - ax - 1.41, pos.z - az + 1.76) > 0.76);
          if (t > 3 && t < 16) assert.ok(Math.hypot(vel.x, vel.z) < 0.02, 'shuffling while listening');
        }
        assert.ok(t >= SET_OUT, 'stalled approaching from ' + side);
        plantedTurn = Math.max(plantedTurn, pivot);
        assert.ok(travelling > 2.45 && pivot < 0.2, 'turn in stride ' + travelling + ', stationary ' + pivot);
        for (let t = dt; t < GATE_WALK; t += dt) {
          walk.depart(dt, ...atGate(0, (leavingZ(t) - EAST_SILL) / 0.6), t);
          advance(walk);
          assert.ok(Math.abs(offset().across + 1.7) < 0.48, 'lost gate lane');
        }
        assert.ok(offset().inside < -0.5 && GATE_WALK < 7, 'release the player just beyond the gate');
      }
      for (const side of [-1, 1]) {
        place(7 + 1.56 * side, 45.5, Math.PI, 2.1);
        const bridge = new WagonWalk(hero, 7);
        for (let t = dt; t < 5.6; t += dt) {
          const axle = freightAt(t - 31);
          bridge.bridge(dt, 7, axle.az, t);
          advance(bridge);
          assert.ok((pos.x - 7) * side > 1.27 && vel.z < 0, 'crossed cart on bridge');
        }
        assert.ok(pos.z < 40);
        place(6.65 + side * 1.61, 21, Math.PI, 0);
        const thanks = new WagonWalk(hero, 6.65);
        for (let t = -0.8; t < 5.95; t += dt) {
          thanks.thanks(dt, t);
          advance(thanks);
          assert.ok(vel.z <= 0.001, 'backtracked during thanks');
          assert.ok(Math.hypot(pos.x - 6.12, pos.z - 18.61) > 0.83, 'walked through Rowan');
        }
        assert.ok(pos.z < 16.1, 'not walking into the ward');
      }
    }
    ctx.diagnostic('Nearest wheel ' + closest.toFixed(2) + ' m, peak turn ' + fastest.toFixed(2) + ' rad/s');
    ctx.diagnostic('Stationary turn ' + (plantedTurn * 180 / Math.PI).toFixed(1) + ' degrees');
  } finally {
    await vite.close();
  }
});

test('each hero nods once to Rowan without turning away or shifting either boot', async ctx => {
  const vite = await createServer({
    configFile: false, server: { middlewareMode: true, ws: false, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true }, appType: 'custom',
  });
  ctx.after(() => vite.close());
  const load = (name: string) => vite.ssrLoadModule('/src/' + name + '.ts');
  const { Vec3, LitMaterial } = await load('engine/api/index') as typeof import('../../../src/engine/api');
  const rig = await load('entities/models/rig') as typeof import('../../../src/entities/models/rig');
  const { buildHumanoid, resetPose } = rig;
  const { LookAt } = await load('entities/models/ik') as typeof import('../../../src/entities/models/ik');
  const { WagonWalk } = await load('game/wagonWalk') as typeof import('../../../src/game/wagonWalk');
  const answer = WAGON_LINES.find(line => line.take === 'ask')!.end;
  const [x, z] = atGate(-1.76, 3.87);
  const [ax, az] = atGate(0, (PARKED - EAST_SILL) / 0.6);
  const rowan = Math.atan2(ax + 1.41 - x, az - 1.76 - z);
  // Only the proportions affecting LookAt's eye height differ across these rigs.
  for (const id of ['mage', 'ranger', 'warrior']) for (const fps of [24, 30, 60]) {
    const dt = 1 / fps;
    const hero = { pos: new Vec3(x, 0, z), facing: rowan };
    const walk = new WagonWalk(hero);
    const j = buildHumanoid({ skin: new LitMaterial() }, { neckL: id === 'mage' ? 0.093 : 0.1 }, true);
    j.root.scale.setScalar(id === 'warrior' ? 1.1 : 1.08);
    const look = new LookAt(j);
    const forward = new Vec3(), boot = new Vec3();
    const boots = [j.ankleL, j.ankleR], planted = [new Vec3(), new Vec3()];
    let rest = 0, lift = 0, peak = 0, deepest = 0, dips = 0, last = 0;
    for (let frame = -2 * fps; frame <= 1.18 * fps; frame++) {
      const t = frame * dt;
      walk.approach(dt, -1.76, 3.87, ax, az, answer + t);
      resetPose(j);
      j.root.rotation.y = hero.facing;
      look.update(dt, hero.pos, hero.facing, walk.look);
      j.head.getWorldDirection(forward);
      const pitch = -Math.asin(forward.y);
      if (frame < 0) continue;
      if (frame === 0) {
        rest = pitch;
        boots.forEach((joint, i) => joint.getWorldPosition(planted[i]));
      }
      assert.equal(walk.step.length(), 0);
      for (const [i, joint] of boots.entries()) {
        assert.ok(joint.getWorldPosition(boot).distanceTo(planted[i]) < 0.001, 'boot pivoted');
      }
      assert.ok(Math.abs(Math.atan2(forward.x, forward.z) - rowan) < 0.04, 'turned away before answering');
      const dip = pitch - rest;
      if (dip > peak) {
        peak = dip;
        deepest = t;
      }
      if (t < 0.22) lift = Math.min(lift, dip);
      if (dip > 0.06 && last <= 0.06) dips++;
      last = dip;
    }
    assert.ok(lift < -0.015 && lift > -0.055, 'missing or exaggerated anticipation');
    assert.equal(dips, 1);
    assert.ok(peak > 0.25 && peak < 0.32, 'nod outside 14–18 degrees');
    assert.ok(Math.abs(deepest - 0.5) < 0.035);
    assert.ok(Math.abs(last) < 0.009, 'head did not settle');
    if (fps === 30) ctx.diagnostic(id + ' ' + (peak * 180 / Math.PI).toFixed(1) + '° at ' + (answer + deepest) + ' s');
  }
});
