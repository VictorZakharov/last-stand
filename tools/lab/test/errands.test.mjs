// The forge uses 240 Hz steps but checks player positions once per frame.
// Run the real walk, short approach and escort without the shop or props.
import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { createServer } from 'vite';
import { STEP } from '../../../src/net/sharedRound.ts';

const vite = await createServer({
  configFile: false, server: { middlewareMode: true, ws: false, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true }, appType: 'custom',
  plugins: [{
    name: 'empty-workshop',
    load(id) {
      if (id.endsWith('/world/smithTools.ts')) return 'export const laid = () => {}';
      if (id.endsWith('/world/shopWay.ts')) return `
        export const groundThere = () => 0, ducksAt = () => 0, DUCK = {lean: 0, sink: 0}`;
    },
  }],
});
after(() => vite.close());
const { Villager } = await vite.ssrLoadModule('/src/world/villager.ts');
const { Vec3 } = await vite.ssrLoadModule('/src/engine/api/index.ts');

for (const fps of [20, 60]) {
  for (const [name, goal, block, escort, yaw = 0] of [
    ['walking through the forge', 5, 2.9, false],
    ['backing up to the rack', -0.78, -1.12, false],
    ['taking a short last step', 0.31, 1, false],
    ['moving along the sword rack', 1.8, 1.9, false, Math.PI / 2],
    ['keeping up with the cart', 7, 3.9, true],
  ]) {
    test(name + ' waits until the hero moves and then resumes at ' + fps + ' Hz', () => {
      // Rotate the smith's ground so the obstructing player is along the village x-axis.
      const ground = { x: 5, z: 9, yaw: Math.PI / 2 };
      const smith = new Villager({}, {}, { x: 0, z: 0, yaw }, ground);
      smith.braced = true;
      const to = { x: 0, z: goal, yaw };
      const walk = smith.walk(to);
      walk.next();
      const player = { x: ground.x + block, z: ground.z };
      const behind = { x: 0, z: ground.z };
      let closest = Infinity, biggest = 0, waiting = 0;
      for (let frame = 0; frame < 18 * fps; frame++) {
        const before = smith.stands.x;
        behind.x = before - Math.sign(goal) * 0.8;
        if (frame === 7 * fps) waiting = before;
        if (frame === 9 * fps) {
          assert.equal(before, waiting, 'timed out instead of yielding');
          assert.ok(Math.abs(before - ground.x) > 0.05, 'did not attempt to approach');
          player.z += 1.3;
        }
        const met = smith.inWay([behind, player]);
        assert.notEqual(met, behind);
        smith.blocked = met && new Vec3(ground.z - met.z, 0, met.x - ground.x);
        for (let step = 0; step < 240 / fps; step++) {
          smith.dt = STEP;
          if (escort) smith.keepsUp(to, 1.75);
          else walk.next(STEP);
        }
        const { x, z } = smith.stands;
        closest = Math.min(closest, Math.hypot(x - player.x, z - player.z));
        biggest = Math.max(biggest, Math.abs(x - before) * fps);
      }
      assert.ok(closest >= 0.84, 'closest approach ' + closest);
      assert.ok(biggest < 1.8, 'snapped back to the route at ' + biggest);
      assert.ok(Math.abs(smith.at.z - goal) < 0.17, 'never resumed the interrupted errand');
    });
  }
}

test('placing the smith on his mark never starts a stride from the origin or a previous mark', async () => {
  const { Node } = await vite.ssrLoadModule('/src/engine/api/index.ts');
  const worker = { root: new Node(), pose(dt, p) { assert.equal(p.speed, 0); } };
  const smith = new Villager(worker, new Node(), { x: -0.62, z: -0.36, yaw: 3.24 }, { x: 0, z: 0, yaw: 0 });
  smith.show(1 / 60, 1 / 60);
  smith.putAt({ x: 0.82, z: -0.08, yaw: 3.09 });
  smith.show(1 / 60, 1 / 60);
});

// Walk the actual sword aisle with the village gait on the smith's rig, in his rotated work space.
// Every trip once began and ended with a fast near-right-angle swivel, even for one step.
test('the smith steps between rack and trestles without pivoting on planted feet', async t => {
  const load = path => vite.ssrLoadModule('/src/' + path + '.ts');
  const { FORGE, SWORD_RACK: rack } = await load('data/forge');
  const { TRESTLES } = await load('data/swordPickup');
  const { byTrestles } = await load('world/trestles');
  const { buildHumanoid, resetPose } = await load('entities/models/rig');
  const { FolkGait } = await load('entities/models/folkGait');
  const { LitMaterial, Node } = await load('engine/api/index');
  const j = buildHumanoid({ skin: new LitMaterial() }, { hipW: 0.21 }, true);
  const ground = new Node();
  ground.position.set(FORGE.x, 0, FORGE.z);
  ground.rotation.y = FORGE.facing;
  ground.add(j.root);
  const gait = new FolkGait(j, { sole: 0.077, toe: 0.21, heel: 0.08 });
  const worker = {
    root: j.root,
    placed() { gait.place(); },
    pose(dt, p) {
      resetPose(j);
      gait.advance(dt, p.speed);
      gait.cycle();
      if (gait.stands(p.speed)) {
        gait.stance(0, 0.16, 0.07, 0.16);
        gait.stance(1, -0.16, -0.05, -0.16);
      } else gait.standOrWalk(false);
      gait.plant(dt, p.goal);
    },
  };
  const marks = [];
  const nx = Math.sin(rack.facing), nz = Math.cos(rack.facing);
  for (let i = 0; i < rack.slots; i++) {
    const along = ((rack.slots - 1) / 2 - i) * rack.gap;
    const [x, z] = byTrestles(0.6, i % 2 ? 0.13 : -0.13);
    marks.push({ x: rack.x + nx * 0.56 + nz * along, z: rack.z + nz * 0.56 - nx * along,
      yaw: rack.facing + Math.PI }, { x, z, yaw: TRESTLES.yaw - FORGE.facing - Math.PI / 2 });
  }
  const smith = new Villager(worker, ground, marks[0], { x: FORGE.x, z: FORGE.z, yaw: FORGE.facing });
  smith.braced = true;
  const dt = 1 / 30;
  smith.unseen();
  let fastest = 0, turns = 0, crouch = 0, largestSlip = 0, steps = 0;
  const prior = [null, null];
  for (const mark of marks) {
    const walk = smith.walk(mark);
    walk.next();
    let settled = 0;
    for (let i = 0; settled < 26; i++) {
      assert.ok(i < 240, 'did not arrive');
      const start = smith.at.yaw;
      for (let k = 0; k < 8; k++) {
        smith.dt = STEP;
        if (walk.next(STEP).done) {
          settled++;
          break;
        }
      }
      turns += Math.abs(smith.at.yaw - start);
      fastest = Math.max(fastest, Math.abs(smith.at.yaw - start) / dt);
      smith.show(dt, dt);
      crouch = Math.max(crouch, -j.body.position.y);
      gait.legs.feet.forEach((foot, index) => {
        const planted = foot.state === 'plant';
        if (planted && prior[index]) largestSlip = Math.max(largestSlip, prior[index].distanceTo(foot.P));
        if (!planted && prior[index]) steps++;
        prior[index] = planted ? foot.P.clone() : null;
      });
    }
    assert.equal(smith.at.x, mark.x);
    assert.equal(smith.at.z, mark.z);
  }
  t.diagnostic(JSON.stringify({ fastest, turns, crouch, largestSlip, steps }));
  assert.ok(steps >= marks.length);
  assert.ok(turns < 27, 'turned through ' + turns + ' radians');
  assert.ok(largestSlip < 0.04, 'planted foot moved ' + largestSlip + ' m');
  assert.ok(crouch < 0.1, 'hips dropped by ' + crouch + ' m');
  assert.ok(fastest < 3.3, 'turned at ' + fastest + ' rad/s');
});
