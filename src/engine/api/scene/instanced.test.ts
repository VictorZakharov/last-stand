import assert from 'node:assert/strict';
import { test } from 'node:test';
import { takeChanged } from '../changes.ts';
import { Geometry, InstancedAttribute } from '../geometry/index.ts';
import { LitMaterial } from '../material/index.ts';
import { InstancedMesh } from './instanced.ts';
import { UseWatch } from '../../pkg/runtime/useWatch.ts';

test('instances follow shared buffers, replacements, tint removal and crossing zero', () => {
  const a = new InstancedMesh(new Geometry(), new LitMaterial(), 2);
  const b = a.clone();
  b.instanceMatrix = a.instanceMatrix;
  const watch = new UseWatch<InstancedMesh, InstancedAttribute>({
    polled: () => false, partsOf: m => m.instanceColor ? [m.instanceMatrix, m.instanceColor] : [m.instanceMatrix],
  });
  watch.add(a);
  watch.add(b);
  const visit = () => [...watch.toVisit(takeChanged())];
  visit();
  assert.deepEqual(visit(), []);
  a.instanceMatrix.needsUpdate = true;
  assert.deepEqual(visit(), [a, b]);
  b.instanceMatrix = new InstancedAttribute(new Float32Array(32), 16);
  assert.deepEqual(visit(), [b]);
  a.instanceMatrix.needsUpdate = true;
  assert.deepEqual(visit(), [a]);
  const tint = new InstancedAttribute(new Float32Array(6), 3);
  b.instanceColor = tint;
  assert.deepEqual(visit(), [b]);
  tint.needsUpdate = true;
  assert.deepEqual(visit(), [b]);
  b.instanceColor = null;
  assert.deepEqual(visit(), [b]);
  tint.needsUpdate = true;
  assert.deepEqual(visit(), []);
  for (const count of [0, 1, 2]) {
    b.count = count;
    assert.deepEqual(visit(), [b]);
    b.count = count;
    assert.deepEqual(visit(), []);
  }
});
