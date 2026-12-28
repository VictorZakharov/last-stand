import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Attribute, DoubleSide, Geometry, InstancedMesh, LitMaterial, Mat4, Mesh, Node,
  Vec3 } from '../../../src/engine/api/index.ts';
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
  const caster = new Mesh(geometry, new LitMaterial({ side: DoubleSide }));
  caster.userData.bakedCaster = true;
  caster.visible = false;
  caster.castShadow = true;
  caster.matrixAutoUpdate = false;
  caster.matrix.makeTranslation(3, 2, 1);
  group.add(caster);
  const { value, transfer } = flatten({
    group, stretches: [{ node: wall, frame: { x: 1, z: 2, turn: Math.PI } }],
    stairs: [{ upper: gate, shell: wall }],
    keep: wall,
    cuts: [{ node: gate, name: 'gate', on: wall, top: 5, outline: [[0, 0], [1, 0], [1, 1]] }],
    solids: [{ geometry, at: new Mat4().makeTranslation(1, 2, 3), name: 'gate', turret: 3 }],
    fountain: { basin: geometry, tiers: geometry.clone().translate(0, 2, 0) },
    land: {
      trees: [{ x: 10, y: 4, z: 75, turn: 1, high: 6, fir: true, kind: 1, tone: 0.25 }],
      rocks: [{ mine: [{ x: 5, y: -2, z: 48, wide: 1, high: 2, deep: 1, turn: 0, tip: 0.1 }],
        coarse: geometry, fine: geometry.clone().translate(0, 0, 3) }],
    },
    obstacles: [{ x: 1, z: 2, r: 3, h: 4 }], perches: [new Vec3(2, 4, 6)],
  });
  assert.equal(transfer.length, 1);
  const kept = structuredClone(value);
  const iron = new LitMaterial();
  const wrong = new LitMaterial({ side: DoubleSide });
  assert.throws(() => [...restore(kept, { iron: wrong } as CastleMats)], /face direction/);
  for (const batch of [structuredClone(value, { transfer }), kept]) {
    const steps = restore(batch, { iron } as CastleMats, (side, shadowSide) => new LitMaterial({ side, shadowSide }));
    let next = steps.next();
    while (!next.done) next = steps.next();
    const pieces = next.value;
    const parent = pieces.group.children[0], mesh = parent.children[0] as Mesh;
    const shadow = pieces.casters![0];
    assert.equal(shadow, pieces.group.children[1]);
    assert.equal(shadow.visible, false);
    assert.equal(shadow.castShadow, true);
    assert.equal(shadow.userData.noBake, true);
    assert.equal(shadow.matrixAutoUpdate, false);
    assert.deepEqual(shadow.matrix.elements.slice(12, 15), [3, 2, 1]);
    assert.equal((shadow.material as LitMaterial).side, DoubleSide);
    assert.equal(parent, pieces.stretches[0].node);
    assert.equal(parent, pieces.stairs![0].shell);
    assert.equal(parent, pieces.keep);
    assert.equal(mesh, pieces.stairs![0].upper);
    assert.equal(parent, pieces.cuts[0].on);
    assert.equal(mesh, pieces.cuts[0].node);
    assert.equal(mesh.material, iron);
    assert.deepEqual(mesh.geometry.boundingBox!.max.toArray(), [1, 1, 0]);
    assert.deepEqual(mesh.geometry.boundingSphere!.center.toArray(), [0.5, 0.5, 0]);
    assert.equal(mesh.geometry, pieces.solids[0].geometry);
    assert.equal(pieces.solids[0].turret, 3);
    assert.equal(pieces.fountain?.basin, mesh.geometry);
    assert.equal(pieces.fountain?.tiers.attributes.position.getY(0), 2);
    assert.equal(pieces.fountain?.tiers.attributes.position.array.buffer, batch.buffer);
    assert.deepEqual(pieces.land?.trees, kept.land?.trees);
    assert.deepEqual(pieces.land?.rocks[0].mine, kept.land?.rocks[0].mine);
    assert.equal(pieces.land?.rocks[0].coarse, mesh.geometry);
    assert.equal(pieces.land?.rocks[0].fine.attributes.position.getZ(0), 3);
    assert.equal(pieces.land?.rocks[0].fine.attributes.position.array.buffer, batch.buffer);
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

test('the static castle cache rejects grass with instance placements', () => {
  const group = new Node();
  group.add(new InstancedMesh(new Geometry(), new LitMaterial({ userData: { slot: 'iron' } }), 1));
  assert.throws(() => flatten({ group, stretches: [], cuts: [], solids: [], perches: [], obstacles: [] }), /placement/);
});
