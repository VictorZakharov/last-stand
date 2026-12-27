import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Mesh } from '../../../src/engine/api/index.ts';
import { dropStar, lunaSilk } from '../../../src/entities/lunaSilk.ts';

test('Lunaveil’s ground marks fit inside the damage circle and stay flat', () => {
  for (const form of ['echo', 'compass']) {
    const points = lunaSilk(form).getAttribute('position');
    let reach = 0;
    for (let i = 0; i < points.count; i++) {
      assert.equal(points.getY(i), 0);
      reach = Math.max(reach, Math.hypot(points.getX(i), points.getZ(i)));
    }
    assert.ok(reach > 0.75 && reach < 1, form);
  }
});

test('the lowest star point reaches its mark only at impact, even on raised ground', () => {
  const star = new Mesh(lunaSilk('star'));
  const points = star.geometry.getAttribute('position');
  let tip = Infinity;
  for (let i = 0; i < points.count; i++) tip = Math.min(tip, points.getY(i));
  assert.ok(tip < 0);
  const floor = 0.31;
  star.position.set(-3, floor, 7);
  let last = Infinity;
  for (let i = 0; i <= 100; i++) {
    dropStar(star, i / 100, floor, Math.PI / 3);
    const height = star.position.y + tip * star.scale.y - floor;
    assert.equal(star.position.x, -3);
    assert.equal(star.position.z, 7);
    assert.ok(height <= last);
    if (i < 100) assert.ok(height > 0);
    last = height;
  }
  assert.ok(Math.abs(last) < 1e-6);
});

test('both tips of the crescent extend beyond the curved wake', () => {
  const blade = lunaSilk('blade');
  const points = blade.getAttribute('position');
  const colors = blade.getAttribute('color');
  assert.equal(points.count, colors.count);
  const tips = new Set();
  for (const i of blade.index.array) {
    const x = points.getX(i);
    if (Math.abs(x) > 1.2) tips.add(Math.sign(x));
    assert.ok(colors.getZ(i) > colors.getX(i));
  }
  assert.deepEqual(tips, new Set([-1, 1]));
});
