// Plant a fault on just the first frame after a reset in the bare joints. For the string and
// the tunic, measure the first strides of the equipped model in both directions and straight on.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { gameHost } from '../headless/host.mjs';
import { engineCalls } from '../headless/hero.mjs';

test('the carried bow check catches one bad shoulder on placement and a missing stow', async t => {
  const host = await gameHost({ width: 832, height: 384 });
  t.after(() => host.close());
  const { load } = host;
  const { checkRangerCarry } = await load('/tools/lab/page/rangerCarry.ts');
  const { buildHumanoid } = await load('/src/entities/models/rig.ts');
  const { LitMaterial } = await load('/src/engine/api/index.ts');
  const joints = buildHumanoid({ skin: new LitMaterial() }, {}, true);
  let rise = true;
  let plant = false;
  let cameraFault = false;
  let hitFault = false;
  let brakingFault = false;
  let returned = false;
  let tick = 0;
  const actor = {
    root: joints.root,
    joints,
    reset() { tick = 0; },
    firstPerson(on) { returned = !on && cameraFault; },
    animate({ flinch, move }) {
      const bad = returned || (plant && tick === 0) || (hitFault && flinch) || (brakingFault && move > 0 && move < 1);
      returned = false;
      const up = rise && tick >= 12;
      joints.shoulderL.rotation.set(up ? -1.44 : 0, bad ? -1.62 : 0, 0);
      tick++;
    },
  };
  assert.deepEqual(checkRangerCarry(actor).problems, []);
  plant = true;
  const excess = checkRangerCarry(actor).problems;
  const rates = [60, 30, 120, 20];
  assert.deepEqual(excess, rates.map(fps => fps + ' Hz: 12.82° shoulder excess after placing the Ranger'));
  plant = false;
  hitFault = true;
  const hit = checkRangerCarry(actor).problems;
  assert.equal(hit.length, 1);
  assert.match(hit[0], /bow shoulder overextended during a hit/);
  hitFault = false;
  brakingFault = true;
  const stop = checkRangerCarry(actor).problems;
  assert.equal(stop.length, rates.length);
  for (const fps of rates) assert.ok(stop.some(p => p.startsWith(fps + ' Hz: bow shoulder overextended on stopping')));
  brakingFault = false;
  cameraFault = true;
  const camera = checkRangerCarry(actor).problems;
  assert.equal(camera.length, 1);
  assert.match(camera[0], /after leaving first person/);
  cameraFault = false;
  rise = false;
  const missing = checkRangerCarry(actor).problems;
  assert.deepEqual(missing, rates.map(fps => fps + ' Hz: the bow never came up before the chest'));
});

test('the Ranger’s first running strides clear his bracer and his tunic', async t => {
  const host = await gameHost({ width: 844, height: 390 });
  t.after(() => host.close());
  const { load } = host;
  await engineCalls(load);
  const { setHeroDetail } = await load('/src/entities/models/detail.ts');
  setHeroDetail(0.35);
  const { setRelief } = await load('/src/world/ground.ts');
  setRelief({ half: 1, cell: 1, n: 3, heights: new Float32Array(9), dais: false });
  const { buildRanger } = await load('/src/entities/models/ranger.ts');
  const { Vec3 } = await load('/src/engine/api/index.ts');
  const { CarryMeasure } = await load('/tools/lab/page/carry.ts');
  const { measureBody } = await load('/src/entities/models/anatomy.ts');
  const { stepVelocity } = await load('/src/entities/movement.ts');
  const { gaitRate, legLength, LookAt } = await load('/src/entities/models/ik.ts');
  const model = buildRanger();
  const joints = model.joints;
  const legs = model.root.userData.legs;
  model.root.scale.setScalar(1);
  const speed = 7;
  const dt = 1 / 60;
  const goal = new Vec3();
  const v = new Vec3();
  const at = model.root.position;
  // The full carry command uses one equipped bow. Here keep its 40 frames at rest, then turn both ways,
  // as in Player.update. The left turn used to sweep the string through the bracer, the right through the belt.
  const heights = new Set();
  const cadence = s => s * gaitRate(s, legLength(model), legs.runner);
  for (const [weapon, yaw] of [['Bronzerib Recurve', Math.PI], ['Recurve Bow', 0], ['Longbow', -Math.PI]]) {
    model.reset();
    model.setGear({ weapon, rarity: {}, chest: true });
    const bow = model.carried[0].userData.bow;
    const measure = new CarryMeasure({ model, joints }, bow);
    const look = new LookAt(joints, 'ranger');
    let phase = 0;
    at.set(12, 0, 22);
    model.root.rotation.y = 0;
    v.setScalar(0);
    heights.add(bow.tipU.y);
    for (let frame = 0; frame < 126; frame++) {
      goal.z = frame >= 40 && frame < 110 ? Math.cos(yaw) * speed : 0;
      stepVelocity(v, goal, dt);
      at.addScaledVector(v, dt);
      if (Math.abs(v.z) > 0.5) {
        const angle = (yaw - model.root.rotation.y) * (1 - Math.exp(-14 * dt));
        model.root.rotation.y += Math.min(9 * dt, Math.max(-9 * dt, angle));
      }
      phase = legs.setOff(phase);
      phase += Math.max(cadence(Math.abs(v.z)), cadence(Math.abs(goal.z))) * legs.cadence * dt;
      legs.intend(goal, true);
      const turn = w => look.update(dt, at, model.root.rotation.y, null, w, Math.abs(v.z) < 0.35);
      model.animate({ t: 63.48 + frame * dt, dt, phase, move: Math.abs(v.z) / speed,
        action: null, dead: -1, hit: 0, nocked: 1, look: turn });
      if (frame < 40) continue;
      assert.ok(bow.arrows[0].visible, 'never nocked an arrow');
      const row = measure.measure('walk', false);
      const label = weapon + ', frame ' + frame;
      assert.ok(row.forearm >= 0 && row.upperArm >= 0, label + ': string in bow arm');
      assert.deepEqual(row.pastRange, {}, label + ': bow arm beyond range');
      for (const part of ['string', 'limbs', 'arrows']) {
        assert.deepEqual([...row[part].keys()], [], label + ': ' + part + ' through body');
      }
    }
    assert.ok(Math.abs(at.z - 22) > 7, 'never ran');
    // The flare allowance is only for walking. Stand after a reset, as in the interrupted stows of carry.
    model.reset();
    model.animate({ t: 71, dt, phase: 0, move: 0, action: null, dead: -1, hit: 0, nocked: 0 });
    model.root.updateMatrixWorld(true);
    const rest = measureBody(joints)['shoulderL.elevation'];
    assert.ok(rest <= 20, weapon + ' raised ' + rest + '° after a reset');
  }
  assert.equal(heights.size, 3, 'bow shapes did not change with gear');
});
