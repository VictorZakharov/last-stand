import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FLOCK, FLOCK_TIME, FOES } from '../../../src/data/foes/lunaveil.ts';
import { InstancedMesh, Node, UnlitMaterial } from '../../../src/engine/api/index.ts';
import { butterflyWing, flyFlock, venomPool } from '../../../src/entities/lunaButterflies.ts';
import { flockBeats, inFlock } from '../../../src/entities/lunaFlock.ts';

test('the flock samples at release and leaves a player who runs out of the circle alone', () => {
  const hero = { active: true, airborne: false, radius: 0.4, pos: { x: 0, z: 0 } };
  const hits = [];
  const beats = flockBeats(() => hero.pos, (x, z) => {
    assert.deepEqual([x, z], [2, 1]);
  }, (x, z) => {
    assert.deepEqual([x, z], [2, 1]);
    hits.push(inFlock(hero, x, z));
  });
  assert.equal(beats.length, 5);
  hero.pos = { x: 2, z: 1 };
  beats[0][1]();
  beats[1][1]();
  hero.pos.x += 3;
  beats[2][1]();
  hero.pos.x -= 3;
  hero.airborne = true;
  beats[3][1]();
  hero.airborne = false;
  beats[4][1]();
  assert.deepEqual(hits, [true, false, false, true]);
  hero.active = false;
  assert.equal(inFlock(hero, 2, 1), false);
});

test('one pulse per beat, even at low frame rates, with a full flight to escape', () => {
  const order = [];
  const beats = flockBeats(() => ({ x: 0, z: 0 }), () => order.push('release'), () => order.push('poison'));
  let next = 0;
  for (let t = 0; t < FLOCK_TIME; t += 0.54) {
    while (next < beats.length && beats[next][0] * FLOCK_TIME <= t) beats[next++][1]();
  }
  assert.deepEqual(order, ['release', 'poison', 'poison', 'poison', 'poison']);
  assert.ok(Math.abs((beats[1][0] - beats[0][0]) * FLOCK_TIME - FLOCK.flight) < 1e-8);
  assert.equal((order.length - 1) * FLOCK.hurt * FOES.lunaveil.def.damage, 96);
});

test('both sizes of flock circle the marked floor, then fade', () => {
  const pool = venomPool().getAttribute('position');
  let reach = 0;
  for (let i = 0; i < pool.count; i++) reach = Math.max(reach, Math.hypot(pool.getX(i), pool.getZ(i)));
  assert.ok(Math.abs(reach - 1) < 1e-6);
  for (const count of [FLOCK.count, FLOCK.count + FLOCK.extra]) {
    const wings = new InstancedMesh(butterflyWing(), new UnlitMaterial(), 2 * count);
    const wing = new Node();
    const step = time => flyFlock(wings, wing, time, -4, 0, 7, 0, 0, 0);
    const m = wings.instanceMatrix.array;
    step(FLOCK.flight);
    const x0 = m[12], z0 = m[14];
    for (let i = 0; i < FLOCK.pulses; i++) {
      step(FLOCK.flight + i * FLOCK.every);
      assert.ok(m.every(Number.isFinite));
      for (let j = 0; j < count; j++) {
        const k = j * 32;
        const r = Math.hypot(m[k + 12], m[k + 14]);
        assert.ok(r >= 1 && r < FLOCK.radius);
        assert.deepEqual(m.slice(k + 12, k + 15), m.slice(k + 28, k + 31));
      }
    }
    assert.ok(Math.hypot(m[12] - x0, m[14] - z0) > 1);
    step(FLOCK_TIME - FLOCK.gather);
    assert.ok(Math.abs(m[0]) + Math.abs(m[1]) + Math.abs(m[2]) < 1e-6);
  }
});
