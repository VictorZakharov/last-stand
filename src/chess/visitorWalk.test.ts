import assert from 'node:assert/strict';
import { test } from 'node:test';
import { VisitorWalk } from './visitorWalk.ts';

test('a paused visitor holds the last stride without changing route or producing NaN', () => {
  const walk = new VisitorWalk(0), at = { x: 0, z: 0 };
  const route: [number, number][] = [[0, 3]];
  assert.equal(walk.step(at, route, 0, false), 0);
  const pace = walk.step(at, route, 1 / 30, false);
  const before = { ...at };
  assert.equal(walk.step(at, route, 0, false), pace);
  assert.deepEqual(at, before);
  assert.deepEqual(route, [[0, 3]]);
});

for (const hz of [15, 30, 60, 120]) {
  const dt = 1 / hz;
  test('a cancelled chess invitation never sends a villager backwards at ' + hz + ' Hz', () => {
    const walk = new VisitorWalk(0), at = { x: 0, z: 0 };
    const route: [number, number][] = [[0, 3]];
    for (let i = 0; i < hz; i++) walk.step(at, route, dt, false);
    assert.ok(at.z > 0.65);
    route[0] = [0, 0];
    for (let i = 0; i < 5 * hz && route.length; i++) {
      const z = at.z;
      const speed = walk.step(at, route, dt, true);
      assert.ok((at.z - z) * Math.cos(walk.heading) >= -1e-8, 'backwards at ' + speed + ' m/s');
      assert.ok(speed <= 1.05);
    }
    assert.equal(route.length, 0);
    assert.ok(at.z < 0.012);
  });

  test('a turn on the way to the chessboard keeps the stride through the corner at ' + hz + ' Hz', () => {
    const walk = new VisitorWalk(0), at = { x: 0, z: 0 };
    const route: [number, number][] = [[0, 1.5], [2, 1.5]];
    let bent = false;
    for (let i = 0; i < 6 * hz && route.length; i++) {
      const { x, z } = at;
      const speed = walk.step(at, route, dt, false);
      const dx = at.x - x, dz = at.z - z;
      if (at.z > 1.3 && at.x < 0.2) {
        assert.ok(speed > 0.12 && Math.hypot(dx, dz) > dt * 0.1, 'planted at ' + [at.x, at.z]);
        if (at.z < 1.5 && walk.heading > 0.15) bent = true;
      }
      assert.ok(speed <= 1.26 + 1e-8);
    }
    assert.ok(bent && !route.length);
    assert.ok(Math.hypot(at.x - 2, at.z - 1.5) < 0.012);
  });

  test('a tight switchback past a stool cannot trap a villager at ' + hz + ' Hz', () => {
    const walk = new VisitorWalk(0), at = { x: 0, z: 0 };
    const route: [number, number][] = [[0, 0.45], [0, 0.45], [0.32, -1]];
    for (let i = 0; i < 7 * hz && route.length; i++) {
      const { x, z } = at;
      walk.step(at, route, dt, false);
      assert.ok((at.x - x) * Math.sin(walk.heading) + (at.z - z) * Math.cos(walk.heading) >= -1e-8);
    }
    assert.equal(route.length, 0);
    assert.deepEqual(at, { x: 0.32, z: -1 });
  });
}
