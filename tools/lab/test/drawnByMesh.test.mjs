// What the scene holds to draw, mesh by mesh (page/drawnByMesh.ts): read before and after the village's census, and
// what changed between, named.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drawnApart, drawnByMesh } from '../page/drawnByMesh.ts';

/** A node as the scene's, a mesh where `geometry` is given. */
function node(name, parent = null, mesh = null) {
  const made = { name, visible: true, parent, children: [], userData: {}, layers: { mask: 1 }, ...(mesh ?? {}) };
  if (mesh) made.isMesh = true;
  parent?.children.push(made);
  return made;
}

/** A geometry of `triangles` triangles, indexed. */
const geometry = triangles => ({
  index: { count: triangles * 3 },
  attributes: { position: { count: triangles * 3 } },
});

function scene() {
  const world = node('world');
  const village = node('village', world);
  const roof = node('roof', village, { geometry: geometry(100), castShadow: true });
  const grass = node('meadow grass 1', village, {
    geometry: { ...geometry(2), isInstancedGeometry: true, instanceCount: 50 },
  });
  const trees = node('trees', village, { geometry: geometry(10), isInstancedMesh: true, count: 4 });
  const arms = node('arms', world, { geometry: geometry(7), layers: { mask: 2 } });
  return { world, village, roof, grass, trees, arms };
}

test("a mesh's triangles count its instances and its draw range; one hidden or on another layer is not read", () => {
  const { world, village, roof, grass, trees, arms } = scene();
  const read = drawnByMesh(world, 1);
  assert.equal(read.get(roof).triangles, 100);
  assert.equal(read.get(grass).triangles, 100);
  assert.equal(read.get(trees).triangles, 40);
  assert.equal(read.has(arms), false);
  roof.geometry.drawRange = { count: 30 };
  assert.equal(drawnByMesh(world, 1).get(roof).triangles, 10);
  village.visible = false;
  assert.equal(drawnByMesh(world, 1).size, 0);
});

test('nothing changed, nothing is named', () => {
  const { world } = scene();
  assert.deepEqual(drawnApart(drawnByMesh(world, 1), drawnByMesh(world, 1)), []);
});

test('what changed is named, the most triangles moved first, one name and change summed', () => {
  const { world, village, roof, grass, trees } = scene();
  const twin = node('trees', village, { geometry: geometry(10), isInstancedMesh: true, count: 4 });
  const before = drawnByMesh(world, 1);
  grass.geometry.instanceCount = 80;
  roof.castShadow = false;
  trees.count = 6;
  twin.count = 6;
  node('hero ranger as one', world, { geometry: geometry(5) });
  const after = drawnByMesh(world, 1);
  assert.deepEqual(drawnApart(before, after), [
    '    -100 triangles: roof: no longer casts a shadow',
    '    +60 triangles: meadow grass 1: triangles 100 to 160',
    '    +40 triangles: trees: triangles 40 to 60 (2 meshes)',
    '    +5 triangles: hero ranger as one: shown since',
  ]);
  village.visible = false;
  assert.deepEqual(drawnApart(after, drawnByMesh(world, 1), 2), [
    '    -160 triangles: meadow grass 1: hidden or gone since',
    '    -120 triangles: trees: hidden or gone since (2 meshes)',
    '    and 1 more',
  ]);
});
