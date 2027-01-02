import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Color, Geometry, InstancedMesh, LitMaterial, Mat4, Node } from '../../../src/engine/api/index.ts';
import { ClusterRows, OUT_OF_SIGHT } from '../../../src/engine/clusterRows.ts';
import { BANK, WAGON_END } from '../../../src/data/wagon.ts';
import { roadTrees } from '../../../src/data/wagonWoods.ts';
import { freezeLocalTransforms } from '../../../src/world/propKit.ts';

test('the static road verge carries the ash trunks across the castle bridge with their roots', () => {
  const road = new Node(), verge = new Node();
  const trunks = new InstancedMesh(new Geometry(), new LitMaterial(), roadTrees.length);
  roadTrees.forEach(({ x, z }, i) => trunks.setMatrixAt(i, new Mat4().makeTranslation(x, 0, z)));
  verge.add(trunks);
  freezeLocalTransforms(verge);
  road.add(verge);
  assert.equal(trunks.matrixAutoUpdate, false);
  const rows = new ClusterRows();
  const uploads = [];
  const engine = { set_pulled_rows: (_, data) => uploads.push(data) };
  rows.sync(engine, 1, trunks);
  road.position.z = BANK - WAGON_END;
  road.updateMatrix();
  rows.sync(engine, 1, trunks);
  assert.equal(uploads.length, 2);
  roadTrees.forEach(({ z }, i) => {
    assert.ok(Math.abs(uploads[1][32 * i + 14] - (z + BANK - WAGON_END)) < 0.00003);
  });
  road.position.z = 0;
  road.updateMatrix();
  rows.sync(engine, 1, trunks);
  assert.deepEqual(uploads[2], uploads[0]);
});

test('clustered trees follow both gate crossings and stay resident until moved', () => {
  const group = new Node(), place = new Node();
  const trunks = new InstancedMesh(new Geometry(), new LitMaterial(), 2);
  group.add(place);
  place.add(trunks);
  trunks.setMatrixAt(0, new Mat4().makeTranslation(-5, 2, 8));
  trunks.setMatrixAt(1, new Mat4().makeTranslation(6, -2, 17));
  trunks.setColorAt(1, new Color(0.5, 0.75, 1));
  const uploads = [];
  const engine = {
    set_pulled_rows(id, data) {
      assert.equal(id, 42);
      uploads.push(data);
    },
  };
  const rows = new ClusterRows();
  const cut = () => rows.sync(engine, 42, trunks);
  cut();
  group.position.set(21, 0, -140);
  cut();
  group.updateMatrix();
  cut();
  assert.equal(uploads.length, 2);
  assert.deepEqual(Array.from(uploads[1].slice(12, 16)), [16, 2, -132, 1]);
  assert.deepEqual(Array.from(uploads[1].slice(44, 52)), [27, -2, -123, 1, 0.5, 0.75, 1, 1]);
  group.position.set(0, 0, 0);
  cut();
  assert.deepEqual(uploads[2], uploads[0]);
  assert.equal(OUT_OF_SIGHT[13], -100000);
  rows.invalidate();
  cut();
  cut();
  assert.equal(uploads.length, 4);
  assert.deepEqual(uploads[3], uploads[0]);
  trunks.count = 1;
  cut();
  assert.deepEqual(uploads[4], uploads[0].slice(0, 32));
});
