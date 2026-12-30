import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DUST, FOES } from '../../../src/data/foes/lunaveil.ts';
import { DUST_TIME, dustBeats, dustRadius, inDust } from '../../../src/entities/lunaPowder.ts';

test('the dust is aimed as it leaves her wings and leaves a hero who runs out of it alone', () => {
  const hero = { active: true, airborne: false, radius: 0.4, pos: { x: 0, z: 0 } };
  const hits = [];
  const beats = dustBeats(() => hero.pos, (x, z) => {
    assert.deepEqual([x, z], [2, 1]);
  }, (x, z) => {
    assert.deepEqual([x, z], [2, 1]);
    hits.push(inDust(hero, x, z, dustRadius(0)));
  });
  assert.equal(beats.length, 1 + DUST.pulses);
  hero.pos = { x: 2, z: 1 };
  beats[0][1]();
  beats[1][1]();
  hero.pos.x += 3.2;
  beats[2][1]();
  hero.pos.x -= 3.2;
  hero.airborne = true;
  beats[3][1]();
  hero.airborne = false;
  beats[4][1]();
  assert.deepEqual(hits, [true, false, false, true]);
  hero.active = false;
  assert.equal(inDust(hero, 2, 1, dustRadius(0)), false);
});

test('one tick a beat, even at low frame rates, with the whole drift over to get away', () => {
  const order = [];
  const beats = dustBeats(() => ({ x: 0, z: 0 }), () => order.push('shed'), () => order.push('poison'));
  let next = 0;
  for (let t = 0; t < DUST_TIME; t += 0.54) {
    while (next < beats.length && beats[next][0] * DUST_TIME <= t) beats[next++][1]();
  }
  assert.deepEqual(order, ['shed', 'poison', 'poison', 'poison', 'poison']);
  assert.ok(Math.abs((beats[1][0] - beats[0][0]) * DUST_TIME - DUST.flight) < 1e-8);
  assert.equal((order.length - 1) * DUST.hurt * FOES.lunaveil.def.damage, 96);
});

test('a hero who sees the dust leave her walks out of its widest cloud before it bites', () => {
  const walk = 4.6, reaction = 0.3, body = 0.45;
  assert.ok((DUST.flight - reaction) * walk > dustRadius(1) - body, `${dustRadius(1)} m`);
});
