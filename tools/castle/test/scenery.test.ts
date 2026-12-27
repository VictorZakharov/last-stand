import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Attribute, Geometry, LitMaterial, Mat4, Mesh, Node, Vec3 } from '../../../src/engine/api/index.ts';
import { flatten, restore } from '../../../src/world/castle/sceneryData.ts';
import type { CastleMats } from '../../../src/world/castle/mats.ts';

test('castle batches preserve the same wall for drawing, clipping, climbing and collisions', () => {
  const group = new Node(), wall = new Node();
  wall.rotation.y = Math.PI;
  wall.userData.posts = [new Vec3(1, 2, 3)];
  group.add(wall);
  const geometry = new Geometry();
  geometry.setAttribute('position', new Attribute(new Float32Array([0, 0, 0, 1, 0, 0, 1, 1, 0]), 3));
  geometry.setIndex([0, 1, 2]);
  const token = new LitMaterial({ userData: { slot: 'iron' } });
  const gate = new Mesh(geometry, token);
  wall.add(gate);
  const { value, transfer } = flatten({
    group, stretches: [{ node: wall, frame: { x: 1, z: 2, turn: Math.PI } }],
    cuts: [{ node: gate, name: 'gate', on: wall, top: 5, outline: [[0, 0], [1, 0], [1, 1]] }],
    solids: [{ geometry, at: new Mat4().makeTranslation(1, 2, 3), name: 'gate' }],
    fountain: { basin: geometry, tiers: geometry.clone().translate(0, 2, 0) },
    obstacles: [{ x: 1, z: 2, r: 3, h: 4 }], perches: [new Vec3(2, 4, 6)],
  });
  assert.equal(transfer.length, 1);
  const kept = structuredClone(value);
  const iron = new LitMaterial();
  for (const batch of [structuredClone(value, { transfer }), kept]) {
    const steps = restore(batch, { iron } as CastleMats);
    let next = steps.next();
    while (!next.done) next = steps.next();
    const pieces = next.value;
    const parent = pieces.group.children[0], mesh = parent.children[0] as Mesh;
    assert.equal(parent, pieces.stretches[0].node);
    assert.equal(parent, pieces.cuts[0].on);
    assert.equal(mesh, pieces.cuts[0].node);
    assert.equal(mesh.material, iron);
    assert.equal(mesh.geometry, pieces.solids[0].geometry);
    assert.equal(pieces.fountain?.basin, mesh.geometry);
    assert.equal(pieces.fountain?.tiers.attributes.position.getY(0), 2);
    assert.equal(pieces.fountain?.tiers.attributes.position.array.buffer, batch.buffer);
    assert.deepEqual([...mesh.geometry.index!.array], [0, 1, 2]);
    const position = mesh.geometry.getAttribute('position')!.array;
    assert.equal(position.buffer, mesh.geometry.index!.array.buffer);
    assert.deepEqual([...position], [0, 0, 0, 1, 0, 0, 1, 1, 0]);
    assert.deepEqual(pieces.solids[0].at.elements.slice(12, 15), [1, 2, 3]);
    assert.equal(parent.rotation.y, Math.PI);
    assert.equal(parent.userData.posts[0].distanceTo(new Vec3(1, 2, 3)), 0);
    assert.deepEqual(pieces.perches[0].toArray(), [2, 4, 6]);
    assert.deepEqual(pieces.obstacles, kept.obstacles);
  }
});
