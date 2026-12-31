import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'vite';
import { GATE, WALLS } from '../../../src/data/castlePlan.ts';
import { QUICK, stepVelocity, WEIGHTY } from '../../../src/entities/movement.ts';
import { DELIVERY, freightAt, openGate } from '../../../src/world/castle/freightRoute.ts';
import { besideGate, gateView, onGatehouse } from '../../../src/world/castle/gateView.ts';

test('the gatehouse cut takes both drum archers with their floor', () => {
  assert.ok(onGatehouse(GATE.x, GATE.z + 2.6));
  for (const side of [-1, 1]) {
    assert.ok(onGatehouse(GATE.x + side * GATE.drum.apart, GATE.drum.z + 1.1));
    assert.ok(!onGatehouse(GATE.x + side * (GATE.drum.apart + GATE.drum.r + 1), GATE.drum.z));
  }
});

test('the watch loses the cart when it passes beneath the gatehouse', async t => {
  const vite = await createServer({
    configFile: false, server: { middlewareMode: true, ws: false, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true }, appType: 'custom',
    plugins: [{
      name: 'gate-sight',
      transform(_, id) {
        if (id.endsWith('/castle/wardTalk.ts') || id.endsWith('/castle/visitor.ts')
          || id.endsWith('/world/rooms.ts')) return 'export const visitor=null, wardTalk=null, keepApart=null';
      },
    }],
  });
  t.after(() => vite.close());
  const { passingLoad, WATCHMAN } = await vite.ssrLoadModule('/src/world/castle/passWatch.ts');
  const { Node, Vec3 } = await vite.ssrLoadModule('/src/engine/api/index.ts');
  const root = new Node(), eye = new Vec3();
  let hidden = 0, falseLooks = 0, bridge = 0, visible = 0;
  let first = Infinity, last = -Infinity, under = Infinity;
  for (let i = -30 * 20; i <= 30 * 12; i++) {
    const time = DELIVERY.admitted + i / 30;
    const { ax, az } = freightAt(time);
    root.position.set(GATE.x, WALLS.top, GATE.z + 2.6);
    root.rotation.y = 0;
    const look = passingLoad(time, { root }, eye);
    if (onGatehouse(ax, az)) {
      under = Math.min(under, time);
      hidden++;
      if (look) falseLooks++;
      for (const side of [-1, 1]) {
        root.position.set(GATE.x + side * GATE.drum.apart, WALLS.top, GATE.drum.z + 1.1);
        root.rotation.y = side * 0.4;
        assert.equal(passingLoad(time, { root }, eye), null, 'drum archer follows cart through floor');
      }
    } else if (look) {
      visible++;
      first = Math.min(first, time);
      last = Math.max(last, time);
    }
    root.position.set(WATCHMAN.x, 0, WATCHMAN.z);
    root.rotation.y = -1.07;
    if (passingLoad(time, { root }, eye)) bridge++;
  }
  t.diagnostic(falseLooks + '/' + hidden + ' hidden looks, clear bridge ' + visible + ', watchman ' + bridge);
  t.diagnostic('roof sight ' + first.toFixed(2) + ' to ' + last.toFixed(2) + ' s, under arch ' + under.toFixed(2));
  assert.ok(visible > 0 && bridge > 0 && hidden > 0);
  assert.ok(last < under, 'the near stone lip hides the load before it enters the arch');
  assert.equal(falseLooks, 0);
});

test('the gate camera and escort pass beneath raised bars without touching the cart or jamb', async t => {
  const vite = await createServer({
    configFile: false, server: { middlewareMode: true, ws: false, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true }, appType: 'custom',
  });
  t.after(() => vite.close());
  type WalkModule = typeof import('../../../src/game/wagonWalk');
  const { WagonWalk } = await vite.ssrLoadModule('/src/game/wagonWalk.ts') as WalkModule;
  assert.ok(!besideGate(GATE.x, 35));
  assert.ok(!besideGate(GATE.x + 1.2, 40));
  for (const fps of [24, 30, 60]) for (const footing of [QUICK, WEIGHTY]) {
    const pos = { x: GATE.x + 1.26, z: 35 }, vel = { x: 0, z: 0 };
    assert.ok(besideGate(pos.x, pos.z));
    const walker = new WagonWalk({ pos, facing: Math.PI }, GATE.x);
    let front = 0, back = 0;
    for (let i = 0; i / fps < 12.1; ++i) {
      const time = DELIVERY.admitted - 1.6 + i / fps;
      const axle = freightAt(time);
      const view = gateView(time, axle.az);
      if (view.behind) back++;
      else front++;
      walker.bridge(1 / fps, GATE.x - 0.11, axle.az, i / fps);
      stepVelocity(vel, walker.step, 1 / fps, footing);
      pos.x += vel.x / fps;
      pos.z += vel.z / fps;
      assert.ok(Math.abs(view.x - GATE.x) < 1.4 && view.y < 2.3);
      assert.ok(Math.abs(view.z - axle.az) > 3);
      assert.ok(pos.x - axle.ax > 1.03 && pos.x - GATE.x < 1.52);
      if (Math.abs(pos.z - 28.85) < 0.7 || Math.abs(view.z - 28.85) < 0.7) assert.equal(openGate(time), 1);
    }
    assert.ok(front > fps && back > fps);
    assert.ok(pos.z < GATE.z - 3 && Math.hypot(pos.x - 6.12, pos.z - 18.6) < 6, 'outside thanks scene ' + pos.z);
  }
});
