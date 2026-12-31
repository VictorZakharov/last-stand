import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'vite';
import { keepOnRoad, roadX } from '../../../src/data/wagon.ts';
import { CROFT, ELDER } from '../../../src/data/wagonStops.ts';
import { croftGrove, roadTrees } from '../../../src/data/wagonWoods.ts';

test('the cottage and its approach keep a gap between crowns from both bends', () => {
  assert.ok(croftGrove(ELDER.x, ELDER.z));
  assert.ok(!croftGrove(CROFT.x, CROFT.z + 16));
  assert.ok(roadTrees.length > 115, 'the woodland outside the clearing still stands');
  for (const side of [-1, 1]) {
    const z = CROFT.z + side * 9;
    const x = roadX(z);
    for (let step = 0; step <= 32; step++) {
      const t = step / 32;
      const px = x + t * (ELDER.x - x), pz = z + t * (ELDER.z - z);
      for (const tree of roadTrees) {
        assert.ok(Math.hypot(tree.x - px, tree.z - pz) > 3.3, 'canopy across the porch view');
      }
    }
  }
});

test('first walk tests the lane near the click without scanning the whole 294 m square', async ctx => {
  const vite = await createServer({
    configFile: false, server: { middlewareMode: true, ws: false, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true }, appType: 'custom',
    // A click uses navigation's straight-line test, never its prop-breaking effects.
    plugins: [{
      name: 'road-without-breakables',
      load(id) {
        if (id.endsWith('/world/destructible.ts')) return 'export const state = {rev: 0}, TRAMPLES_FROM = Infinity';
      },
    }],
  });
  try {
    const { G } = await vite.ssrLoadModule('/src/state.ts');
    const { wayTo } = await vite.ssrLoadModule('/src/world/walkPath.ts');
    let calls = 0;
    G.arena = {
      room: 'wagon', obstacles: roadTrees.map(tree => ({ ...tree, h: 3.4 })),
      wall: {
        most: 147,
        standsIn(x: number, z: number, radius: number, tolerance: number) {
          calls++;
          const p = { x, z };
          keepOnRoad(p, radius);
          return Math.hypot(x - p.x, z - p.z) < tolerance;
        },
      },
    };
    assert.ok(wayTo(roadX(110), 110, roadX(102), 102, 0.38, 0).found);
    ctx.diagnostic(calls + ' wall checks on first walk');
    assert.ok(calls > 0 && calls < 1000);
    assert.ok(!wayTo(roadX(110), 110, 64, 104, 0.38, 0).found, 'off-road target past the verge');
  } finally {
    await vite.close();
  }
});
