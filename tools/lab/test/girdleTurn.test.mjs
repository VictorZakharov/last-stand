import assert from 'node:assert/strict';
import test from 'node:test';
import { Quat, Vec3 } from '../../../src/engine/api/index.ts';
import { girdlePlace, girdleTurn, shoulderExcess } from '../../../src/entities/models/anatomy.ts';

test('reconstruct the drawn collarbone from either shoulder through shrug and yaw', () => {
  for (const left of [true, false]) {
    const rest = new Vec3(left ? 0.18 : -0.18, 0.29, -0.03);
    for (const elevation of [-10, 0, 13, 35]) for (const turn of [-25, -12, 0, 15, 30]) {
      const joint = girdlePlace(rest, left, elevation, turn, new Vec3());
      assert.ok(Math.abs(girdleTurn(rest, joint, left) - turn) < 1e-6);
    }
    assert.equal(girdleTurn(rest, rest.clone().add(new Vec3(0, 0, -0.04)), left), undefined);
    assert.equal(girdleTurn(rest, girdlePlace(rest, left, 0, -40, new Vec3()), left), undefined);
  }
});

test('the draw girdle can account for apparent overreach but still catches a planted breach', () => {
  const rest = new Vec3(-0.18, 0.29, 0);
  const joint = girdlePlace(rest, false, 35, -25, new Vec3());
  const turn = girdleTurn(rest, joint, false);
  const rad = Math.PI / 180;
  const swing = (angle) => new Quat().setFromAxisAngle(new Vec3(Math.sin(50 * rad), 0, -Math.cos(50 * rad)), angle * rad);
  assert.ok(shoulderExcess(swing(124), false) > 23);
  assert.equal(shoulderExcess(swing(124), false, turn), 0);
  assert.ok(shoulderExcess(swing(161), false, turn) > 10);
});
