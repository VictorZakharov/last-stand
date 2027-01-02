import assert from 'node:assert/strict';
import test from 'node:test';
import { trails, gap } from '../../../src/data/forestTrails.ts';
import { roadX, roadClearance } from '../../../src/data/wagon.ts';
import { roadBeacons, roadTrees } from '../../../src/data/wagonWoods.ts';
import { defendDen } from '../../../src/data/wolfTerritory.ts';
import { AID_TIME, RoadsideCare, patientFootprint } from '../../../src/game/forestCare.ts';
import type { Obstacle } from '../../../src/types';

test('each woodland clue and footprint leads to an accessible forest site', t => {
  const trunks = [...roadBeacons, ...roadTrees];
  assert.ok(trails.length > 1);
  for (const { wolf, traveller } of trails) {
    t.diagnostic('Wolf ' + wolf.home.x.toFixed(2) + ',' + wolf.home.z +
      ' and carter ' + traveller.home.x.toFixed(2) + ',' + traveller.home.z);
    assert.ok(gap(wolf.home, traveller.home) > 20);
    for (const { points } of [wolf, traveller]) {
      for (const [index, a] of points.entries()) {
        const b = points[index + 1] ?? a;
        for (let k = 0; k <= 32; k++) {
          const p = { x: a.x + (b.x - a.x) * k / 32, z: a.z + (b.z - a.z) * k / 32 };
          assert.ok(roadClearance(p.x, p.z) > 0.9);
          assert.ok(trunks.every(t => gap(t, p) > t.r + 0.69), 'trail crosses a trunk');
        }
      }
    }
  }
});

test('only the active patient, luggage and wheel obstruct the road and give way after either exit', () => {
  const fixed = { x: 0, z: 0, r: 0.25, h: 1 };
  const stops: Obstacle[] = [fixed];
  for (const { traveller: { home, side } } of trails) {
    const leave = patientFootprint(stops, home, side);
    const blocked = (x: number, z: number) => stops.some(o => gap(o, { x, z }) < o.r + 0.45);
    for (const [left, front] of [[0, 0], [0.5, -0.14], [0.2, 0.68], [-0.36, -0.31]]) {
      assert.ok(blocked(home.x - side * front, home.z + side * left));
    }
    assert.ok(!blocked(home.x - side * 1.57, home.z), 'no standing room for aid');
    assert.ok(!blocked(roadX(home.z), home.z));
    assert.ok(stops.slice(1).every(o => o.moves && o.aloft === false));
    leave();
    leave();
    assert.deepEqual(stops, [fixed]);
  }
});

test('aid takes time, stops on danger or leaving and pays once only', () => {
  for (const hz of [20, 30, 60, 120]) {
    const task = new RoadsideCare();
    const home = { x: 0, z: 0 }, close = { x: 0, z: 1.62 }, far = { x: 0, z: 3.1 };
    assert.ok(!task.start(far, home));
    for (const unsafe of [true, false]) {
      assert.ok(task.start(close, home));
      assert.ok(!task.start(close, home));
      assert.ok(!task.step(AID_TIME / 2, close, home, true));
      assert.equal(task.progress, 0.5);
      assert.ok(!task.step(AID_TIME, unsafe ? close : far, home, !unsafe));
      assert.equal(task.progress, 0);
    }
    assert.ok(task.start(close, home));
    let rewards = 0;
    for (let i = 1; i <= 4 * hz; i++) {
      if (task.step(1 / hz, close, home, true)) {
        assert.ok(Math.abs(i / hz - AID_TIME) <= 1 / hz + 1e-6);
        rewards++;
      }
    }
    assert.equal(rewards, 1);
    assert.ok(!task.start(close, home));
  }
});

test('a wolf ignores ordinary road traffic, defends its own verge and abandons a long chase', () => {
  for (const { wolf: { home, side } } of trails) {
    const den = { denX: home.x, denZ: home.z };
    for (let z = 0; z <= 140; z += 0.125) {
      for (const offset of [-2.1, 0, 2.1]) {
        assert.ok(!defendDen(den, home, { x: roadX(z) + offset, z }, false, 1 / 60));
      }
    }
    const near = { x: home.x - side * 3.2, z: home.z };
    const road = { x: roadX(home.z), z: home.z };
    assert.ok(defendDen(den, home, near, false, 1 / 60));
    assert.ok(!defendDen(den, home, road, false, 1 / 60));
    assert.ok(defendDen(den, home, road, true, 1 / 60));
    assert.ok(!defendDen(den, home, road, false, 5.1));
    assert.ok(!defendDen(den, home, { ...home, z: home.z + 14 }, true, 1 / 60));
  }
});
