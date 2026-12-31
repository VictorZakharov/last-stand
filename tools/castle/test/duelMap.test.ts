// Exercise the minimap's actual pooled markers. No canvas or GPU is needed
// to check who gets an arrow and whether their body gets a second dot.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'vite';

test('War Table opponents have one hostile arrow and partners keep their own colours', async t => {
  const stubs: Record<string, string> = {
    'core/mist': 'export const mistRim = []',
    'state': 'export const G = { arena: {} }',
    'ui/kit/panel': 'export class Panel { show(){} style(){} picture(){} } export const onAfterAtlas = () => {}',
    'ui/minimapHooks': 'export const VILLAGE_ARROW = 1',
    'ui/minimapHouses': 'export class MinimapHouses {}',
    'ui/overlay/atlas': 'export const TALLEST_SLOT = 1024',
    'ui/placeMinimap': 'export const onOtherFloor = () => true',
    'ui/placeWays': 'export class WayMarks {}',
  };
  const vite = await createServer({
    configFile: false, server: { middlewareMode: true, ws: false, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true }, appType: 'custom',
    plugins: [{
      name: 'duel-map',
      transform(_code, id) {
        const key = id.split('/src/')[1]?.replace(/\.ts$/, '');
        if (!key || key === 'game/duelSides' || key === 'ui/minimapGpu') return;
        return stubs[key] ?? 'export {}';
      },
    }],
  });
  t.after(() => vite.close());
  const { G } = await vite.ssrLoadModule('/src/state.ts');
  const { MinimapGpu } = await vite.ssrLoadModule('/src/ui/minimapGpu.ts');
  const map = new MinimapGpu({});
  const player = (slot: number, local = false) => ({
    slot, local, alive: true, facing: 0, pos: { x: slot, z: 0 }, obj: { position: {} },
  });
  const me = player(4, true), ally = player(2), one = player(7), two = player(1);
  const green = '#6dffb0', blue = '#6ab8ff', red = '#ff3a30', grey = '#56627a';
  G.player = me;
  const doubles = [[1, 0], [2, 1], [4, 1], [7, 0]];
  const singles = [[4, 0], [7, 1]];

  function arrows(inRun = true, indoors = false) {
    map.syncPlayers(inRun, indoors ? {} : null, 2, 0, 1, 100, 1, 0);
    return map.playerPool.slice(0, map.playerUsed).reverse().map((s: { color: string }) => s.color);
  }
  function dots() {
    map.syncEnemies(true, 2, 1, 100, 1, 0);
    return map.swarmDotShown ? map.prevDotCount : 0;
  }

  await t.test('doubles, a fall, and a new singles lineup on the same panels', () => {
    G.players = [me, one, ally, two];
    G.run = { duel: { practice: true, setup: { parts: doubles } } };
    assert.deepEqual(arrows(), [green, red, blue, red]);
    two.alive = false;
    assert.deepEqual(arrows(), [green, red, blue, grey]);
    G.players = [me, one];
    G.run.duel.setup.parts = singles;
    assert.deepEqual(arrows(), [green, red]);
  });

  await t.test('no duplicate dots for practice bodies, real foes still visible', () => {
    G.enemies = [one, two].map(p => ({ pos: p.pos, alive: true, standIn: true }));
    G.run = { duel: { practice: true, setup: { parts: doubles } } };
    assert.equal(dots(), 0);
    G.enemies.push({ alive: true, pos: { x: 0, z: 0 } });
    assert.equal(dots(), 1);
    G.run.duel.practice = false;
    assert.equal(dots(), 3);
  });

  await t.test('co-op, village and other floors retain the previous colours', () => {
    G.players = [me, one];
    G.run = { duel: { practice: false, setup: { parts: singles } } };
    assert.deepEqual(arrows(), [green, blue]);
    G.run = {};
    assert.deepEqual(arrows(), [green, blue]);
    G.run = null;
    assert.deepEqual(arrows(false), [green, blue]);
    assert.deepEqual(arrows(false, true), [green, '#3f6d99']);
  });
});
