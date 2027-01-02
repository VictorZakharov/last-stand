import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BIOME_IDS, BIOMES, bossesOf } from '../../../src/data/biomes.ts';
import { FOES } from '../../../src/data/foes/highwaymen.ts';
import { raidCargo, setRaidTarget } from '../../../src/entities/foes/raidCargo.ts';
import { pressAttack } from '../../../src/entities/foes/pressAttack.ts';
import type { Enemy } from '../../../src/entities/enemy.ts';
import { Vec3 } from '../../../src/engine/api/math/vec3.ts';

test('the two road ambushers never join a wave, a Versus roster or its bosses', () => {
  for (const id of ['brigand', 'outlaw'] as const) {
    assert.ok(FOES[id]?.def.questOnly && FOES[id]?.def.ownsBody);
    for (const biome of BIOME_IDS) {
      assert.ok(!bossesOf(biome).includes(id));
      for (let w = 1; w <= 999; w++) assert.ok(!BIOMES[biome].pool(w).some(([foe]) => foe === id));
    }
  }
});

function brigand() {
  const e = {
    pos: new Vec3(), desired: new Vec3(), def: FOES.brigand!.def,
    cd: 0, alive: true, action: null, speed: FOES.brigand!.def.speed,
    faceTo() {},
    inFront(x: number, z: number, arc = 1.2) { return Math.abs(Math.atan2(x, z)) < arc; },
    startAction(name: string, dur: number, events: [number, () => void][]) {
      const queue = events.map(([at, fn]) => ({ at: at * dur, fn, done: false }));
      e.action = { name, dur, t: 0, events: queue, cleanup: null };
    },
  } as unknown as Enemy;
  return e;
}

test('a running chop owns its line and a sidestep, cover or interruption can spoil it', () => {
  for (const event of ['contact', 'dodge', 'blocked', 'distant', 'dead', 'close']) {
    const e = brigand();
    const p = new Vec3(0, 0, event === 'close' ? 1.14 : 2.53);
    Object.assign(e, { damage: 10, target: { pos: p, radius: 0.33, slot: 2, active: true } });
    let damage = 0, blocked = false;
    const step = () => pressAttack(e, () => assert.fail('unexpected flank'), () => !blocked,
      (_, _id, slot, hit) => {
        assert.equal(slot, 2);
        damage += hit;
      });
    assert.ok(step());
    const a = e.action!;
    assert.ok(Math.abs(a.events[0].at / a.dur - e.def.windup / (e.def.windup + e.def.recover)) < 1e-6);
    a.t = a.events[0].at * 0.65;
    if (event === 'dodge') p.x = 1.1;
    step();
    assert.equal(e.desired.x, 0);
    assert.equal(e.desired.z > 0, event !== 'close');
    if (event !== 'distant') p.z = 1;
    if (event === 'blocked') blocked = true;
    if (event === 'dead') e.alive = false;
    a.events[0].fn();
    assert.equal(damage, event === 'contact' ? 13 : event === 'close' ? 10 : 0, event);
  }
});

test('brigand steers around obstacles, closes directly and waits to turn before starting the chop', () => {
  const e = brigand(), load = { x: 0, z: 4 };
  const seeks: number[] = [];
  const step = () => raidCargo(e, (_, x, z, dist) => seeks.push(x, z, dist));
  setRaidTarget(() => load);
  assert.ok(step());
  assert.deepEqual(seeks, [0, 4, 4]);
  load.z = 1.5;
  assert.ok(step());
  assert.ok(e.desired.z > 0 && e.desired.z <= e.speed);
  load.z = -0.95;
  assert.ok(step());
  assert.equal(e.action, null);
  setRaidTarget(null);
  assert.equal(step(), false);
});

test('a cargo swing belongs to the original wagon and can be spoiled by the escort', () => {
  const load = { x: 0, z: 1.13 };
  for (const event of ['reach', 'hero', 'distant', 'behind', 'dead', 'replace', 'leave']) {
    const e = brigand();
    let point: typeof load | null = load;
    let hits = 0;
    const chips: typeof load[] = [];
    const step = () => raidCargo(e, () => assert.fail('at the wagon already'), (x, z) => chips.push({ x, z }));
    setRaidTarget(() => point, () => hits++);
    assert.ok(step());
    const swing = e.action!;
    assert.equal(chips.length, 0);
    assert.equal(swing.name, 'attack');
    assert.ok(Math.abs(swing.events[0].at - e.def.windup) < 1e-6);
    if (event === 'reach') point = { x: 0.1, z: 1.1 };
    if (event === 'hero') point = null;
    if (event === 'distant') point = { x: 0, z: e.def.range + 0.01 };
    if (event === 'behind') point = { x: 0, z: -1 };
    if (event === 'dead') e.alive = false;
    if (event === 'replace') setRaidTarget(() => load, () => hits++);
    if (event === 'leave') setRaidTarget(null);
    assert.ok(step());
    assert.equal(e.action, swing);
    swing.events[0].fn();
    assert.equal(hits, Number(event === 'reach'), event);
    assert.deepEqual(chips, hits ? [point] : [], event);
    e.action = null;
    if (event === 'hero') assert.equal(step(), false);
    setRaidTarget(null);
  }
});
