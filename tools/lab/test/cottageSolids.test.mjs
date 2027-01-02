// Sight lines through the smith's open workshop on the actual village plan.
import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { createServer } from 'vite';

// The river's height is read from the live village plan, including the house and place globs.
// Build the same graph as the game, keeping every house opaque for the sight-line test.
const vite = await createServer({
  configFile: false, server: { middlewareMode: true, ws: false, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true }, appType: 'custom',
  plugins: [{
    name: 'opaque-houses',
    load(id) {
      if (id.endsWith('/core/seeThrough.ts')) return 'export const housesWhole = () => true;';
    },
  }],
});
after(() => vite.close());
const load = path => vite.ssrLoadModule('/src/' + path + '.ts');
const { Box3, Node, Vec3 } = await load('engine/api/index');
const { collectBehind } = await load('world/behindWalls');
const { COTTAGES } = await load('data/village');
const { FORGE } = await load('data/forge');
const { RUINS } = await load('data/sunkenTrials');
const { WAITS } = await load('data/swordPickup');
const { cottageSolids } = await load('world/cottageSolids');

// A point on the laden cart between the back of the shafts and its tailboard.
const cart = { x: WAITS.x - 1.6 * Math.sin(WAITS.yaw), z: WAITS.z - 1.6 * Math.cos(WAITS.yaw) };
for (const [name, target] of [['the Trials ruins', RUINS], ['the waiting donkey', WAITS], ['its cart', cart]]) {
  test('walking past the open forge never hides ' + name + ' behind invisible walls', () => {
    const direction = new Vec3(FORGE.x - target.x, 0, FORGE.z - target.z).normalize();
    const center = new Vec3(target.x, 1, target.z);
    const box = new Box3(center.clone().addScalar(-0.5), center.clone().addScalar(0.5));
    const parts = [{ part: new Node(), box, triangles: 1000, kept: false, under: 0 }];
    const solids = cottageSolids();
    for (let i = 0; i <= 50; i++) {
      const eye = new Vec3(FORGE.x, 1.65, FORGE.z).addScaledVector(direction, i / 10);
      const hidden = new Set();
      for (const solid of solids) collectBehind(solid, eye, parts, hidden);
      assert.equal(hidden.size, 0, 'camera ' + i / 10 + ' m from the forge centre');
    }
  });
}

test('every closed cottage still hides what stands behind it', () => {
  const solids = cottageSolids();
  for (const { x, z, open } of COTTAGES) {
    const center = new Vec3(x, 1, z);
    const inside = solids.some(({ faces }) => faces.every(face => face.distanceToPoint(center) < 0));
    assert.equal(inside, !open);
  }
});
