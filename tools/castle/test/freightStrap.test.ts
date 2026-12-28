import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Attribute, Bone, Geometry, Skeleton, SkinnedMesh, Vec3 } from '../../../src/engine/api/index.ts';
import { tugFit } from '../../../src/entities/models/donkeyHitch.ts';
import { CART_TUGS, keeperArc, keeperEnd, saddlePoint } from '../../../src/world/castle/freightStrap.ts';

test('the wider provision cart cannot reuse the smith’s narrower cached leather eyes', () => {
  const village = tugFit();
  assert.deepEqual(village, { x: 0.312, y: 0.72, z: 0.12, key: 'donkey' });
  assert.deepEqual(tugFit(0.312), village);
  assert.notEqual(CART_TUGS.key, village.key);
  assert.deepEqual(tugFit(CART_TUGS.x), CART_TUGS);
  assert.equal(CART_TUGS.x, 0.35);
  assert.equal(CART_TUGS.y, village.y);
  assert.equal(CART_TUGS.z, village.z);
});

test('the drover straightens the keeper without stretching it or moving the shaft eye', () => {
  const pin = new Vec3(CART_TUGS.x, -0.088, 0.12), bow = new Vec3(0.85, 0, 0.8);
  const hand = new Vec3();
  const taut = keeperEnd(hand, true, 1).distanceTo(pin);
  assert.ok(taut - keeperEnd(hand, true, 0).distanceTo(pin) > 0.033, 'a straight strap would stretch');
  const length = taut + 0.006;
  const bend = keeperArc(length);
  let previous = Infinity;
  for (let frame = 0; frame <= 180; frame++) {
    const pull = Math.sin(frame * Math.PI / 180);
    const points = bend(keeperEnd(hand, true, pull), pin, bow);
    assert.ok(points[0].equals(hand) && points[4].equals(pin));
    for (let k = 0; k < 4; k++) {
      assert.ok(Math.abs(points[k].distanceTo(points[k + 1]) - length / 4) < 1e-7);
    }
    const middle = hand.clone().lerp(pin, 0.5);
    const slack = points[2].distanceTo(middle);
    assert.ok(points[2].x > middle.x && points[2].z > middle.z, 'folded toward flank');
    assert.ok(frame <= 90 ? slack < previous : slack > previous);
    previous = slack;
  }
});

test('a keeper follows the actual tug skin when the shoulder moves independently of the body', () => {
  const geometry = new Geometry();
  const pin = new Vec3(CART_TUGS.x, 0.752, 0.12);
  geometry.setAttribute('position', new Attribute(new Float32Array([0, 0, 0, ...pin.toArray()]), 3));
  geometry.setAttribute('skinIndex', new Attribute(new Float32Array([0, 0, 0, 0, 0, 1, 0, 0]), 4));
  geometry.setAttribute('skinWeight', new Attribute(new Float32Array([1, 0, 0, 0, 0.75, 0.25, 0, 0]), 4));
  const trunk = new Bone(), shoulder = new Bone();
  const mesh = new SkinnedMesh(geometry);
  mesh.add(trunk, shoulder);
  mesh.bind(new Skeleton([trunk, shoulder]));
  const attached = saddlePoint(mesh, pin);
  const v = new Vec3(), actual = new Vec3();
  for (let i = 0; i < 60; i++) {
    shoulder.rotation.x = 0.14 * Math.sin(i * Math.PI / 30);
    mesh.rotation.y = i * Math.PI / 30;
    mesh.updateMatrixWorld(true);
    mesh.localToWorld(mesh.getVertexPosition(1, actual));
    assert.ok(attached(v).distanceTo(actual) < 1e-7);
  }
});
