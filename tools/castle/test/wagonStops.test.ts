import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createServer } from 'vite';
import { EAST_SILL, keepOnRoad, roadHalf, roadX, WAGON_END } from '../../../src/data/wagon.ts';
import {
  atSite, CROFT, ELDER, GRINDER, HALT, PORCH, roadsideStops, STAFF, STUMP,
} from '../../../src/data/wagonStops.ts';
import { roadBeacons, roadTrees } from '../../../src/data/wagonWoods.ts';

const stops = roadsideStops();
const wood = [...roadTrees, ...roadBeacons];

test('the lane and approaches to the woodcutter and cold hearth stay walkable', () => {
  assert.ok(Math.abs(CROFT.z - (EAST_SILL + WAGON_END) / 2) < 5);
  const obstacles = [...stops, ...wood];
  for (const { x, z, r } of stops) {
    const d = Math.abs(x - roadX(z));
    assert.ok(d - r > 5.6 && d + r < roadHalf(z) - 1);
    assert.ok(wood.every(p => Math.hypot(x - p.x, z - p.z) > r + p.r + 1));
  }
  const walk = (x: number, z: number) => {
    const p = { x, z };
    keepOnRoad(p, 0.4);
    return p.x === x && p.z === z && obstacles.every(o => Math.hypot(x - o.x, z - o.z) > o.r + 0.4);
  };
  for (let x = roadX(CROFT.z); x > CROFT.x + 2.82; x -= 0.07) assert.ok(walk(x, CROFT.z), 'doorway ' + x);
  for (let x = roadX(HALT.z); x < HALT.x + 0.34; x += 0.07) assert.ok(walk(x, HALT.z), 'hearth ' + x);
  assert.ok(!walk(ELDER.x, ELDER.z) && !walk(STAFF.x, STAFF.z));
  assert.ok(!walk(GRINDER.x, GRINDER.z));
  for (const side of [-1, 1]) {
    const post = atSite(CROFT, side * PORCH.post, PORCH.front);
    assert.ok(!walk(post.x, post.z));
  }
  const log = atSite(CROFT, STUMP.u, STUMP.v);
  assert.ok(!walk(log.x, log.z));
  const wall = atSite(HALT, 0, -1.83);
  assert.ok(!walk(wall.x, wall.z));
});

test('solid scenery at body height blocks the player and the elder keeps his grip through a nod', async () => {
  const vite = await createServer({
    configFile: false, server: { middlewareMode: true, ws: false, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true }, appType: 'custom',
  });
  try {
    const api = await vite.ssrLoadModule('/src/engine/api/index.ts');
    const { Node, Mesh, LitMaterial, Vec3 } = api as typeof import('../../../src/engine/api/index.ts');
    const { wagonStops } = await vite.ssrLoadModule('/src/world/wagonStops.ts');
    const group = new Node(), mat = new LitMaterial();
    const { grindstone } = await vite.ssrLoadModule('/src/world/wagonGrinder.ts');
    const wheel = grindstone(group, mat, mat);
    const handle = wheel.getObjectByName('Crank grip');
    assert.ok(handle);
    wagonStops(group, {
      stone: mat, trim: mat, roof: mat, plaster: mat, timber: mat, iron: mat, bronze: mat, crag: mat
    });
    group.updateMatrixWorld(true);
    let count = 0;
    const v = new Vec3(), faults = new Map<string, { d: number; at: string }>();
    group.traverse(part => {
      if (!(part instanceof Mesh) || part.geometry.attributes.color) return; // the soft flower clumps
      const position = part.geometry.attributes.position;
      let owner = part.parent;
      while (owner && owner.parent !== group) owner = owner.parent;
      const label = owner?.name ?? 'group';
      for (let i = 0; i < position.count; i++) {
        v.fromBufferAttribute(position, i).applyMatrix4(part.matrixWorld);
        if (v.y < 0.4 || v.y > 1.82) continue;
        const d = Math.min(...stops.map(o => Math.hypot(v.x - o.x, v.z - o.z) - o.r));
        if (d > (faults.get(label)?.d ?? 0.09))
          faults.set(label, { d, at: [v.x, v.y, v.z].map(n => n.toFixed(2)).join(',') });
        count++;
      }
    });
    assert.ok(count > 1500);
    assert.deepEqual([...faults], []);

    // Use the actor's real joints and fingers, without building textures
    // or booting the game. Include an approach on both sides of his door.
    const { buildHumanoid } = await vite.ssrLoadModule('/src/entities/models/rig.ts');
    const { jointsOf, fistAxisLocal } = await vite.ssrLoadModule('/src/entities/models/hands.ts');
    const { elderGrip, STICK_RADIUS, STICK_GRIP, crankGrip, CRANK, Sharpening } =
      await vite.ssrLoadModule('/src/world/wagonStick.ts');
    const { outfit, proportions } = await vite.ssrLoadModule('/src/world/castle/outfit.ts');
    const elder = outfit('woodcutter');
    assert.notEqual(elder.head.who, outfit('quartermaster').head.who);
    const j = buildHumanoid({ skin: mat }, proportions(elder), true);
    j.root.scale.setScalar(elder.tall);
    j.root.position.set(ELDER.x, 0, ELDER.z);
    j.root.rotation.y = Math.PI / 2;
    const hand = jointsOf(j.handR, -1, 1.05), grip = elderGrip(j, hand);
    const target = new Vec3(STAFF.x, STICK_GRIP, STAFF.z), forearm = new Vec3();
    for (let k = 0; k <= 90; k++) {
      const yaw = 0.1 * Math.cos(Math.PI * k / 90);
      const pitch = 0.095 + 0.038 * Math.sin(Math.PI * k / 90);
      j.spine.rotation.set(0.6 * pitch, yaw, 0.026 * Math.sin(k / 13));
      j.chest.rotation.set(0.4 * pitch, yaw, 0);
      grip();
      hand.vis.localToWorld(fistAxisLocal(hand, STICK_RADIUS / j.root.scale.x, v));
      assert.ok(v.distanceTo(target) < 0.001, `staff off by ${v.distanceTo(target)} at ${k}`);
      j.elbowR.getWorldPosition(forearm).sub(j.handR.getWorldPosition(v)).normalize();
      assert.ok(Math.abs(forearm.y) < 0.42, `wrist bent ${Math.asin(forearm.y) * 180 / Math.PI} degrees`);
    }
    const left = jointsOf(j.handL, 1, 1.05), crank = crankGrip(j, left);
    const work = new Sharpening(), pin = new Vec3();
    let resting = 0, nodding = 0;
    for (let k = 0; k < 540; k++) {
      const before = work.angle;
      work.step(1 / 30, k > 140 && k < 282 ? 3 : 20, Math.sin(k / 42) * 1.46);
      const { lean, turn, roll, angle } = work;
      if (work.nod > 0.08) nodding++;
      if (before === angle) resting++;
      j.spine.rotation.set(0.6 * lean, 0.5 * turn, 0.68 * roll + 0.026 * Math.sin(k / 30));
      j.chest.rotation.set(0.4 * lean, 0.5 * turn, 0.32 * roll - 0.014 * Math.sin(k / 30));
      grip();
      crank(angle);
      wheel.rotation.z = angle;
      handle.getWorldPosition(pin);
      left.vis.localToWorld(fistAxisLocal(left, CRANK.radius / j.root.scale.x, v));
      assert.ok(v.distanceTo(pin) < 0.002, `crank off by ${v.distanceTo(pin)} at ${k}`);
      hand.vis.localToWorld(fistAxisLocal(hand, STICK_RADIUS / j.root.scale.x, v));
      assert.ok(v.distanceTo(target) < 0.002, `cane off by ${v.distanceTo(target)} at ${k}`);
      j.elbowL.getWorldPosition(forearm).sub(j.handL.getWorldPosition(v)).normalize();
      assert.ok(Math.abs(forearm.z) < 0.43, `crank wrist bent ${Math.asin(forearm.z) * 180 / Math.PI} at ${k}`);
      assert.ok(Math.abs(angle - before) < 0.12);
    }
    assert.ok(resting > 54 && nodding > 8 && work.angle < -25);
    const guest = new Sharpening();
    for (let k = 0; k < 540; k++) {
      const before = guest.angle;
      guest.step(1 / 60, 1.6, 0.3, k < 420);
      if (k > 65 && k < 420) {
        assert.equal(guest.angle, before, 'the stone started up mid-conversation');
        assert.ok(guest.glance > 0.85, 'the elder looked away before the visitor finished');
      }
    }
    assert.ok(guest.angle < -1, 'the elder never went back to work');

    // From the village end of the road, the elder used to run six arm
    // solves a frame. Keep the crank clock exact and wake both hands on
    // the very first close-up, even when the hero is far from the porch.
    for (const rate of [14, 30, 60]) {
      const far = new Sharpening(), near = new Sharpening();
      const dt = 1 / rate;
      let sampled = 0;
      let elapsed = 0;
      for (let frame = 0; frame < rate * 10; frame++) {
        far.step(dt, 55, 0);
        near.step(dt, 55, 0);
        const span = far.poseStep(dt, 55 * 55);
        if (span) sampled++;
        elapsed += span;
        assert.equal(near.poseStep(dt, 4 * 4), dt);
      }
      assert.equal(sampled, rate === 14 ? 70 : 100, `distant poses at ${rate} Hz`);
      far.poseStep(dt, 55 * 55);
      const wake = far.poseStep(dt, 4 * 4);
      assert.ok(Math.abs(elapsed - 10) < 1e-7);
      assert.equal(wake, dt * 2);
      assert.equal(far.angle, near.angle);
    }
  } finally {
    await vite.close();
  }
});
