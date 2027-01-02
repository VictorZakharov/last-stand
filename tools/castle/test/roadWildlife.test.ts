import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'vite';
import { roadX } from '../../../src/data/wagon.ts';
import { roadTrees, roadBeacons } from '../../../src/data/wagonWoods.ts';
import type { Obstacle } from '../../../src/types.ts';
import { roadsideStops } from '../../../src/data/wagonStops.ts';
import { roadHeight } from '../../../src/world/wagonRelief.ts';

test('the woodland animals move clear of the cart and return to cover without crossing a trunk', async t => {
  const vite = await createServer({
    configFile: false, server: { middlewareMode: true, ws: false, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true }, appType: 'custom',
  });
  try {
    const { Node } = await vite.ssrLoadModule('/src/engine/api/index.ts') as
      typeof import('../../../src/engine/api/index.ts');
    const { woodlandLife } = await vite.ssrLoadModule('/src/world/roadWildlife.ts') as
      typeof import('../../../src/world/roadWildlife.ts');
    const heard: number[] = [];
    const feet: Obstacle[] = [];
    const group = new Node(), steps = woodlandLife(group, feet, (_x, z) => heard.push(z));
    let made = steps.next();
    while (!made.done) made = steps.next();
    const animals = group.getObjectByName('Highwarden wildlife')!.children;
    assert.equal(animals.length, 5);
    const grazing = animals.find(animal => animal.name === 'Roe doe')!.children[0].rotation.x;
    const obstacles = [...roadTrees, ...roadBeacons, ...roadsideStops()];
    for (const animal of animals) {
      const { x, z } = animal.position;
      const before = heard.filter(at => at === z).length;
      const doe = animal.name === 'Roe doe', bird = animal.name === 'Woodland raven';
      const hero = { x: roadX(z), z }, far = { x: roadX(z + 14), z: z + 14 };
      let lift = 0, reach = 0, previous = animal.position.clone();
      for (let i = 0; i < 450; i++) {
        made.value(1 / 30, i / 30, far, i < 90 ? hero : undefined, roadHeight);
        const p = animal.position;
        assert.ok(animal.visible && p.distanceTo(previous) < 0.22, animal.name + ' jumped');
        previous.copy(p);
        assert.ok(Math.abs(p.x - roadX(p.z)) > 2.4 && p.y >= -1e-6);
        for (const o of obstacles) assert.ok(Math.hypot(p.x - o.x, p.z - o.z) > o.r + (bird ? 0.76 : 0.52));
        if (doe && i === 72) assert.ok(animal.children[0].rotation.x < grazing - 2);
        lift = Math.max(lift, p.y);
        reach = Math.max(reach, Math.abs(p.x - x));
      }
      if (!doe) assert.ok(reach > 2.45 && lift > (bird ? 1.6 : 0.12));
      assert.equal(heard.filter(at => at === z).length - before, bird ? 2 : 0);
      assert.ok(Math.abs(animal.position.x - x) < 1e-6 && Math.abs(animal.position.y) < 1e-6);
    }
    const update = made.value;
    const gate = animals.find(animal => animal.position.z === 16)!;
    const rabbit = animals.find(animal => animal.position.z === 60)!;
    const start = gate.position.x, burrow = rabbit.position.x;
    const far = { x: roadX(30), z: 30 };
    let tick = 0;
    function frames(n: number, hero: typeof far, team?: typeof far) {
      for (let frame = 0; frame < n; frame++) update(1 / 30, ++tick / 30, hero, team, roadHeight);
    }
    await t.test('the doe guards her footing and tracks the closest approach on either side', sub => {
      const doe = animals.find(animal => animal.name === 'Roe doe')!;
      const { x, z } = doe.position;
      const head = doe.children[0].children[0];
      const c = Math.cos(doe.rotation.y), s = Math.sin(doe.rotation.y);
      const at = (left: number, front: number) => ({ x: x + c * left + s * front, z: z - s * left + c * front });
      const blocked = (p: typeof far) => feet.some(o => Math.hypot(p.x - o.x, p.z - o.z) < o.r + 0.3);
      assert.ok(feet.length && feet.every(o => !o.moves && !o.aloft && o.h > 0.3));
      for (const p of feet) {
        const verge = p.x - roadX(p.z);
        assert.ok(verge - p.r > 2.4 && verge + p.r < 4.4, 'clear of the cart lane and the thickets');
        assert.equal(roadHeight(p.x, p.z), doe.position.y);
        assert.ok(obstacles.every(o => Math.hypot(p.x - o.x, p.z - o.z) > o.r + p.r + 1.5));
      }
      for (let k = -4; k <= 7; k++) {
        assert.ok(blocked(at(0, k / 10)), 'a foe could pass through her');
        for (const side of [-1, 1]) assert.ok(!blocked(at(side * 0.7, k / 10)));
      }
      for (const side of [-1, 1]) for (const front of [-0.28, 0.27]) {
        const hoof = at(side * 0.091, front + side * 0.04 + 0.014);
        assert.ok(feet.some(o => Math.hypot(hoof.x - o.x, hoof.z - o.z) < o.r));
        assert.equal(roadHeight(hoof.x, hoof.z), doe.position.y);
      }
      const left = at(2, 1), right = at(-1, 1);
      frames(60, left);
      assert.ok(head.rotation.y > 0.65);
      frames(60, left, right);
      assert.ok(head.rotation.y < -0.65);
      const bandit = { pos: right, alive: false };
      for (const alive of [false, true]) {
        bandit.alive = alive;
        for (let frame = 0; frame < 60; frame++) {
          const before = head.rotation.y;
          update(1 / 30, ++tick / 30, left, undefined, roadHeight, [bandit]);
          assert.ok(Math.abs(head.rotation.y - before) < 0.31);
        }
        assert.ok((alive ? -1 : 1) * head.rotation.y > 0.65);
      }
      sub.diagnostic(feet.length + ' circles at ' + x.toFixed(3) + ', ' + z);
    });
    await t.test('a squall keeps rabbits and birds in cover until the landing is quiet', async () => {
      const { weather } = await vite.ssrLoadModule('/src/game/weatherState.ts');
      const saved = weather.shelter, rain = weather.rain;
      const calls = () => heard.filter(at => at === 16).length, before = calls();
      const doe = animals.find(animal => animal.name === 'Roe doe')!;
      const head = doe.children[0].children[0];
      try {
        const blocked = { alive: true, pos: { x: burrow + 1.2, z: 60 } };
        const observer = { x: roadX(47), z: 47 };
        weather.shelter = true;
        weather.rain = 0.86;
        for (let i = 0; i < 90; i++) update(1 / 30, ++tick / 30, observer, undefined, roadHeight, [blocked]);
        assert.equal(rabbit.position.x, burrow, 'bound through a bandit');
        frames(30 * 12, observer);
        assert.ok(rabbit.position.x > burrow + 2.5, 'returned in the rain');
        assert.equal(calls() - before, 1, 'the raven waited for a player before seeking cover');
        assert.ok(gate.children[1].position.y < 0.155, 'the raven should crouch in the rain');
        assert.ok(rabbit.children[0].scale.y < 0.94, 'the rabbit should huddle');
        assert.ok(head.children[1].rotation.x < -0.8, 'the doe should turn her ears back');
        assert.ok(doe.children[0].rotation.x < 0.6, 'the doe should stop grazing');
        frames(30 * 16, far);
        assert.equal(calls() - before, 1);
        assert.ok(start - gate.position.x > 3);
        weather.shelter = false;
        weather.rain = 0;
        frames(30 * 7, far);
        assert.ok(start - gate.position.x > 3, 'left cover too early');
        frames(30 * 5, far);
        assert.equal(calls() - before, 2);
        assert.ok(Math.abs(start - gate.position.x) < 1e-5 && Math.abs(burrow - rabbit.position.x) < 1e-5);
      } finally {
        weather.shelter = saved;
        weather.rain = rain;
      }
    });
    await t.test('the raven stays in cover while a visitor or the wagon is near the landing', sub => {
      const calls = () => heard.filter(z => z === 16).length;
      const opposite = { x: start + 5.2, z: 16 };
      for (const wagon of [false, true]) {
        const before = calls();
        frames(30 * 36, wagon ? far : opposite, wagon ? opposite : undefined);
        const takeoffs = calls() - before;
        sub.diagnostic((wagon ? 'wagon' : 'visitor') + ', raven takeoffs in 36 seconds ' + takeoffs);
        assert.equal(takeoffs, 1);
        assert.ok(start - gate.position.x > 3);
        frames(30 * 14, far);
        assert.ok(Math.abs(gate.position.x - start) < 1e-5);
      }
    });
    await t.test('a rabbit does not bound through a hero standing between it and cover', sub => {
      const hero = { x: burrow + 1.6, z: 60 };
      let gap = Infinity;
      for (let frame = 0; frame < 3 * 30; frame++) {
        frames(1, hero);
        gap = Math.min(gap, Math.abs(rabbit.position.x - hero.x));
      }
      sub.diagnostic('closest rabbit to visitor ' + gap.toFixed(3) + ' m');
      assert.ok(gap > 0.55);
      frames(3 * 30, { x: roadX(60), z: 60 });
      assert.ok(rabbit.position.x - burrow > 2.5, 'did not flee once clear');
    });
    await t.test('the route resets after the traveller walks away, even beyond the animation range', sub => {
      const near = { x: roadX(60), z: 60 };
      frames(3 * 30, near);
      assert.ok(rabbit.position.x - burrow > 2.5);
      for (let frame = 0; frame < 30 * 15; frame++) {
        const z = 60 + Math.min(42, frame * 5 / 30);
        frames(1, { x: roadX(z), z });
      }
      const offset = rabbit.position.x - burrow;
      sub.diagnostic('rabbit still displaced after 15 seconds ' + offset.toFixed(3) + ' m');
      assert.ok(Math.abs(offset) < 1e-5);
      frames(3 * 30, near);
      assert.ok(rabbit.position.x - burrow > 2.5, 'second approach got no reaction');
    });
  } finally { await vite.close(); }
});
