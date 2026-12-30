// Sight lines through the smith's open workshop on the actual village plan.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import { Box3, Node, Vec3 } from '../../../src/engine/api/index.ts';
import { collectBehind } from '../../../src/world/behindWalls.ts';

// The village plan uses Vite's extensionless imports and place glob. Keep every house opaque.
registerHooks({
  resolve(specifier, context, next) {
    try {
      return next(specifier, context);
    } catch (error) {
      if (!specifier.startsWith('.')) throw error;
      return next(specifier + '.ts', context);
    }
  },
  load(url, context, next) {
    if (url.endsWith('/src/core/seeThrough.ts')) {
      return { shortCircuit: true, format: 'module', source: 'export const housesWhole = () => true;' };
    }
    const loaded = next(url, context);
    if (!url.endsWith('/src/data/village.ts')) return loaded;
    return { ...loaded, source: 'import.meta.glob = () => ({});\n' + loaded.source };
  },
});
const { COTTAGES } = await import('../../../src/data/village.ts');
const { FORGE } = await import('../../../src/data/forge.ts');
const { RUINS } = await import('../../../src/data/sunkenTrials.ts');
const { WAITS } = await import('../../../src/data/swordPickup.ts');
const { cottageSolids } = await import('../../../src/world/cottageSolids.ts');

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
