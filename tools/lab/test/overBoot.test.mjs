// The hips of a hero who strikes on the move, kept in reach of the boot he stands on
// (`src/entities/models/overBoot.ts`), on two straight legs made up for it.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Node, Vec3 } from '../../../src/engine/api/index.ts';
import { OVER_BOOT, OverBoot } from '../../../src/entities/models/overBoot.ts';

const LEG = 0.9, HIP_HIGH = 0.95, STEP = 1 / 60;

/** A body whose hips are `HIP_HIGH` over the ground, its boots under them, the left one alone on the ground. */
function standing() {
  const [root, body, left, right] = [new Node(), new Node(), new Node(), new Node()];
  root.add(body);
  body.add(left);
  body.add(right);
  body.position.y = HIP_HIGH;
  const boots = [
    { state: 'plant', stance: 0.1, P: new Vec3(0, 0.08, 0) },
    { state: 'swing', stance: 0, P: new Vec3(0, 0.2, 0) },
  ];
  return { root, body, boots, over: new OverBoot({ root, body, hips: [left, right], leg: LEG }) };
}

/** The hips where a strike's keys have them, `back` m behind the root, then kept over the boot. */
function throwBack({ body, boots, over }, back, on = true) {
  body.position.set(0, HIP_HIGH, -back);
  over.keep(boots, STEP, on);
  over.solved();
  return -body.position.z;
}

test('hips the leg can follow are left where the strike has them', () => {
  const hero = standing();
  throwBack(hero, 0);
  assert.equal(throwBack(hero, 0.15), 0.15);
});

test('hips thrown out of reach stop where the leg ends', () => {
  const hero = standing();
  throwBack(hero, 0);
  const back = throwBack(hero, 0.6);
  const high = HIP_HIGH - 0.08 - OVER_BOOT.ankle - OVER_BOOT.sinks;
  const reach = Math.sqrt((OVER_BOOT.leg * LEG) ** 2 - high ** 2);
  assert.ok(Math.abs(back - Math.max(reach, 0.6 - OVER_BOOT.most)) < 1e-9, `${back} m back, ${reach} m in reach`);
});

test('a boot his run has left behind holds nothing', () => {
  const hero = standing();
  hero.boots[0].P.z = 0.7;
  assert.ok(Math.abs(throwBack(hero, 0)) < 1e-9);
});

test('he comes on to where the strike has him, never in a frame, once the boot is up', () => {
  const hero = standing();
  throwBack(hero, 0);
  let last = throwBack(hero, 0.6);
  hero.boots[0].state = 'swing';
  for (let frame = 0; frame < 60; frame++) {
    const back = throwBack(hero, 0.6);
    assert.ok(back >= last && back - last < 0.05, `${back - last} m in a frame`);
    last = back;
  }
  assert.ok(0.6 - last < 0.001);
});

test('turned round in the world, his hips are held along his own way', () => {
  const hero = standing();
  hero.root.rotation.y = 2.1;
  throwBack(hero, 0);
  throwBack(hero, 0.6);
  assert.ok(Math.abs(hero.body.position.x) < 1e-9);
  assert.ok(hero.body.position.z > -0.6);
});
