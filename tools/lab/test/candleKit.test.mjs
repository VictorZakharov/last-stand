// Check the tavern's table tapers and the shortest candle on the mantel, without booting the village.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LitMaterial, Node } from '../../../src/engine/api/index.ts';
import { CHAMBERSTICK, taperWax, tavernFlame } from '../../../src/world/candleKit.ts';

for (const height of [0.13, 0.16, 0.18, 0.2]) {
  test(`melted wax at ${height} m fits the chamberstick and has an uneven rim`, () => {
    const taper = new Node();
    taperWax(taper, new LitMaterial(), height, false, 'near');
    assert.equal(taper.children.length, 1, 'the pours are part of the same skin');
    const [body] = taper.children;
    const shoulder = [], spills = [];
    const points = body.geometry.attributes.position;
    for (let i = 0; i < points.count; i++) {
      const r = Math.hypot(points.getX(i), points.getZ(i));
      const y = points.getY(i);
      if (y < CHAMBERSTICK.rim) assert.ok(r < CHAMBERSTICK.bore);
      if (r > 0.017 && y > height - 0.004) shoulder.push(y);
      if (y > 0.05 && y < height - 0.025) spills.push(r);
    }
    assert.ok(Math.max(...shoulder) - Math.min(...shoulder) > 0.004);
    assert.ok(Math.max(...spills) - Math.min(...spills) > 0.002);
    body.geometry.computeBoundingBox();
    const { min, max } = body.geometry.boundingBox;
    for (const axis of ['x', 'z']) assert.ok(Math.max(-min[axis], max[axis]) < CHAMBERSTICK.bore);
  });
}

test('the flame has a cool foot and a luminous centre below a dim tip', () => {
  const { position, color } = tavernFlame().attributes;
  const levels = [];
  for (let i = 0; i < position.count; i++) {
    levels.push({ y: position.getY(i), r: color.getX(i), b: color.getZ(i) });
  }
  assert.ok(levels.some(p => p.y < 0.007 && p.b > 2 * p.r));
  assert.ok(levels.some(p => p.y > 0.012 && p.r > 3 && p.b > 0.5));
  const tip = levels.filter(p => p.y > 0.047);
  assert.ok(tip.length && tip.every(p => p.r < 0.2 && p.b === 0));
});
