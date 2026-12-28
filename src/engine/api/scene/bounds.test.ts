// Compare doorway boxes with a reference walk over individual vertices, including an off-axis parent.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Attribute, Geometry } from '../geometry/index.ts';
import { Box3, Vec3 } from '../math/index.ts';
import { boundsOf, growByNode } from './bounds.ts';
import { Mesh } from './mesh.ts';
import { Node } from './node.ts';

test('precise bounds use the current vertices through reflections, rotation and shear', () => {
  const root = new Node();
  const mesh = new Mesh();
  const positions = new Attribute(new Float32Array([1, 3, -4, 6, 0, -5, -2, -1, 7, -2, 3, 1]), 3);
  mesh.geometry.setAttribute('position', positions);
  mesh.geometry.computeBoundingBox();
  positions.setX(2, -8);
  mesh.position.set(7, 1, 2);
  root.scale.set(-2, 3, 0.25);
  root.add(mesh);
  for (const turn of [0, 0.27]) {
    mesh.rotation.set(turn, -turn, 2 * turn);
    const expected = new Box3();
    for (let i = 0; i < positions.count; i++) {
      expected.expandByPoint(new Vec3().fromBufferAttribute(positions, i).applyMatrix4(mesh.matrixWorld));
    }
    assert.deepEqual(boundsOf(root, new Box3(), true), expected);
    const seed = new Vec3(99, 100, -42);
    const partial = new Box3().expandByPoint(seed);
    assert.deepEqual(growByNode(partial, root, true), expected.expandByPoint(seed));
  }
});

test('empty packed positions and normalized attributes retain the precise bounds contract', () => {
  const geometry = new Geometry();
  const mesh = new Mesh(geometry);
  geometry.setAttribute('position', new Attribute(new Float32Array(0), 3));
  assert.ok(boundsOf(mesh, new Box3(), true).isEmpty());
  geometry.setAttribute('position', new Attribute(new Int8Array([-127, 0, 127]), 3, true));
  assert.deepEqual(boundsOf(mesh, new Box3(), true).min.toArray(), [-1, 0, 1]);
});
