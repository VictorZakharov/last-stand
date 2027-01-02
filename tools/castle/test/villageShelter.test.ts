import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'vite';

test('neighbours clear the stair walls, player and portico on both journeys', async ctx => {
  const vite = await createServer({
    configFile: false, server: { middlewareMode: true, ws: false, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true }, appType: 'custom',
  });
  try {
    const load = (name: string) => vite.ssrLoadModule('/src/' + name + '.ts');
    const { Vec3 } = await load('engine/api/index') as typeof import('../../../src/engine/api/index');
    const data = await load('data/village') as typeof import('../../../src/data/village');
    const { TERRACE: t, PORTICO: roof } = data;
    type Routes = typeof import('../../../src/world/villageFootway');
    const { hallWalk, inTheWay } = await load('world/villageFootway') as Routes;
    await ctx.test('rain and the return to work allow for a hero on either stair landing', sub => {
      const p = new Vec3();
      let waiting = 0;
      for (const side of [-1, 1]) {
        const { point, length, passage } = hallWalk(side);
        for (const [across, z] of [[1.64, t.stairFoot + 0.7], [0.83, t.front - 0.46]]) {
          const hero = { x: t.x + side * across, z };
          const lane = passage([hero]);
          function clearance(shift: number) {
            let nearest = Infinity;
            for (let at = 0; at <= length; at += 0.02) {
              point(at, p, shift);
              nearest = Math.min(nearest, Math.hypot(p.x - hero.x, p.z - hero.z));
            }
            return nearest;
          }
          const normal = clearance(0), gap = clearance(lane);
          sub.diagnostic('landing z=' + z + ', gap ' + normal.toFixed(3) + ' m, chosen ' + gap.toFixed(3) + ' m');
          assert.ok(normal < 0.88, 'the usual route already cleared the visitor');
          assert.ok(Math.max(clearance(-side * 0.95), clearance(side * 0.52)) > 0.92, 'no clear lane');
          if (gap <= 0.92) waiting++;
        }
      }
      assert.equal(waiting, 0, 'waiting at a landing with room to pass');
    });
    for (const height of [t.high, t.high - 0.48, 0]) {
      const from = new Vec3(t.x, height, t.front + 0.55), next = new Vec3(t.x, height, t.front);
      const player = { pos: next.clone().setY(0), obj: { position: next.clone() } };
      assert.ok(inTheWay(player, from, next), 'visitor missed at ' + height + ' m');
      assert.ok(!inTheWay(player, next, from), 'visitor behind blocked forward travel');
      player.obj.position.y = height + t.high;
      assert.ok(!inTheWay(player, from, next), 'visitor on another floor');
    }
    for (const side of [-1, 1]) {
      const { point, length, passage, advance } = hallWalk(side);
      const p = new Vec3(), next = new Vec3();
      assert.equal(passage([]), 0);
      let gap = Infinity;
      for (const across of [0, 0.67, 1.34, 1.8]) {
        for (const z of [-8.15, -9.4, -10.67]) {
          const hero = { x: t.x + side * across, z };
          const detour = passage([hero]);
          for (const direction of [1, -1]) {
            for (let i = 0; i <= 480; i++) {
              point(length * (direction > 0 ? i : 480 - i) / 480, p, detour);
              if (i < 478 && detour) {
                const step = 0.04 * direction;
                const at = length * (direction > 0 ? i : 480 - i) / 480;
                point(at + advance(at, detour, step, p), next, detour);
                const moved = Math.hypot(next.x - p.x, next.z - p.z);
                assert.ok(Math.abs(moved - 0.04) < 0.005, 'a 4 cm step moved ' + moved + ' m');
              }
              const distance = Math.hypot(p.x - hero.x, p.z - hero.z);
              gap = Math.min(gap, distance);
              assert.ok(distance > 0.88, 'blocked by the hero at ' + hero.x + ',' + hero.z);
              if (p.z < t.stairFoot && p.z > t.front) {
                assert.ok(Math.abs(p.x - t.x) < t.stairHalf - 0.4, 'walked into the parapet');
              }
              for (const x of roof.x) {
                assert.ok(Math.hypot(p.x - t.x - side * x, p.z - roof.z) > roof.radius + 0.44, 'column');
              }
              for (const prop of [data.CHEST, data.CHRONICLE]) {
                assert.ok(Math.hypot(p.x - prop.x, p.z - prop.z) > 1.1, 'chest or lectern');
              }
              if (i === 480 && direction > 0) {
                assert.equal(p.y, t.high);
                assert.ok(Math.abs(p.z - roof.z) < 0.2 && Math.abs(p.x - t.x - side * 4.45) < 0.05);
              }
            }
          }
        }
      }
      ctx.diagnostic((side < 0 ? 'West' : 'East') + ' nearest player ' + gap.toFixed(3) + ' m');
    }
  } finally {
    await vite.close();
  }
});
